import React, { useState, useRef, useCallback } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { cn } from '../../lib/utils';

interface BeforeAfterCompareProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
  beforeMeta?: string;
  afterMeta?: string;
  className?: string;
  initialPosition?: number;
}

/**
 * Interactive Before/After image comparator (Aceternity-inspired) with full
 * mouse, touch-drag, and keyboard accessibility. Strictly artwork-clean (data-glass-skip).
 */
export const BeforeAfterCompare: React.FC<BeforeAfterCompareProps> = ({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Original',
  afterLabel = 'Processada',
  beforeMeta,
  afterMeta,
  className,
  initialPosition = 50,
}) => {
  const [sliderPos, setSliderPos] = useState<number>(initialPosition);
  const [dragging, setDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const updateFromClientX = useCallback((clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(2, Math.min(98, pct)));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
    }
  };

  return (
    <div
      data-glass-skip=""
      className={cn(
        'relative rounded-2xl overflow-hidden border border-slate-200 dark:border-[#24385D] bg-slate-100 dark:bg-[#0B1325] select-none',
        className
      )}
    >
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Comparador de imagem antes e depois"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(sliderPos)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setSliderPos((p) => Math.max(0, p - 4));
          if (e.key === 'ArrowRight') setSliderPos((p) => Math.min(100, p + 4));
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="relative w-full min-h-[240px] max-h-[460px] flex items-center justify-center cursor-ew-resize touch-none overflow-hidden preview-mat"
      >
        {/* After (Base layer — full width) */}
        <img
          src={afterSrc}
          alt={afterLabel}
          draggable={false}
          className="block max-h-[440px] w-full object-contain pointer-events-none"
        />

        {/* Before (Clipped overlay layer) */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}
        >
          <img
            src={beforeSrc}
            alt={beforeLabel}
            draggable={false}
            className="block max-h-[440px] w-full object-contain"
          />
        </div>

        {/* Labels */}
        <div className="pointer-events-none absolute top-3 left-3 z-20 flex flex-col gap-0.5 rounded-xl bg-slate-950/75 px-2.5 py-1.5 text-white shadow-sm">
          <span className="text-[11px] font-bold leading-none">{beforeLabel}</span>
          {beforeMeta && <span className="text-[10px] text-slate-300 font-mono">{beforeMeta}</span>}
        </div>
        <div className="pointer-events-none absolute top-3 right-3 z-20 flex flex-col items-end gap-0.5 rounded-xl bg-[var(--ac,#9270E8)]/90 px-2.5 py-1.5 text-white shadow-sm">
          <span className="text-[11px] font-bold leading-none">{afterLabel}</span>
          {afterMeta && <span className="text-[10px] text-white/90 font-mono">{afterMeta}</span>}
        </div>

        {/* Vertical divider line + tactile handle */}
        <div
          className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.45)]"
          style={{ left: `${sliderPos}%` }}
        >
          <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white dark:bg-[#192948] border-2 border-[var(--ac,#9270E8)] shadow-lg flex items-center justify-center text-[var(--ac,#9270E8)]">
            <MoveHorizontal className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
};
