import React, { useEffect, useRef, useState } from 'react';
import { useChristmas } from './ChristmasContext';

export const ChristmasAudio: React.FC = () => {
  const { settings, updateSettings, isChristmasActive } = useChristmas();
  const [isPlaying, setIsPlaying] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const timerRef = useRef<number | null>(null);

  // Play gentle jingle chime notes using Web Audio API
  useEffect(() => {
    if (!isChristmasActive || !settings.audio) {
      if (timerRef.current) clearInterval(timerRef.current);
      setIsPlaying(false);
      return;
    }

    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      setIsPlaying(true);

      // Jingle notes (pentatonic Christmas melody notes)
      const notes = [523.25, 659.25, 783.99, 1046.50, 880.00, 783.99];
      let noteIdx = 0;

      timerRef.current = window.setInterval(() => {
        if (!ctx || ctx.state !== 'running') return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[noteIdx % notes.length], ctx.currentTime);
        noteIdx++;

        gain.gain.setValueAtTime(0.03, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 1.2);
      }, 1500);

    } catch (e) {
      console.error(e);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isChristmasActive, settings.audio]);

  if (!isChristmasActive) return null;

  const toggleAudio = () => {
    updateSettings({ audio: !settings.audio });
  };

  return (
    <button
      onClick={toggleAudio}
      title={settings.audio ? 'Pausar música natalina' : 'Tocar música natalina'}
      className={`fixed bottom-6 right-20 z-50 p-3 rounded-full shadow-lg border transition-all duration-300 flex items-center justify-center ${
        settings.audio
          ? 'bg-[#C41E3A] text-white border-amber-300 animate-pulse ring-4 ring-[#C41E3A]/30'
          : 'bg-[#046A38] text-white border-amber-400 hover:scale-105'
      }`}
    >
      <span className="text-lg">{settings.audio ? '🔔' : '🎵'}</span>
    </button>
  );
};
