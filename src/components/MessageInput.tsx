import React, { useState, KeyboardEvent } from 'react';
import { Send } from 'lucide-react';

interface MessageInputProps {
  onSend: (content: string) => void;
  disabled?: boolean;
}

export default function MessageInput({ onSend, disabled }: MessageInputProps) {
  const [content, setContent] = useState('');

  const handleSend = () => {
    if (!content.trim() || disabled) return;
    onSend(content.trim());
    setContent('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex items-end gap-2 p-4 bg-white border-t border-gray-200">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="输入消息..."
        disabled={disabled}
        className="flex-1 min-h-[44px] max-h-[120px] px-4 py-2.5 bg-gray-100 rounded-2xl resize-none outline-none focus:bg-gray-50 transition-colors text-sm"
        rows={1}
      />
      <button
        onClick={handleSend}
        disabled={!content.trim() || disabled}
        className="p-3 bg-blue-500 text-white rounded-full disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-600 active:scale-95 transition-all"
      >
        <Send size={18} />
      </button>
    </div>
  );
}
