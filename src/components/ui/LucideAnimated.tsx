import React from 'react';
import { motion } from 'motion/react';
import { useHub } from '../../context/HubContext';

export type AnimatedIconMotionKind =
  | 'lift'
  | 'spin'
  | 'snip'
  | 'sparkle'
  | 'pulse'
  | 'tilt'
  | 'nudge';

const ICON_KIND_MAP: Record<string, AnimatedIconMotionKind> = {
  Settings: 'spin',
  RefreshCw: 'spin',
  RotateCw: 'spin',
  Scissors: 'snip',
  Crop: 'snip',
  Sparkles: 'sparkle',
  Wand2: 'sparkle',
  Star: 'sparkle',
  Zap: 'sparkle',
  Printer: 'pulse',
  Camera: 'pulse',
  QrCode: 'pulse',
  Search: 'tilt',
  ScanSearch: 'tilt',
  FileSearch: 'tilt',
  Wrench: 'tilt',
  PenTool: 'tilt',
  Palette: 'tilt',
  Home: 'lift',
  LayoutGrid: 'lift',
  Layers: 'lift',
  BookOpen: 'lift',
  FileText: 'lift',
  FolderArchive: 'lift',
  Combine: 'nudge',
  Split: 'nudge',
  ArrowLeftRight: 'nudge',
};

interface AnimatedIconWrapperProps {
  iconName?: string;
  kind?: AnimatedIconMotionKind;
  active?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Lucide-Animated motion wrapper powered by motion/react.
 * Adds subtle semantic micro-animations to Lucide SVG icons on hover/tap/active state
 * while automatically becoming static in reduced-effects or low-power modes.
 */
export const LucideAnimatedWrapper: React.FC<AnimatedIconWrapperProps> = ({
  iconName,
  kind,
  active = false,
  className = '',
  children,
}) => {
  const { settings, appearanceState } = useHub();
  const disableAnim =
    settings.reduceEffects ||
    (settings.animationIntensity ?? 85) === 0 ||
    appearanceState.capabilities.reducedMotion;

  if (disableAnim) {
    return <span className={`inline-flex items-center justify-center ${className}`}>{children}</span>;
  }

  const resolvedKind = kind || (iconName ? ICON_KIND_MAP[iconName] : undefined) || 'lift';

  const hoverVariants: Record<AnimatedIconMotionKind, { [key: string]: number | number[] }> = {
    lift: { y: -2, scale: 1.08 },
    spin: { rotate: 65, scale: 1.05 },
    snip: { rotate: -14, scale: 1.1 },
    sparkle: { scale: 1.16, rotate: 10 },
    pulse: { scale: 1.1, y: -1 },
    tilt: { rotate: -12, scale: 1.08 },
    nudge: { x: 2, scale: 1.06 },
  };

  return (
    <motion.span
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      animate={active ? { scale: 1.06 } : { scale: 1 }}
      whileHover={hoverVariants[resolvedKind]}
      whileTap={{ scale: 0.92 }}
      transition={{ type: 'spring', stiffness: 420, damping: 22 }}
    >
      {children}
    </motion.span>
  );
};
