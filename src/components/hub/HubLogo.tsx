import React from 'react';
import { useChristmas } from '../christmas/ChristmasContext';

interface HubLogoProps {
  compact?: boolean;
  className?: string;
}

export const HubLogo: React.FC<HubLogoProps> = ({ compact = false, className = '' }) => {
  let isChristmasActive = false;
  try {
    const xmas = useChristmas();
    isChristmasActive = xmas.isChristmasActive;
  } catch {}

  return (
    <div className={`inline-flex items-center gap-2.5 select-none relative ${className}`}>
      <div className="relative">
        <svg
          width="36"
          height="36"
          viewBox="0 0 38 38"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          aria-hidden="true"
        >
          <path
            d="M7 9.5C7 6.46243 9.46243 4 12.5 4H18.5V19H12.5C9.46243 19 7 16.5376 7 13.5V9.5Z"
            fill={isChristmasActive ? '#046A38' : '#9270E8'}
          />
          <path
            d="M19.5 4H26.5C29.5376 4 32 6.46243 32 9.5V14.5C32 17.5376 29.5376 20 26.5 20H19.5V4Z"
            fill={isChristmasActive ? '#C41E3A' : '#8DD4EB'}
          />
          <path
            d="M10.5 20.5H27.5C27.5 27.9558 21.4558 34 14 34H10.5V20.5Z"
            fill={isChristmasActive ? '#D4AF37' : '#A78BFA'}
          />
          <path
            d="M19.5 19H31.5V21.5C31.5 27.8513 26.3513 33 20 33H19.5V19Z"
            fill="#172554"
            className="dark:fill-[#DDF2FA]"
            opacity="0.88"
          />
          <circle cx="19" cy="19" r="3.4" fill="#FFFFFF" />
        </svg>
        {isChristmasActive && (
          <span className="absolute -top-2.5 -right-2 text-base animate-bounce" title="Christmas Edition 2026">
            🎅
          </span>
        )}
      </div>

      {!compact && (
        <div className="flex flex-col">
          <span className="font-extrabold text-[17px] tracking-tight text-[#10203A] dark:text-[#F4F8FC] whitespace-nowrap shrink-0">
            STALO <span className={isChristmasActive ? 'text-[#C41E3A]' : 'text-[#9270E8] dark:text-[#A78BFA]'}>HUB</span>
          </span>
          {isChristmasActive && (
            <span className="text-[9px] font-bold text-[#D4AF37] uppercase tracking-wider -mt-1">
              Christmas Edition
            </span>
          )}
        </div>
      )}
    </div>
  );
};

