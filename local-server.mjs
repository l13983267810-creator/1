import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const rootDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(rootDir, 'dist');
const dbPath = join(rootDir, '.local-db.json');
const args = new Map(
  process.argv.slice(2).flatMap((arg, index, allArgs) => (
    arg.startsWith('--') ? [[arg.slice(2), allArgs[index + 1]]] : []
  )),
);
const port = Number(args.get('port') || process.env.PORT || 4173);
const host = args.get('host') || process.env.HOST || '127.0.0.1';

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

let db = await loadDb();

async function loadDb() {
  try {
    return JSON.parse(await readFile(dbPath, 'utf8'));
  } catch {
    return {
      chat_rooms: [],
      messages: [],
      user_presence: [],
    };
  }
}

async function saveDb() {
  await writeFile(dbPath, `${JSON.stringify(db, null, 2)}\n`, 'utf8');
}

function json(res, status, body, headers = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, prefer, accept',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    ...headers,
  });
  res.end(JSON.stringify(body));
}

function text(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : null;
}

function wantsObject(req) {
  return String(req.headers.accept || '').includes('vnd.pgrst.object+json');
}

function filterRows(rows, params) {
  let result = [...rows];

  for (const [key, value] of params.entries()) {
    if (key === 'select' || key === 'order' || key === 'limit' || key === 'offset') continue;
    const [operator, ...rest] = value.split('.');
    const expected = rest.join('.');

    result = result.filter((row) => {
      const actual = row[key];
      if (operator === 'eq') return String(actual) === expected;
      if (operator === 'neq') return String(actual) !== expected;
      if (operator === 'gt') return new Date(actual).getTime() > new Date(expected).getTime();
      if (operator === 'lt') return new Date(actual).getTime() < new Date(expected).getTime();
      return true;
    });
  }

  const order = params.get('order');
  if (order) {
    const [column, direction = 'asc'] = order.split('.');
    result.sort((a, b) => {
      const left = a[column] ?? '';
      const right = b[column] ?? '';
      const comparison = String(left).localeCompare(String(right));
      return direction === 'desc' ? -comparison : comparison;
    });
  }

  const limit = params.get('limit');
  if (limit) {
    result = result.slice(0, Number(limit));
  }

  return result;
}

function applyPatch(rows, params, patch) {
  const matches = new Set(filterRows(rows, params).map((row) => row.id));
  return rows.map((row) => (
    matches.has(row.id) ? { ...row, ...patch } : row
  ));
}

function makeRoom(input) {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    room_code: String(input.room_code || '').toUpperCase(),
    created_at: now,
    expires_at: input.expires_at,
    max_messages: input.max_messages ?? 100,
    is_active: input.is_active ?? true,
  };
}

function makeMessage(input) {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    room_id: input.room_id,
    sender_id: input.sender_id,
    sender_name: input.sender_name,
    content: input.content,
    created_at: now,
    is_read: input.is_read ?? false,
    read_at: input.read_at ?? null,
    is_burned: input.is_burned ?? false,
  };
}

async function handleRest(req, res, url) {
  const table = url.pathname.split('/').pop();
  if (!['chat_rooms', 'messages', 'user_presence'].includes(table)) {
    json(res, 404, { message: 'Unknown table' });
    return;
  }

  if (req.method === 'GET') {
    const rows = filterRows(db[table], url.searchParams);
    json(res, 200, wantsObject(req) ? rows[0] ?? null : rows);
    return;
  }

  if (req.method === 'POST') {
    const body = await readJson(req);
    const inputs = Array.isArray(body) ? body : [body];
    let inserted = [];

    if (table === 'chat_rooms') {
      for (const input of inputs) {
        const room = makeRoom(input);
        if (db.chat_rooms.some((item) => item.room_code === room.room_code)) {
          json(res, 409, { message: 'duplicate room_code' });
          return;
        }
        db.chat_rooms.push(room);
        inserted.push(room);
      }
    } else if (table === 'messages') {
      inserted = inputs.map(makeMessage);
      db.messages.push(...inserted);
    } else {
      const now = new Date().toISOString();
      for (const input of inputs) {
        const existing = db.user_presence.find(
          (item) => item.room_id === input.room_id && item.user_id === input.user_id,
        );
        if (existing) {
          existing.last_seen = input.last_seen || now;
          inserted.push(existing);
        } else {
          const presence = {
            id: randomUUID(),
            room_id: input.room_id,
            user_id: input.user_id,
            last_seen: input.last_seen || now,
          };
          db.user_presence.push(presence);
          inserted.push(presence);
        }
      }
    }

    await saveDb();
    json(res, 201, wantsObject(req) ? inserted[0] : inserted);
    return;
  }

  if (req.method === 'PATCH') {
    const body = await readJson(req);
    const rowsBefore = filterRows(db[table], url.searchParams);
    db[table] = applyPatch(db[table], url.searchParams, body);
    const rowsAfter = filterRows(db[table], url.searchParams);
    await saveDb();
    json(res, 200, wantsObject(req) ? rowsAfter[0] ?? null : rowsBefore.map((row) => ({ ...row, ...body })));
    return;
  }

  if (req.method === 'DELETE') {
    const ids = new Set(filterRows(db[table], url.searchParams).map((row) => row.id));
    db[table] = db[table].filter((row) => !ids.has(row.id));
    await saveDb();
    json(res, 200, []);
    return;
  }

  json(res, 405, { message: 'Method not allowed' });
}

async function cleanupPresence() {
  const cutoff = Date.now() - 30_000;
  db.user_presence = db.user_presence.filter((presence) => (
    new Date(presence.last_seen).getTime() >= cutoff
  ));
}

async function deleteRoomIfEmpty(roomId) {
  const hasUsers = db.user_presence.some((presence) => presence.room_id === roomId);
  if (hasUsers) return false;

  db.messages = db.messages.filter((message) => message.room_id !== roomId);
  db.user_presence = db.user_presence.filter((presence) => presence.room_id !== roomId);
  db.chat_rooms = db.chat_rooms.filter((room) => room.id !== roomId);
  return true;
}

async function handleFunction(req, res, url) {
  const name = url.pathname.split('/').pop();
  const body = await readJson(req);

  if (name === 'auto-cleanup-room') {
    const { room_id, user_id, action = 'ping' } = body || {};
    if (!room_id || !user_id) {
      json(res, 400, { error: 'room_id and user_id required' });
      return;
    }

    await cleanupPresence();

    if (action === 'leave') {
      db.user_presence = db.user_presence.filter((item) => (
        item.room_id !== room_id || item.user_id !== user_id
      ));
    } else {
      const existing = db.user_presence.find((item) => (
        item.room_id === room_id && item.user_id === user_id
      ));
      if (existing) {
        existing.last_seen = new Date().toISOString();
      } else {
        db.user_presence.push({
          id: randomUUID(),
          room_id,
          user_id,
          last_seen: new Date().toISOString(),
        });
      }
    }

    const deleted = await deleteRoomIfEmpty(room_id);
    await saveDb();
    json(res, 200, {
      deleted,
      onlineCount: db.user_presence.filter((item) => item.room_id === room_id).length,
    });
    return;
  }

  if (name === 'cleanup-room') {
    const { room_id, user_id } = body || {};
    if (!room_id) {
      json(res, 400, { error: 'room_id required' });
      return;
    }

    await cleanupPresence();
    if (user_id) {
      db.user_presence = db.user_presence.filter((item) => (
        item.room_id !== room_id || item.user_id !== user_id
      ));
    }
    const deleted = await deleteRoomIfEmpty(room_id);
    await saveDb();
    json(res, 200, { deleted });
    return;
  }

  if (name === 'burn-messages') {
    const { room_id } = body || {};
    const cutoff = Date.now() - 5_000;
    let burned = 0;
    db.messages = db.messages.map((message) => {
      if (
        message.room_id === room_id &&
        message.is_read &&
        message.read_at &&
        new Date(message.read_at).getTime() < cutoff &&
        !message.is_burned
      ) {
        burned += 1;
        return { ...message, is_burned: true };
      }
      return message;
    });
    await saveDb();
    json(res, 200, { burned });
    return;
  }

  json(res, 404, { error: 'Unknown function' });
}

async function serveStatic(req, res, url) {
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') pathname = '/index.html';

  const filePath = normalize(join(distDir, pathname));
  if (!filePath.startsWith(distDir)) {
    text(res, 403, 'Forbidden');
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) throw new Error('Not a file');
    res.writeHead(200, {
      'Content-Type': contentTypes[extname(filePath)] || 'application/octet-stream',
    });
    createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    createReadStream(join(distDir, 'index.html')).pipe(res);
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${host}:${port}`}`);

  if (req.method === 'OPTIONS') {
    json(res, 200, {});
    return;
  }

  try {
    if (url.pathname.startsWith('/sb-api/rest/v1/')) {
      await handleRest(req, res, url);
      return;
    }

    if (url.pathname.startsWith('/sb-api/functions/v1/')) {
      await handleFunction(req, res, url);
      return;
    }

    if (url.pathname.startsWith('/sb-api/realtime/')) {
      json(res, 404, { message: 'Realtime is not implemented in local fallback server' });
      return;
    }

    await serveStatic(req, res, url);
  } catch (error) {
    json(res, 500, { message: error?.message || 'Local server error' });
  }
});

server.listen(port, host, () => {
  console.log(`Local Meoo server running at http://${host}:${port}`);
});
