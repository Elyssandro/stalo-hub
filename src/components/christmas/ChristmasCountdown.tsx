import React, { useState, useEffect } from 'react';
import { useChristmas } from './ChristmasContext';

export const ChristmasCountdown: React.FC = () => {
  const { settings, isChristmasActive } = useChristmas();
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, isXmas: false });

  useEffect(() => {
    if (!isChristmasActive || !settings.countdown) return;

    const calculateTime = () => {
      const now = new Date();
      let year = now.getFullYear();
      
      // Target Dec 25
      let target = new Date(year, 11, 25, 0, 0, 0);
      if (now.getTime() > target.getTime() + 86400000) {
        target = new Date(year + 1, 11, 25, 0, 0, 0);
      }

      const diff = target.getTime() - now.getTime();
      
      if (diff <= 0 || (now.getMonth() === 11 && now.getDate() === 25)) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isXmas: true });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / 1000 / 60) % 60);
      const seconds = Math.floor((diff / 1000) % 60);

      setTimeLeft({ days, hours, minutes, seconds, isXmas: false });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [isChristmasActive, settings.countdown]);

  if (!isChristmasActive || !settings.countdown) return null;

  return (
    <div className="bg-gradient-to-r from-[#062D21] via-[#046A38] to-[#062D21] text-white px-4 py-2 rounded-xl shadow-lg border border-[#D4AF37]/50 flex items-center justify-between gap-4 my-3 text-xs sm:text-sm font-medium">
      <div className="flex items-center gap-2">
        <span className="text-lg">🎄</span>
        <div>
          <span className="font-bold text-[#D4AF37] tracking-wider uppercase">Contagem Regressiva Natalina</span>
          <p className="text-[11px] text-emerald-100 opacity-90">
            {timeLeft.isXmas ? 'É Natal! Boas festas e ótimas criações!' : 'Para a magia de 25 de Dezembro'}
          </p>
        </div>
      </div>

      {!timeLeft.isXmas ? (
        <div className="flex items-center gap-2 text-center">
          <div className="bg-black/30 px-2 py-1 rounded border border-[#D4AF37]/30 min-w-[36px]">
            <span className="block font-bold text-[#D4AF37]">{timeLeft.days}</span>
            <span className="text-[9px] uppercase opacity-75">Dias</span>
          </div>
          <span className="text-[#D4AF37] font-bold">:</span>
          <div className="bg-black/30 px-2 py-1 rounded border border-[#D4AF37]/30 min-w-[32px]">
            <span className="block font-bold text-white">{String(timeLeft.hours).padStart(2, '0')}</span>
            <span className="text-[9px] uppercase opacity-75">Hrs</span>
          </div>
          <span className="text-[#D4AF37] font-bold">:</span>
          <div className="bg-black/30 px-2 py-1 rounded border border-[#D4AF37]/30 min-w-[32px]">
            <span className="block font-bold text-white">{String(timeLeft.minutes).padStart(2, '0')}</span>
            <span className="text-[9px] uppercase opacity-75">Min</span>
          </div>
          <span className="text-[#D4AF37] font-bold">:</span>
          <div className="bg-black/30 px-2 py-1 rounded border border-[#D4AF37]/30 min-w-[32px]">
            <span className="block font-bold text-[#D4AF37]">{String(timeLeft.seconds).padStart(2, '0')}</span>
            <span className="text-[9px] uppercase opacity-75">Seg</span>
          </div>
        </div>
      ) : (
        <div className="bg-[#C41E3A] text-white px-3 py-1.5 rounded-lg font-bold text-xs animate-bounce shadow-md border border-amber-300">
          ⭐ É NATAL! BOAS FESTAS! ⭐
        </div>
      )}
    </div>
  );
};
