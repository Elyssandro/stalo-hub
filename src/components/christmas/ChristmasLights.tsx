import React from 'react';
import { useChristmas } from './ChristmasContext';

export const ChristmasLights: React.FC = () => {
  const { settings, isChristmasActive } = useChristmas();

  if (!isChristmasActive || !settings.lights) return null;

  return (
    <div className="absolute top-0 left-0 right-0 h-16 sm:h-20 pointer-events-none z-30 overflow-hidden select-none">
      {/* Background pine garland image reference matching user request "tipo assim" */}
      <div 
        className="absolute inset-0 bg-cover bg-top opacity-90 mix-blend-normal filter drop-shadow-md"
        style={{ backgroundImage: `url('/assets/aistudio/image_e7a4d484.png')` }}
      />

      {/* Glowing light string overlay & sparkle effects */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/10 to-black/30 pointer-events-none" />

      {/* Hanging glowing stars and twinkling fairy lights */}
      <div className="absolute top-2 left-0 right-0 px-8 flex justify-between items-start">
        {['⭐', '✨', '💖', '⭐', '❄️', '✨', '⭐', '💖', '✨', '⭐'].map((emoji, idx) => (
          <span 
            key={idx}
            className="text-xs sm:text-sm animate-pulse filter drop-shadow-[0_0_8px_rgba(255,215,0,0.9)] transform hover:scale-125 transition-transform"
            style={{ animationDelay: `${idx * 0.3}s` }}
          >
            {emoji}
          </span>
        ))}
      </div>
    </div>
  );
};
