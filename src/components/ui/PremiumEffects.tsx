import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform, AnimatePresence } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  CheckCircle2,
  BookOpen,
  Scissors,
  Sparkles,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { HubToolDefinition } from '../../types/hub';
import { HubIcon } from '../hub/HubIcon';
import { cn } from '../../lib/utils';

/**
 * 1. AuroraBackground (React Bits inspired)
 * Subtle GPU-light aurora mesh; auto-disables on classic mode or reduced effects.
 */
export const AuroraBackground: React.FC = () => {
  const { appearanceState, settings } = useHub();

  if (settings.reduceEffects || appearanceState.effective === 'classic') {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <div
        className="stalo-aurora-orb-a absolute -top-[18%] -left-[10%] h-[52vh] w-[52vw] rounded-full opacity-35 dark:opacity-25 blur-[90px]"
        style={{
          background:
            'radial-gradient(circle, rgba(var(--ac-rgb, 146, 112, 232), 0.55) 0%, transparent 70%)',
        }}
      />
      <div
        className="stalo-aurora-orb-b absolute -bottom-[16%] -right-[10%] h-[50vh] w-[50vw] rounded-full opacity-30 dark:opacity-20 blur-[100px]"
        style={{
          background:
            'radial-gradient(circle, rgba(141, 212, 235, 0.55) 0%, transparent 70%)',
        }}
      />
    </div>
  );
};

/**
 * 2. NumberTicker (Magic UI inspired)
 * Smooth animated numeric counter with tabular-nums formatting.
 */
interface NumberTickerProps {
  value: number;
  className?: string;
  suffix?: string;
  prefix?: string;
}

export const NumberTicker: React.FC<NumberTickerProps> = ({
  value,
  className,
  suffix = '',
  prefix = '',
}) => {
  const { settings } = useHub();
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    if (settings.reduceEffects || settings.animationIntensity === 0) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    const duration = Math.max(220, Math.min(720, 480 * ((settings.animationIntensity ?? 85) / 100)));
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        prevRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, settings.reduceEffects, settings.animationIntensity]);

  return (
    <span className={cn('tabular-nums', className)}>
      {prefix}
      {display.toLocaleString('pt-BR')}
      {suffix}
    </span>
  );
};

/**
 * 3. Circular Theme Transition helper (Magic UI Animated Theme Toggler)
 */
export function triggerCircularThemeTransition(
  event: React.MouseEvent<HTMLElement> | null,
  applyTheme: () => void,
  reduceEffects = false
) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void> };
  };

  if (
    reduceEffects ||
    typeof window === 'undefined' ||
    !doc.startViewTransition ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    applyTheme();
    return;
  }

  const x = event ? event.clientX : window.innerWidth / 2;
  const y = event ? event.clientY : 32;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  try {
    const transition = doc.startViewTransition(() => {
      applyTheme();
    });
    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 460,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        }
      );
    });
  } catch {
    applyTheme();
  }
}

/**
 * 4. FloatingDock (Magic UI macOS-style magnifying favorites dock — desktop/tablet)
 */
interface DockItemProps {
  tool: HubToolDefinition;
  mouseX: ReturnType<typeof useMotionValue<number>>;
  onOpen: (tool: HubToolDefinition) => void;
  reduceEffects: boolean;
}

const DockIconItem: React.FC<DockItemProps> = ({ tool, mouseX, onOpen, reduceEffects }) => {
  const ref = useRef<HTMLButtonElement | null>(null);
  const distance = useTransform(mouseX, (val: number) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const widthSync = useTransform(distance, [-120, 0, 120], [42, reduceEffects ? 44 : 60, 42]);
  const width = useSpring(widthSync, { mass: 0.12, stiffness: 220, damping: 16 });

  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={() => onOpen(tool)}
      style={{ width, height: width }}
      title={tool.name}
      aria-label={tool.name}
      className="group relative flex items-center justify-center rounded-2xl bg-white/85 dark:bg-[#192948]/90 border border-slate-200/80 dark:border-[#2B436E] text-slate-800 dark:text-slate-100 shadow-sm hover:border-[var(--ac,#9270E8)] hover:text-[var(--ac,#9270E8)] transition-colors"
    >
      <HubIcon name={tool.iconName} className="w-5 h-5" />
      <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 dark:bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-white dark:text-slate-900 opacity-0 group-hover:opacity-100 transition-opacity shadow-md">
        {tool.name}
      </span>
    </motion.button>
  );
};

interface FloatingDockProps {
  tools: HubToolDefinition[];
  onOpenTool: (tool: HubToolDefinition) => void;
}

export const FloatingDock: React.FC<FloatingDockProps> = ({ tools, onOpenTool }) => {
  const { settings } = useHub();
  const mouseX = useMotionValue(Infinity);

  if (tools.length === 0) return null;

  return (
    <div className="hidden lg:flex fixed bottom-4 left-1/2 -translate-x-1/2 z-40 pointer-events-none">
      <motion.div
        onMouseMove={(e) => mouseX.set(e.pageX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="pointer-events-auto flex items-end gap-2 px-3 py-2 rounded-[22px] stalo-mobile-nav-glass"
      >
        <span className="self-center px-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Dock
        </span>
        {tools.slice(0, 7).map((tool) => (
          <DockIconItem
            key={tool.id}
            tool={tool}
            mouseX={mouseX}
            onOpen={onOpenTool}
            reduceEffects={settings.reduceEffects}
          />
        ))}
      </motion.div>
    </div>
  );
};

/**
 * 5. StudioCarousel3D (Aceternity / 3D perspective interactive carousel for the 3 STALO Studios)
 */
interface StudioCardItem {
  id: string;
  toolId: string;
  name: string;
  tagline: string;
  specs: string;
  gradient: string;
  icon: React.ReactNode;
}

const STUDIO_ITEMS: StudioCardItem[] = [
  {
    id: 'agenda',
    toolId: 'studio_agenda',
    name: 'STALO Agenda Studio',
    tagline: 'Miolos 1DPP, 2DPP, Planner Semanal, calendário automático e capa personalizada em PDF vetorial.',
    specs: 'A5 · B5 · Wire-o · PDF Vetorial',
    gradient: 'from-[#6C4AD6] via-[#8462E0] to-[#4A7CC7]',
    icon: <BookOpen className="w-6 h-6" />,
  },
  {
    id: 'card_cutter',
    toolId: 'studio_card_cutter',
    name: 'STALO Card Cutter',
    tagline: 'Imposição precisa de cartões, adesivos e tags com sangria, marcas de corte e aproveitamento automático.',
    specs: 'A4 · A3 · SRA3 · Corte Preciso',
    gradient: 'from-[#0E7490] via-[#2563EB] to-[#6D28D9]',
    icon: <Scissors className="w-6 h-6" />,
  },
  {
    id: 'baralho',
    toolId: 'studio_baralho',
    name: 'STALO Baralho Studio',
    tagline: 'Baralhos personalizados frente e verso com cartas extras, alinhamento milimétrico e PDF pronto para gráfica.',
    specs: 'Frente/Verso · Sangria · Alta Definição',
    gradient: 'from-[#1E293B] via-[#4F46E5] to-[#7C3AED]',
    icon: <Sparkles className="w-6 h-6" />,
  },
];

interface StudioCarousel3DProps {
  onOpenStudio: (toolId: string) => void;
}

export const StudioCarousel3D: React.FC<StudioCarousel3DProps> = ({ onOpenStudio }) => {
  const [activeIdx, setActiveIdx] = useState(0);

  const prev = () => setActiveIdx((i) => (i - 1 + STUDIO_ITEMS.length) % STUDIO_ITEMS.length);
  const next = () => setActiveIdx((i) => (i + 1) % STUDIO_ITEMS.length);

  return (
    <div className="relative flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--ac,#9270E8)]">
            Estúdios Interativos 3D
          </span>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 leading-tight">
            Produção gráfica dedicada
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prev}
            aria-label="Estúdio anterior"
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#2A426E] bg-white/90 dark:bg-[#192948]/90 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:border-[var(--ac,#9270E8)] transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Próximo estúdio"
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-[#2A426E] bg-white/90 dark:bg-[#192948]/90 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:border-[var(--ac,#9270E8)] transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3D Perspective Stage */}
      <div
        className="relative h-[228px] sm:h-[238px] w-full overflow-hidden rounded-[22px]"
        style={{ perspective: 1100 }}
      >
        <AnimatePresence initial={false} mode="popLayout">
          {STUDIO_ITEMS.map((studio, idx) => {
            const offset =
              ((idx - activeIdx + STUDIO_ITEMS.length + 1) % STUDIO_ITEMS.length) - 1;
            const isCenter = offset === 0;

            return (
              <motion.div
                key={studio.id}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.22}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -45) next();
                  else if (info.offset.x > 45) prev();
                }}
                animate={{
                  x: `${offset * 52}%`,
                  scale: isCenter ? 1 : 0.86,
                  rotateY: offset * -16,
                  opacity: isCenter ? 1 : 0.45,
                  zIndex: isCenter ? 20 : 10,
                }}
                transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                onClick={() => {
                  if (isCenter) onOpenStudio(studio.toolId);
                  else setActiveIdx(idx);
                }}
                className={cn(
                  'absolute inset-x-0 sm:inset-x-6 top-1 bottom-1 rounded-[22px] p-5 text-white shadow-xl cursor-pointer select-none flex flex-col justify-between bg-gradient-to-br border border-white/25',
                  studio.gradient
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-white/18 backdrop-blur-md border border-white/25 flex items-center justify-center shrink-0">
                    {studio.icon}
                  </div>
                  <span className="text-[10px] font-bold tracking-wide px-2.5 py-1 rounded-xl bg-black/25 border border-white/15 backdrop-blur-sm">
                    {studio.specs}
                  </span>
                </div>

                <div className="space-y-1.5 min-w-0">
                  <h4 className="text-lg sm:text-xl font-extrabold tracking-tight truncate">
                    {studio.name}
                  </h4>
                  <p className="text-xs sm:text-[13px] text-white/85 line-clamp-2 leading-relaxed">
                    {studio.tagline}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/15">
                  <span className="text-[11px] font-semibold text-white/90">
                    {isCenter ? 'Abrir estúdio completo' : 'Tocar para focalizar'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold bg-white text-slate-900 px-3 py-1.5 rounded-xl shadow-sm">
                    Abrir
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Dots */}
      <div className="flex items-center justify-center gap-1.5">
        {STUDIO_ITEMS.map((studio, idx) => (
          <button
            key={studio.id}
            type="button"
            onClick={() => setActiveIdx(idx)}
            aria-label={`Selecionar ${studio.name}`}
            className={cn(
              'h-2 rounded-full transition-all',
              idx === activeIdx
                ? 'w-7 bg-[var(--ac,#9270E8)]'
                : 'w-2 bg-slate-300 dark:bg-slate-600'
            )}
          />
        ))}
      </div>
    </div>
  );
};

/**
 * 6. AnimatedProgressBar with completion badge
 */
interface AnimatedProgressBarProps {
  value: number;
  label?: string;
  completed?: boolean;
  className?: string;
}

export const AnimatedProgressBar: React.FC<AnimatedProgressBarProps> = ({
  value,
  label,
  completed = false,
  className,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || completed) && (
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            {completed && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
            {label || (completed ? 'Concluído com sucesso' : 'Processando...')}
          </span>
          <span className="font-mono text-slate-500 dark:text-slate-400">{Math.round(clamped)}%</span>
        </div>
      )}
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-[#1E3156]">
        <motion.div
          initial={false}
          animate={{ width: `${clamped}%` }}
          transition={{ type: 'spring', stiffness: 180, damping: 24 }}
          className={cn(
            'h-full rounded-full',
            completed
              ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
              : 'bg-gradient-to-r from-[var(--ac,#9270E8)] to-[#6CC5E0]'
          )}
        />
      </div>
    </div>
  );
};
