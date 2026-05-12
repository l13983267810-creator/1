import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Unlock } from 'lucide-react';

interface LockScreenProps {
  onUnlock: () => void;
}

export default function LockScreen({ onUnlock }: LockScreenProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isShaking, setIsShaking] = useState(false);

  const handleUnlock = () => {
    if (password === '@') {
      onUnlock();
    } else {
      setError('密码错误');
      setIsShaking(true);
      setTimeout(() => setIsShaking(false), 500);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleUnlock();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-950 to-slate-900 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm"
      >
        <div className="text-center mb-8">
          <motion.div
            animate={isShaking ? { x: [-10, 10, -10, 10, 0] } : {}}
            transition={{ duration: 0.4 }}
            className="inline-flex items-center justify-center w-20 h-20 bg-slate-800/50 rounded-2xl mb-6 border border-slate-700/50"
          >
            <Lock className="w-10 h-10 text-orange-400" />
          </motion.div>
          <h1 className="text-2xl font-bold text-white mb-2">已锁定</h1>
          <p className="text-slate-400">请输入密码解锁</p>
        </div>

        <div className="bg-slate-800/50 backdrop-blur-xl rounded-2xl p-6 border border-slate-700/50">
          <div className="space-y-4">
            <div>
              <input
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                onKeyDown={handleKeyDown}
                placeholder="输入密码"
                className="w-full px-4 py-4 bg-slate-900/80 border border-slate-600 rounded-xl text-white text-center text-xl tracking-widest placeholder-slate-500 focus:outline-none focus:border-orange-500 transition-colors"
              />
              {error && (
                <p className="text-red-400 text-sm mt-2 text-center">{error}</p>
              )}
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleUnlock}
              className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-orange-500 to-red-600 text-white font-semibold rounded-xl shadow-lg shadow-orange-500/25"
            >
              <Unlock className="w-5 h-5" />
              解锁
            </motion.button>
          </div>
        </div>

        <p className="text-center text-slate-500 text-sm mt-6">
          默认密码：123456
        </p>
      </motion.div>
    </div>
  );
}
