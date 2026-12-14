import React from 'react';
import { useChristmas } from './ChristmasContext';

export const ChristmasBanner: React.FC = () => {
  const { settings, isChristmasActive } = useChristmas();

  if (!isChristmasActive) return null;

  return (
    <div className="relative mb-6 rounded-2xl overflow-hidden bg-gradient-to-r from-[#062D21] via-[#046A38] to-[#080F1E] text-white p-6 sm:p-8 shadow-xl border border-[#D4AF37]/50">
      {/* Background glow & particles */}
      <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-0 right-0 w-32 h-32 bg-[#C41E3A]/20 rounded-full blur-2xl pointer-events-none" />

      <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-3 text-center md:text-left">
          <div className="inline-flex items-center gap-2 bg-[#C41E3A]/80 text-white text-xs font-bold px-3 py-1 rounded-full border border-amber-300 shadow">
            <span>⭐</span>
            <span>STALO HUB — CHRISTMAS EDITION 2026</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Feliz Natal <span className="text-[#D4AF37]">& Boas Festas!</span>
          </h2>
          <p className="text-sm sm:text-base text-emerald-100 max-w-xl opacity-90 leading-relaxed">
            Que a magia do Natal inspire novas ideias, grandes criações e infinitas possibilidades em sua produção gráfica.
          </p>
          <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-1 text-xs text-amber-200 font-medium">
            <span className="bg-black/30 px-2.5 py-1 rounded-md border border-amber-500/30">🎄 Árvore 3D</span>
            <span className="bg-black/30 px-2.5 py-1 rounded-md border border-amber-500/30">❄️ Neve Mágica</span>
            <span className="bg-black/30 px-2.5 py-1 rounded-md border border-amber-500/30">✨ Dourado Metálico</span>
          </div>
        </div>

        {/* 3D Festive Tree Illustration Card */}
        <div className="relative flex items-center justify-center p-4 bg-black/20 rounded-2xl border border-[#D4AF37]/40 shadow-inner min-w-[180px] sm:min-w-[220px]">
          <div className="absolute inset-0 bg-radial from-amber-500/10 to-transparent rounded-2xl" />
          <div className="text-center transform hover:scale-105 transition-transform duration-300">
            <div className="text-6xl sm:text-7xl filter drop-shadow-[0_0_15px_rgba(212,175,55,0.8)] animate-pulse">
              🎄
            </div>
            <div className="text-xs font-bold tracking-widest text-[#D4AF37] mt-2 uppercase">
              Edição Festiva
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
