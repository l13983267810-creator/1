import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { supabase } from '../supabase/client';
import { Flame, Plus, LogIn, Shield, Eye, Clock } from 'lucide-react';

function Home() {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [customCode, setCustomCode] = useState('');

  const generateNickname = () => {
    const adjectives = ['快乐', '神秘', '自由', '勇敢', '温柔', '聪明', '安静', '热情'];
    const nouns = ['猫', '鱼', '鸟', '云', '风', '星', '月', '花'];
    const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
    const noun = nouns[Math.floor(Math.random() * nouns.length)];
    const num = Math.floor(Math.random() * 1000);
    return `${adj}${noun}${num}`;
  };

  const generateRoomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 3; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const createRoom = async () => {
    const nickname = generateNickname();
    setIsCreating(true);

    const roomCode = customCode.trim().toUpperCase() || generateRoomCode();

    const { data: existing } = await supabase
      .from('chat_rooms')
      .select('room_code')
      .eq('room_code', roomCode)
      .maybeSingle();

    if (existing) {
      alert('该房间码已被使用，请更换');
      setIsCreating(false);
      return;
    }

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const { data, error } = await supabase.from('chat_rooms').insert({
      room_code: roomCode,
      expires_at: expiresAt.toISOString(),
    }).select().single();

    if (error || !data) {
      alert('创建房间失败，请稍后重试');
    } else {
      localStorage.setItem('chat_nickname', nickname);
      localStorage.setItem('chat_user_name', nickname);
      sessionStorage.setItem('from_home', 'true');
      navigate(`/room/${roomCode}`);
    }
    setIsCreating(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200 }}
            className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl mb-6 shadow-2xl shadow-orange-500/30"
          >
            <Flame className="w-10 h-10 text-white" />
          </motion.div>
          <h1 className="text-3xl font-bold text-white mb-2">焚信</h1>
          <p className="text-slate-400">轻松聊天，自在沟通</p>
        </div>

        <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-6 border border-slate-700/50">
          <div className="space-y-4">
            <div className="space-y-3">
              <input
                type="text"
                value={customCode}
                onChange={(e) => setCustomCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10))}
                placeholder="房间号自定"
                maxLength={10}
                className="w-full px-4 py-3 bg-slate-900/80 border border-slate-600 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:border-orange-500 transition-colors text-center font-mono"
              />
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={createRoom}
                disabled={isCreating}
                className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-orange-500 to-red-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-orange-500/25"
              >
                <Plus className="w-5 h-5" />
                {isCreating ? '创建中...' : '自创房间'}
              </motion.button>
            </div>


            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => navigate('/join')}
              className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-slate-700/50 text-white font-semibold rounded-xl border border-slate-600 hover:bg-slate-700 transition-colors"
            >
              <LogIn className="w-5 h-5" />
              加入已有房间
            </motion.button>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-3 gap-4">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-slate-800/50 rounded-xl mb-2">
              <Shield className="w-6 h-6 text-emerald-400" />
            </div>
            <p className="text-xs text-slate-400">端到端加密</p>
          </div>
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-slate-800/50 rounded-xl mb-2">
              <Eye className="w-6 h-6 text-orange-400" />
            </div>
            <p className="text-xs text-slate-400">轻松聊天</p>
          </div>
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 bg-slate-800/50 rounded-xl mb-2">
              <Clock className="w-6 h-6 text-blue-400" />
            </div>
            <p className="text-xs text-slate-400">24小时过期</p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default Home;
