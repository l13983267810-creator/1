import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../supabase/client';
import type { Message, ChatRoomType } from '../types';
import { ArrowLeft, Send, Flame, Clock, Smile } from 'lucide-react';
import LockScreen from '../components/LockScreen';

export default function ChatRoom() {
  const { roomCode } = useParams<{ roomCode: string }>();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [room, setRoom] = useState<ChatRoomType | null>(null);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [burningId, setBurningId] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(() => {
    // 检查是否从首页或加入页面进入（通过 sessionStorage 标记）
    const fromHome = sessionStorage.getItem('from_home');
    // 不清除标记，只在页面卸载时清除
    return fromHome !== 'true';
  });
  const [isBlurred, setIsBlurred] = useState(false);

  useEffect(() => {
    const uid = localStorage.getItem('chat_user_id') || Math.random().toString(36).substr(2, 9);
    const uname = localStorage.getItem('chat_user_name') || '匿名用户' + Math.floor(Math.random() * 1000);
    localStorage.setItem('chat_user_id', uid);
    localStorage.setItem('chat_user_name', uname);
    setUserId(uid);
    setUserName(uname);

    // 监听页面可见性变化（切换应用/标签页）
    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsBlurred(true);
      }
    };

    // 监听窗口失焦（桌面端）
    const handleBlur = () => {
      setIsBlurred(true);
    };

    // 页面离开时清除标记
    const handlePageHide = () => {
      sessionStorage.removeItem('from_home');
    };

    // 监听页面重新可见（从历史记录返回）
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setMessages([]);
        setIsLocked(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  useEffect(() => {
    if (!roomCode) return;
    setMessages([]);
    loadRoom();
  }, [roomCode]);

  useEffect(() => {
    if (room?.id) {
      loadMessages(room.id);
      return subscribeMessages(room.id);
    }
  }, [room?.id]);

  useEffect(() => {
    if (!room?.id || isLocked || isBlurred) return;

    const interval = setInterval(() => {
      void loadMessages(room.id);
    }, 2000);

    return () => {
      clearInterval(interval);
    };
  }, [room?.id, isLocked, isBlurred]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadRoom = async () => {
    if (!roomCode) return;

    const { data } = await supabase
      .from('chat_rooms')
      .select('*')
      .eq('room_code', roomCode.toUpperCase())
      .maybeSingle();
    if (data) {
      setRoom(data);
    } else {
      alert('房间不存在');
      navigate('/');
    }
  };

  const loadMessages = async (roomId: string) => {
    const { data } = await supabase
      .from('messages')
      .select('*')
      .eq('room_id', roomId)
      .eq('is_burned', false)
      .order('created_at', { ascending: true });
    if (data) {
      setMessages(data);
    }
  };

  const subscribeMessages = (roomId: string) => {
    const channel = supabase
      .channel(`messages:${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const msg = payload.new as Message;
          if (!msg.is_burned) {
            setMessages((prev) => (
              prev.some((item) => item.id === msg.id) ? prev : [...prev, msg]
            ));
          }
        } else if (payload.eventType === 'UPDATE') {
          const msg = payload.new as Message;
          setMessages((prev) => (
            msg.is_burned
              ? prev.filter((item) => item.id !== msg.id)
              : prev.map((item) => (item.id === msg.id ? msg : item))
          ));
        } else if (payload.eventType === 'DELETE') {
          const msg = payload.old as Partial<Message>;
          setMessages((prev) => prev.filter((m) => m.id !== msg.id));
        }
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  };

  useEffect(() => {
    if (!room?.id || !userId) return;

    const pingPresence = () => {
      fetch('/sb-api/functions/v1/auto-cleanup-room', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ room_id: room.id, user_id: userId, action: 'ping' }),
      }).then(async (res) => {
        const data = await res.json();
        if (data.deleted) {
          alert('房间已关闭（所有用户已离开）');
          navigate('/');
        }
      }).catch(() => {});
    };

    pingPresence();
    const interval = setInterval(pingPresence, 10000);

    return () => {
      clearInterval(interval);
    };
  }, [room?.id, userId]);

  const sendMessage = async () => {
    if (!input.trim() || !room || !userId) return;
    const { data, error } = await supabase.from('messages').insert({
      room_id: room.id,
      sender_id: userId,
      sender_name: userName,
      content: input.trim(),
    }).select().single();
    if (error) {
      alert('发送失败，请稍后重试');
      return;
    }
    if (data) {
      setMessages((prev) => (
        prev.some((message) => message.id === data.id) ? prev : [...prev, data]
      ));
    }
    setInput('');
  };

  const markAsRead = async (msg: Message) => {
    if (msg.sender_id === userId || msg.is_read) return;

    // 本地先标记为已读
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msg.id ? { ...m, is_read: true, read_at: new Date().toISOString() } : m
      )
    );

    // 更新数据库标记已读
    const { error } = await supabase
      .from('messages')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('is_burned', false)
      .eq('id', msg.id);

    if (error) {
      return;
    }

    // 立即焚毁（双方同步删除）
    await burnMessage(msg.id);
  };

  const burnMessage = async (msgId: string) => {
    setBurningId(msgId);
    await new Promise((r) => setTimeout(r, 300));
    await supabase.from('messages').update({ is_burned: true }).eq('id', msgId);
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    setBurningId(null);
  };

  const formatTime = (date: string | null) => {
    if (!date) return '';
    return new Date(date).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  };

  const leaveRoom = () => {
    if (!room?.id || !userId) {
      navigate('/');
      return;
    }

    void fetch('/sb-api/functions/v1/cleanup-room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_id: room.id, user_id: userId }),
      keepalive: true,
    });
    navigate('/');
  };

  if (isLocked || isBlurred) {
    return <LockScreen onUnlock={() => {
      setIsLocked(false);
      setIsBlurred(false);
    }} />;
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-gray-400">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-md mx-auto h-screen flex flex-col">
        <div className="bg-gray-800 p-4 flex items-center gap-3 border-b border-gray-700">
          <button onClick={leaveRoom} className="p-2 hover:bg-gray-700 rounded-full transition">
            <ArrowLeft size={20} />
          </button>
          <div className="flex-1">
            <h1 className="font-semibold">房间: {roomCode}</h1>
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <Clock size={12} />
              <span>无痕聊天</span>
            </div>
          </div>
          <div className="flex items-center gap-1 text-orange-400">
            <Flame size={18} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <AnimatePresence>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: burningId === msg.id ? 0 : 1, y: 0, scale: burningId === msg.id ? 0.8 : 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                transition={{ duration: 0.3 }}
                className={`flex ${msg.sender_id === userId ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  onClick={() => markAsRead(msg)}
                  className={`max-w-[75%] ${msg.sender_id === userId ? 'bg-blue-600' : 'bg-gray-700'} rounded-2xl px-4 py-2.5 relative overflow-hidden cursor-pointer hover:brightness-110 transition-all active:scale-95`}
                >
                  {msg.sender_id !== userId && (
                    <div className="text-xs text-gray-400 mb-1">{msg.sender_name}</div>
                  )}
                  <div className="text-sm">{msg.content}</div>
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <span className="text-xs text-gray-400">{formatTime(msg.created_at)}</span>
                    {msg.is_read && msg.sender_id === userId && (
                      <Flame size={12} className="text-orange-400" />
                    )}
                    {!msg.is_read && msg.sender_id !== userId && (
                      <span className="text-[10px] text-orange-400 font-medium flex items-center gap-0.5">
                        <Flame size={10} />
                        点击阅读
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={messagesEndRef} />
        </div>

        <div className="bg-gray-800 p-3 border-t border-gray-700">
          {showEmoji && (
            <div className="flex gap-2 mb-2 overflow-x-auto pb-2">
              {['😀', '😂', '🥰', '😎', '🤔', '👍', '👏', '🔥', '❤️', '🎉', '😭', '😡', '🙏', '💪', '✨', '🌟'].map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => {
                    setInput((prev) => prev + emoji);
                    setShowEmoji(false);
                  }}
                  className="text-2xl hover:scale-110 transition"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <button
              onClick={() => setShowEmoji(!showEmoji)}
              className="p-2.5 text-gray-400 hover:text-white hover:bg-gray-700 rounded-full transition"
            >
              <Smile size={20} />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void sendMessage();
                }
              }}
              placeholder="输入消息..."
              className="flex-1 bg-gray-700 rounded-full px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim()}
              className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-full p-2.5 transition"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
