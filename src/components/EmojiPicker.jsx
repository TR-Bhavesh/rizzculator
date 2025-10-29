// src/components/EmojiPicker.jsx - Beautiful emoji picker
import React, { useState } from 'react';

const EMOJI_CATEGORIES = {
  smileys: {
    name: '😊 Smileys',
    emojis: ['😀', '😃', '😄', '😁', '😆', '😅', '😂', '🤣', '😊', '😇', '🙂', '🙃', '😉', '😌', '😍', '🥰', '😘', '😗', '😙', '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🥸', '🤩', '🥳']
  },
  gestures: {
    name: '👋 Gestures',
    emojis: ['👋', '🤚', '🖐', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏']
  },
  hearts: {
    name: '❤️ Hearts',
    emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟']
  },
  fire: {
    name: '🔥 Popular',
    emojis: ['🔥', '💯', '⚡', '✨', '💫', '⭐', '🌟', '💥', '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🥈', '🥉', '👑', '💎', '💰', '💸']
  }
};

const EmojiPicker = ({ onSelect }) => {
  const [activeCategory, setActiveCategory] = useState('smileys');

  return (
    <div className="bg-black/90 backdrop-blur-xl rounded-2xl border border-white/20 p-4 shadow-2xl max-h-64 overflow-hidden">
      {/* Category Tabs */}
      <div className="flex gap-2 mb-3 pb-2 border-b border-white/10 overflow-x-auto custom-scrollbar">
        {Object.entries(EMOJI_CATEGORIES).map(([key, category]) => (
          <button
            key={key}
            onClick={() => setActiveCategory(key)}
            className={`
              px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all
              ${activeCategory === key 
                ? 'bg-gradient-to-r from-pink-500 to-purple-600 text-white' 
                : 'bg-white/10 text-gray-400 hover:bg-white/20'
              }
            `}
          >
            {category.name.split(' ')[0]}
          </button>
        ))}
      </div>

      {/* Emoji Grid */}
      <div className="grid grid-cols-8 gap-1 max-h-40 overflow-y-auto custom-scrollbar">
        {EMOJI_CATEGORIES[activeCategory].emojis.map((emoji, index) => (
          <button
            key={index}
            onClick={() => onSelect(emoji)}
            className="text-2xl hover:bg-white/20 rounded-lg p-2 transition-all transform hover:scale-125 active:scale-95"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};

export default EmojiPicker;