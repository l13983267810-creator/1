import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      },
    });
  }

  const corsHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
  };

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const { room_id, user_id, action = 'ping' } = await req.json();

    if (!room_id || !user_id) {
      return new Response(JSON.stringify({ error: 'room_id and user_id required' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    // 先清理过期在线状态（30秒未更新）
    const { error: cleanupError } = await supabase.rpc('cleanup_presence');
    if (cleanupError) throw cleanupError;

    if (action === 'leave') {
      const { error: leaveError } = await supabase
        .from('user_presence')
        .delete()
        .eq('room_id', room_id)
        .eq('user_id', user_id);
      if (leaveError) throw leaveError;
    } else {
      // 更新用户在线状态
      const { error: upsertError } = await supabase
        .from('user_presence')
        .upsert({
          room_id,
          user_id,
          last_seen: new Date().toISOString(),
        }, { onConflict: 'room_id,user_id' });
      if (upsertError) throw upsertError;
    }

    const { data: onlineUsers, error: onlineError } = await supabase
      .from('user_presence')
      .select('user_id')
      .eq('room_id', room_id);
    if (onlineError) throw onlineError;

    if (!onlineUsers || onlineUsers.length === 0) {
      await supabase.from('messages').delete().eq('room_id', room_id);
      await supabase.from('user_presence').delete().eq('room_id', room_id);
      await supabase.from('chat_rooms').delete().eq('id', room_id);
      return new Response(JSON.stringify({ deleted: true, reason: 'no_users' }), {
        headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify({ deleted: false, onlineCount: onlineUsers.length }), {
      headers: corsHeaders,
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Unknown error' }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
