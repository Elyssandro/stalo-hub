import React from 'react';
import { useChristmas } from './ChristmasContext';

export const ChristmasLights: React.FC = () => {
  const { settings, isChristmasActive } = useChristmas();

  if (!isChristmasActive || !settings.lights) return null;

  const lightCount = settings.intensity === 'minimal' ? 14 : settings.intensity === 'premium' ? 26 : 42;
  const colors = ['#C41E3A', '#046A38', '#D4AF37', '#ffffff', '#3B82F6', '#EC4899'];

  return (
    <div className="absolute top-0 left-0 right-0 h-4 pointer-events-none z-30 overflow-hidden px-4 flex justify-between items-start">
      <svg className="absolute top-0 left-0 w-full h-4 overflow-visible" preserveAspectRatio="none" viewBox="0 0 1200 16">
        <path
          d="M 0 2 Q 150 10 300 2 T 600 2 T 900 2 T 1200 2"
          fill="none"
          stroke="rgba(212, 175, 55, 0.4)"
          strokeWidth="1.2"
        />
      </svg>
      <div className="w-full flex justify-between items-center px-2 relative">
        {Array.from({ length: lightCount }).map((_, i) => {
          const color = colors[i % colors.length];
          const animDelay = (i * 0.25) % 2;
          return (
            <div
              key={i}
              className="flex flex-col items-center relative -top-1"
              style={{ animation: `pulse 1.5s infinite alternate ${animDelay}s` }}
            >
              <div className="w-1.5 h-1.5 bg-yellow-600 rounded-full" />
              <div
                className="w-3 h-4 rounded-full shadow-md transform -translate-y-0.5 transition-transform hover:scale-125"
                style={{
                  backgroundColor: color,
                  boxShadow: `0 0 8px ${color}, 0 0 12px ${color}`,
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
