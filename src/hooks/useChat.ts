import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../supabase/client';
import type { ChatRoomType, Message } from '../types';

export function useChat() {
  const [currentRoom, setCurrentRoom] = useState<ChatRoomType | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [userId] = useState(() => Math.random().toString(36).substring(2, 15));
  const channelRef = useRef<any>(null);

  const generateRoomCode = () => {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  };

  const createRoom = async (expiresInMinutes: number = 60) => {
    const roomCode = generateRoomCode();
    const expiresAt = new Date(Date.now() + expiresInMinutes * 60000).toISOString();

    const { data, error } = await supabase
      .from('chat_rooms')
      .insert({ room_code: roomCode, expires_at: expiresAt })
      .select()
      .single();

    if (error) throw error;
    setCurrentRoom(data);
    return data;
  };

  const joinRoom = async (roomCode: string) => {
    const { data, error } = await supabase
      .from('chat_rooms')
      .select()
      .eq('room_code', roomCode.toUpperCase())
      .eq('is_active', true)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (error || !data) throw new Error('房间不存在或已过期');
    setCurrentRoom(data);
    return data;
  };

  const sendMessage = async (content: string, senderName: string) => {
    if (!currentRoom) return;

    const { error } = await supabase.from('messages').insert({
      room_id: currentRoom.id,
      sender_id: userId,
      sender_name: senderName,
      content,
    });

    if (error) throw error;
  };

  const markAsRead = async (messageId: string) => {
    const { error } = await supabase
      .from('messages')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', messageId);

    if (error) throw error;
  };

  const subscribeToMessages = useCallback((roomId: string) => {
    if (channelRef.current) {
      channelRef.current.unsubscribe();
    }

    const channel = supabase
      .channel(`room:${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMessages((prev) => [...prev, payload.new as Message]);
          } else if (payload.eventType === 'UPDATE') {
            setMessages((prev) =>
              prev.map((m) => (m.id === payload.new.id ? payload.new as Message : m))
            );
          }
        }
      )
      .subscribe();

    channelRef.current = channel;
  }, []);

  const loadMessages = async (roomId: string) => {
    const { data, error } = await supabase
      .from('messages')
      .select()
      .eq('room_id', roomId)
      .eq('is_burned', false)
      .order('created_at', { ascending: true });

    if (error) throw error;
    setMessages(data || []);
  };

  useEffect(() => {
    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
      }
    };
  }, []);

  return {
    currentRoom,
    messages,
    userId,
    createRoom,
    joinRoom,
    sendMessage,
    markAsRead,
    subscribeToMessages,
    loadMessages,
  };
}
