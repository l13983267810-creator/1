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

    const { room_id, user_id } = await req.json();

    if (!room_id) {
      return new Response(JSON.stringify({ error: 'room_id required' }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    await supabase.rpc('cleanup_presence');

    if (user_id) {
      const { error: leaveError } = await supabase
        .from('user_presence')
        .delete()
        .eq('room_id', room_id)
        .eq('user_id', user_id);
      if (leaveError) throw leaveError;
    }

    const { data: activeUsers, error: activeUsersError } = await supabase
      .from('user_presence')
      .select('user_id')
      .eq('room_id', room_id)
      .limit(1);

    if (activeUsersError) throw activeUsersError;

    // 房间无人在线后，清掉房间和所有消息。
    if (!activeUsers || activeUsers.length === 0) {
      await supabase.from('messages').delete().eq('room_id', room_id);
      await supabase.from('user_presence').delete().eq('room_id', room_id);
      await supabase.from('chat_rooms').delete().eq('id', room_id);
      return new Response(JSON.stringify({ deleted: true }), {
        headers: corsHeaders,
      });
    }

    return new Response(JSON.stringify({ deleted: false }), {
      headers: corsHeaders,
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Unknown error' }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});
