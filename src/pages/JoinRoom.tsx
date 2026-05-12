import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Lock } from 'lucide-react';
import { supabase } from '../supabase/client';

export default function JoinRoom() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (roomCode.length < 1) {
      setError('请输入房间码');
      return;
    }

    const { data } = await supabase
      .from('chat_rooms')
      .select('room_code')
      .eq('room_code', roomCode.toUpperCase())
      .eq('is_active', true)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (!data) {
      setError('房间不存在或已过期');
      return;
    }

    sessionStorage.setItem('from_home', 'true');
    navigate(`/room/${roomCode.toUpperCase()}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <button
          onClick={() => navigate('/')}
          className="mb-6 flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          返回
        </button>

        <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-8 border border-slate-700/50">
          <div className="flex items-center justify-center mb-6">
            <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center">
              <Lock className="w-8 h-8 text-emerald-400" />
            </div>
          </div>

          <h1 className="text-2xl font-bold text-white text-center mb-2">
            加入私密房间
          </h1>
          <p className="text-slate-400 text-center mb-8">
            输入房间码进入聊天
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <input
                type="text"
                value={roomCode}
                onChange={(e) => {
                  setRoomCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10));
                  setError('');
                }}
                placeholder="输入房间码"
                className="w-full bg-slate-900/50 border border-slate-600 rounded-xl px-4 py-4 text-center text-2xl font-mono text-white tracking-widest placeholder-slate-600 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition-all"
                maxLength={10}
              />
              {error && (
                <p className="text-red-400 text-sm mt-2 text-center">{error}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={roomCode.length < 1}
              className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-600 disabled:cursor-not-allowed text-white font-semibold py-4 rounded-xl transition-all transform active:scale-95"
            >
              进入房间
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
