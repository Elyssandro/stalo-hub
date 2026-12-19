import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useHub } from '../../context/HubContext';

const SESSION_KEY = 'stalo_glass_intro_seen_v1';

/**
 * Sleek opening logo animation for STALO HUB · STALO Glass.
 * Plays once per browser session (~1.1s), skips on tap/click,
 * and auto-skips when reduced effects or low-power mode is active.
 */
export const StaloSplashIntro: React.FC = () => {
  const { settings, appearanceState } = useHub();
  const [visible, setVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      if (sessionStorage.getItem(SESSION_KEY) === '1') return false;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
      return true;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!visible) return;
    if (
      settings.reduceEffects ||
      settings.animationIntensity === 0 ||
      appearanceState.capabilities.isLowPowerOrSoftware
    ) {
      setVisible(false);
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // ignore
      }
      return;
    }

    const timer = window.setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // ignore
      }
    }, 1150);

    return () => window.clearTimeout(timer);
  }, [visible, settings.reduceEffects, settings.animationIntensity, appearanceState.capabilities.isLowPowerOrSoftware]);

  const dismiss = () => {
    setVisible(false);
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // ignore
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="presentation"
          onClick={dismiss}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03, filter: 'blur(8px)' }}
          transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[260] flex flex-col items-center justify-center bg-[#060f22]/92 dark:bg-[#050b1a]/94 backdrop-blur-2xl select-none cursor-pointer overflow-hidden"
        >
          {/* Ambient prismatic glow behind emblem */}
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1.15, opacity: 0.7 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none absolute w-72 h-72 rounded-full blur-[80px]"
            style={{
              background:
                'radial-gradient(circle, rgba(146,112,232,0.55) 0%, rgba(6,182,212,0.35) 55%, transparent 75%)',
            }}
          />

          <div className="relative flex flex-col items-center gap-4">
            {/* Animated 4-petal STALO Emblem */}
            <motion.div
              initial={{ scale: 0.78, rotate: -10, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className="relative w-20 h-20 rounded-[26px] bg-white/10 border border-white/25 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_20px_50px_-12px_rgba(146,112,232,0.65)] flex items-center justify-center overflow-hidden"
            >
              {/* Specular glass sweep */}
              <motion.div
                initial={{ x: '-130%' }}
                animate={{ x: '160%' }}
                transition={{ duration: 0.85, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-y-0 w-10 -skew-x-20 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />

              <svg
                width="48"
                height="48"
                viewBox="0 0 38 38"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <motion.path
                  initial={{ x: -8, y: -8, opacity: 0 }}
                  animate={{ x: 0, y: 0, opacity: 1 }}
                  transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                  d="M7 9.5C7 6.46243 9.46243 4 12.5 4H18.5V19H12.5C9.46243 19 7 16.5376 7 13.5V9.5Z"
                  fill="#9270E8"
                />
                <motion.path
                  initial={{ x: 8, y: -8, opacity: 0 }}
                  animate={{ x: 0, y: 0, opacity: 1 }}
                  transition={{ duration: 0.42, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
                  d="M19.5 4H26.5C29.5376 4 32 6.46243 32 9.5V14.5C32 17.5376 29.5376 20 26.5 20H19.5V4Z"
                  fill="#38BDF8"
                />
                <motion.path
                  initial={{ x: -8, y: 8, opacity: 0 }}
                  animate={{ x: 0, y: 0, opacity: 1 }}
                  transition={{ duration: 0.42, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                  d="M10.5 20.5H27.5C27.5 27.9558 21.4558 34 14 34H10.5V20.5Z"
                  fill="#A78BFA"
                />
                <motion.path
                  initial={{ x: 8, y: 8, opacity: 0 }}
                  animate={{ x: 0, y: 0, opacity: 1 }}
                  transition={{ duration: 0.42, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                  d="M19.5 19H31.5V21.5C31.5 27.8513 26.3513 33 20 33H19.5V19Z"
                  fill="#DDF2FA"
                  opacity="0.92"
                />
                <motion.circle
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 20, delay: 0.25 }}
                  cx="19"
                  cy="19"
                  r="3.4"
                  fill="#FFFFFF"
                />
              </svg>
            </motion.div>

            {/* Wordmark */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="text-center space-y-1"
            >
              <p className="text-2xl font-extrabold tracking-tight text-white">
                STALO <span className="text-[#A78BFA]">HUB</span>
              </p>
              <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#8DD4EB]/90">
                STALO Glass · Estúdio Gráfico
              </p>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
