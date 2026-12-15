import React, { useEffect, useState } from 'react';
import { useChristmas } from './ChristmasContext';

export const SantaSleigh: React.FC = () => {
  const { settings, isChristmasActive } = useChristmas();
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!isChristmasActive || !settings.santa) return;

    // Trigger Santa flight periodically
    const triggerFlight = () => {
      setActive(true);
      setTimeout(() => {
        setActive(false);
      }, 16000); // 16s flight duration
    };

    const initialTimer = setTimeout(triggerFlight, 5000);
    const interval = setInterval(triggerFlight, 60000); // Every 60s

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [isChristmasActive, settings.santa]);

  if (!isChristmasActive || !settings.santa || !active) return null;

  return (
    <div className="fixed top-20 left-0 w-full pointer-events-none z-40 overflow-hidden h-24">
      <div className="absolute animate-sleigh flex items-center whitespace-nowrap">
        <div className="text-4xl filter drop-shadow-[0_0_10px_rgba(212,175,55,0.8)]">
          🎅🛷🦌🦌🦌✨
        </div>
        <div className="w-24 h-1 bg-gradient-to-r from-yellow-300/80 to-transparent ml-2 rounded-full animate-pulse" />
      </div>
      <style>{`
        @keyframes sleigh {
          0% { transform: translateX(-200px) translateY(0px) scale(0.8); opacity: 0; }
          10% { opacity: 1; }
          50% { transform: translateX(50vw) translateY(-25px) scale(1); }
          90% { opacity: 1; }
          100% { transform: translateX(110vw) translateY(-50px) scale(0.8); opacity: 0; }
        }
        .animate-sleigh {
          animation: sleigh 15s linear forwards;
        }
      `}</style>
    </div>
  );
};
