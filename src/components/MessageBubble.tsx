import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Check, CheckCheck } from 'lucide-react';
import { Message } from '../types';

interface MessageBubbleProps {
  message: Message;
  isSender: boolean;
  onBurn: () => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isSender,
  onBurn,
}) => {
  const handleClick = () => {
    if (!message.is_read && !isSender) {
      onBurn();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ duration: 0.3 }}
      className={`flex ${isSender ? 'justify-end' : 'justify-start'} mb-4`}
    >
      <div
        onClick={handleClick}
        className={`max-w-[75%] px-4 py-3 rounded-2xl cursor-pointer ${
          isSender
            ? 'bg-blue-500 text-white rounded-br-md'
            : 'bg-gray-100 text-gray-800 rounded-bl-md'
        } ${!message.is_read && !isSender ? 'animate-pulse' : ''}`}
      >
        {!isSender && (
          <p className="text-xs font-medium mb-1 opacity-70">
            {message.sender_name}
          </p>
        )}
        <p className="text-sm leading-relaxed">{message.content}</p>
        <div className="flex items-center justify-end gap-1 mt-1">
          <span className="text-xs opacity-50">
            {message.created_at
              ? new Date(message.created_at).toLocaleTimeString('zh-CN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : ''}
          </span>
          {isSender && (
            <span className="opacity-70">
              {message.is_read ? (
                <CheckCheck size={14} />
              ) : (
                <Check size={14} />
              )}
            </span>
          )}
          {message.is_burned && (
            <Flame size={14} className="text-orange-500" />
          )}
        </div>
      </div>
    </motion.div>
  );
};
