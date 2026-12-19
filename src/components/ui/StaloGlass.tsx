import React, { useEffect, useRef, useState } from 'react';
import { LiquiGlass, type LiquiGlassProps } from '@liqui-design/glass';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogDismiss,
  DialogTitle,
} from '../liqui/dialog';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../liqui/popover';
import {
  Progress,
  ProgressTrack,
} from '../liqui/progress';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '../liqui/menu';
import { Toaster as SonnerToaster, toast as sonnerToast } from 'sonner';
import { ToastProvider } from '../liqui/toast';
import { GlassButton, type GlassButtonSize } from '../liquid-glass/glass-button';
import { GlassTabs, type GlassTabOption } from '../liquid-glass/glass-tabs';
import {
  GlassDropdownMenu,
  GlassDropdownMenuContent,
  GlassDropdownMenuItem,
  GlassDropdownMenuSeparator,
  GlassDropdownMenuTrigger,
} from '../liquid-glass/glass-dropdown-menu';
import { GlassSlideToConfirm } from '../liquid-glass/glass-slide-to-confirm';
import { GlassSearch, type GlassSearchItem, type GlassSearchLayer } from '../liquid-glass/glass-search';
import { Switch as LiquidSwitch } from '../liquid-glass/controls/Switch';
import { RangeSlider as LiquidRangeSlider } from '../liquid-glass/controls/RangeSlider';
import { useHub } from '../../context/HubContext';
import { cn } from '../../lib/utils';

/* ============================================================================
   1. LIQUI DESIGN SURFACES (Cards, Panels, Modals, Popovers, Progress, Toasts)
   ============================================================================ */

export { ToastProvider as StaloToastProvider };
export { Popover as StaloPopover, PopoverTrigger as StaloPopoverTrigger, PopoverContent as StaloPopoverContent };

/**
 * Responsive Sonner Toaster styled for STALO Glass.
 * - On mobile (< 768px): anchored at top-center below header so it NEVER overlaps MobileBottomNav.
 * - On desktop (>= 768px): anchored at bottom-right with smooth glass stack.
 */
export const StaloToaster: React.FC = () => {
  const { settings } = useHub();
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <SonnerToaster
      theme={settings.theme === 'light' ? 'light' : 'dark'}
      position={isMobile ? 'top-center' : 'bottom-right'}
      richColors
      closeButton
      visibleToasts={4}
      gap={10}
      offset={isMobile ? 68 : 20}
      mobileOffset={{ top: 'calc(env(safe-area-inset-top, 0px) + 64px)', left: 12, right: 12 }}
      toastOptions={{
        classNames: {
          toast:
            'stalo-sonner-toast !border !border-white/70 dark:!border-[#8DD4EB]/22 !bg-white/90 dark:!bg-[#132240]/92 !text-[#10203A] dark:!text-[#F4F8FC]',
          title: '!font-bold !text-[13px]',
          description: '!text-[12px] !text-[#5B6D85] dark:!text-[#9FB4CF]',
        },
      }}
    />
  );
};

export function useStaloToast() {
  return {
    toast: (opts: { title: string; description?: string; variant?: 'success' | 'info' | 'danger' | 'warning' }) => {
      const duration = 3800;
      if (opts.variant === 'success') {
        sonnerToast.success(opts.title, { description: opts.description, duration });
      } else if (opts.variant === 'danger') {
        sonnerToast.error(opts.title, { description: opts.description, duration });
      } else if (opts.variant === 'warning') {
        sonnerToast.warning(opts.title, { description: opts.description, duration });
      } else {
        sonnerToast.info(opts.title, { description: opts.description, duration });
      }
    },
  };
}

/**
 * Lightweight pointer-tracking spotlight handler for interactive STALO Glass cards.
 * Only tracks mouse pointers (zero overhead on touch/mobile or reduced-effects).
 */
export function useCardSpotlight(enabled = true) {
  const { settings, appearanceState } = useHub();
  const active =
    enabled &&
    !settings.reduceEffects &&
    appearanceState.effective !== 'classic' &&
    !appearanceState.capabilities.isLowPowerOrSoftware;

  const onPointerMove = React.useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (!active || e.pointerType !== 'mouse') return;
      const el = e.currentTarget;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      el.style.setProperty('--my', `${e.clientY - rect.top}px`);
    },
    [active]
  );

  return active ? { onPointerMove } : {};
}

interface StaloPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Use live LiquiGlass SVG refraction surface in liquid modes (best for hero/featured panels, not huge grids) */
  refract?: boolean;
  /** Interactive hover elevation + pointer spotlight */
  interactive?: boolean;
  /** Enable interactive pointer spotlight glow */
  spotlight?: boolean;
  /** Custom LiquiGlass overrides */
  glass?: Partial<LiquiGlassProps>;
  /** Corner radius for LiquiGlass (default 24) */
  radius?: number;
}

export const StaloPanel: React.FC<StaloPanelProps> = ({
  refract = false,
  interactive = false,
  spotlight = true,
  glass,
  radius = 24,
  className,
  children,
  onPointerMove,
  ...rest
}) => {
  const { appearanceState } = useHub();
  const isGlass = appearanceState.effective !== 'classic';
  const spotlightHandlers = useCardSpotlight(isGlass && spotlight);

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    spotlightHandlers.onPointerMove?.(e);
    onPointerMove?.(e);
  };

  if (isGlass && refract) {
    return (
      <LiquiGlass
        radius={radius}
        blur={1.4}
        frost={0.54}
        refraction={58}
        bezel={22}
        {...glass}
        className={cn(
          'block transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
          interactive && 'hover:-translate-y-0.5',
          spotlight && 'stalo-spotlight-card',
          className
        )}
        contentClassName="w-full h-full"
        onPointerMove={handlePointerMove as any}
        {...(rest as any)}
      >
        {children}
      </LiquiGlass>
    );
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      className={cn(
        'rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow',
        isGlass && 'stalo-glass-surface',
        isGlass && spotlight && 'stalo-spotlight-card',
        isGlass && interactive && 'stalo-glass-interactive',
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
};

interface StaloModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
}

export const StaloModal: React.FC<StaloModalProps> = ({
  open,
  onOpenChange,
  title,
  description,
  className,
  children,
}) => {
  const { appearanceState } = useHub();
  const isGlass = appearanceState.effective !== 'classic';

  if (!isGlass) {
    if (!open) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Modal STALO HUB'}
        className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget) onOpenChange(false);
        }}
      >
        <div
          className={cn(
            'bg-white dark:bg-[#121E36] text-[var(--tx)] border border-[#DCEEF7] dark:border-[#2A4068] rounded-3xl shadow-2xl max-w-md w-full p-6 sm:p-8 relative max-h-[92dvh] overflow-y-auto overscroll-contain',
            className
          )}
        >
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => onOpenChange(false)}
            className="absolute top-4 right-4 text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white p-1.5 rounded-xl cursor-pointer transition-colors"
          >
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden>
              <path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
          {title && <h3 className="text-lg font-extrabold text-[#10203A] dark:text-white">{title}</h3>}
          {description && <p className="mt-1 text-xs text-[#5B6D85] dark:text-[#9FB4CF]">{description}</p>}
          {children}
        </div>
      </div>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn('w-full max-w-md max-h-[92dvh] overflow-y-auto overscroll-contain', className)}
        glass={{ radius: 26, frost: 0.65, blur: 2, refraction: 95, bezel: 26 }}
      >
        <DialogDismiss />
        {title && <DialogTitle>{title}</DialogTitle>}
        {description && <DialogDescription>{description}</DialogDescription>}
        {children}
      </DialogContent>
    </Dialog>
  );
};

interface StaloProgressProps {
  value: number;
  max?: number;
  className?: string;
  indicatorClassName?: string;
  'aria-label'?: string;
}

export const StaloProgress: React.FC<StaloProgressProps> = ({
  value,
  max = 100,
  className,
  indicatorClassName,
  'aria-label': ariaLabel,
}) => {
  const { appearanceState } = useHub();
  const pct = Math.max(0, Math.min(100, Math.round((value / Math.max(1, max)) * 100)));

  if (appearanceState.effective !== 'classic') {
    return (
      <Progress value={pct} max={100} aria-label={ariaLabel} className={cn('w-full', className)}>
        <ProgressTrack className="h-2" />
      </Progress>
    );
  }

  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
      className={cn('w-full h-2 rounded-full bg-[#EAE1FF] dark:bg-[#233760] overflow-hidden', className)}
    >
      <div
        className={cn('h-full rounded-full bg-[#9270E8] transition-[width] duration-300', indicatorClassName)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

/* ============================================================================
   2. LIQUID GLASS UI INTERACTIVE CONTROLS
      (Buttons, Sliding Lens Tabs, Switches, Sliders, Dropdowns, Search, Slide-to-Confirm)
   ============================================================================ */

interface StaloButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: GlassButtonSize;
  icon?: React.ReactNode;
  iconPosition?: 'start' | 'end';
  pull?: boolean;
}

export const StaloButton: React.FC<StaloButtonProps> = ({
  variant = 'primary',
  size = 'md',
  icon,
  iconPosition = 'start',
  pull = true,
  className,
  children,
  disabled,
  type = 'button',
  onClick,
  ...rest
}) => {
  const { appearanceState } = useHub();
  const eff = appearanceState.effective;

  const sizeMap: Record<GlassButtonSize, string> = {
    sm: 'h-8 px-3 text-xs gap-1.5',
    md: 'h-10 px-4 text-xs sm:text-[13px] gap-2',
    lg: 'h-11 px-5 text-sm gap-2',
    xl: 'h-12 px-6 text-sm gap-2.5',
  };

  if (eff === 'liquid-webgl') {
    const isTinted = variant === 'primary' || variant === 'danger';
    const tintedClasses =
      variant === 'primary'
        ? 'bg-[#9270E8] text-white'
        : variant === 'danger'
        ? 'bg-rose-600 text-white'
        : 'text-[#10203A] dark:text-[#F4F8FC]';

    return (
      <GlassButton
        material={isTinted ? 'tinted' : 'clear'}
        size={size}
        icon={icon}
        iconPosition={iconPosition}
        pull={pull}
        tempo="quick"
        disabled={disabled}
        type={type}
        onClick={onClick as any}
        className={cn('rounded-xl font-semibold', tintedClasses, className)}
        {...(rest as any)}
      >
        {children}
      </GlassButton>
    );
  }

  const variantClasses =
    eff === 'liquid'
      ? {
          primary:
            'bg-gradient-to-b from-[#9E7DF0] to-[#835EE2] hover:from-[#A688F4] hover:to-[#7953DC] text-white border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_10px_24px_-10px_rgba(146,112,232,0.8)] active:scale-[0.97]',
          secondary:
            'bg-white/70 dark:bg-[#1E3156]/65 backdrop-blur-md hover:bg-white/90 dark:hover:bg-[#263D6A]/80 text-[#172554] dark:text-[#E6F4FC] border border-white/80 dark:border-[#8DD4EB]/22 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_6px_18px_-10px_rgba(15,35,66,0.2)] active:scale-[0.97]',
          ghost:
            'bg-transparent hover:bg-white/50 dark:hover:bg-white/10 text-[#465A75] dark:text-[#CBE3F7] active:scale-[0.97]',
          danger:
            'bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-600 text-white border border-white/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_8px_20px_-8px_rgba(225,29,72,0.65)] active:scale-[0.97]',
        }
      : {
          primary:
            'bg-[#9270E8] hover:bg-[#7F5CE0] text-white shadow-[0_10px_22px_-10px_rgba(146,112,232,0.85)]',
          secondary:
            'bg-[#EEF8FC] dark:bg-[#22355B] hover:bg-[#DDF2FA] dark:hover:bg-[#2B4372] text-[#172554] dark:text-[#DDF2FA] border border-[#DCEEF7] dark:border-[#2A4068]',
          ghost:
            'bg-transparent hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] text-[#465A75] dark:text-[#CBE3F7]',
          danger: 'bg-rose-600 hover:bg-rose-500 text-white',
        };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex items-center justify-center rounded-xl font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#9270E8] disabled:opacity-50 disabled:cursor-not-allowed',
        sizeMap[size],
        variantClasses[variant],
        className
      )}
      {...rest}
    >
      {icon && iconPosition === 'start' && <span className="shrink-0 flex">{icon}</span>}
      {children}
      {icon && iconPosition === 'end' && <span className="shrink-0 flex">{icon}</span>}
    </button>
  );
};

interface StaloTabsProps<T extends string> {
  options: readonly GlassTabOption<T>[];
  value: T;
  onValueChange: (val: T) => void;
  'aria-label': string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function StaloTabs<T extends string>({
  options,
  value,
  onValueChange,
  'aria-label': ariaLabel,
  size = 'sm',
  className,
}: StaloTabsProps<T>) {
  const { appearanceState } = useHub();
  const eff = appearanceState.effective;

  if (eff === 'liquid-webgl') {
    return (
      <GlassTabs
        aria-label={ariaLabel}
        options={options}
        value={value}
        onValueChange={onValueChange}
        size={size}
        highlightClassName="bg-[#9270E8] text-white shadow-sm"
        className={cn(
          'bg-white/60 dark:bg-[#101B32]/70 backdrop-blur-md border border-white/70 dark:border-[#8DD4EB]/15',
          className
        )}
      />
    );
  }

  const sizeClass =
    size === 'lg'
      ? 'px-4 py-2 text-xs sm:text-sm gap-2'
      : size === 'md'
      ? 'px-3.5 py-1.5 text-xs gap-1.5'
      : 'px-2.5 py-1.5 text-[11px] gap-1';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 p-1 rounded-xl',
        eff === 'liquid'
          ? 'bg-white/65 dark:bg-[#101B32]/65 backdrop-blur-md border border-white/75 dark:border-[#8DD4EB]/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]'
          : 'bg-[#EEF8FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273C63]',
        className
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={opt['aria-label']}
            onClick={() => onValueChange(opt.value)}
            className={cn(
              'inline-flex items-center justify-center rounded-lg font-bold whitespace-nowrap cursor-pointer transition-all duration-180',
              sizeClass,
              selected
                ? eff === 'liquid'
                  ? 'bg-gradient-to-b from-[#9E7DF0] to-[#835EE2] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_12px_-4px_rgba(146,112,232,0.65)]'
                  : 'bg-[#9270E8] text-white shadow-xs'
                : 'text-[#35547B] dark:text-[#CBE3F7] hover:text-[#10203A] dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5'
            )}
          >
            {opt.icon && <span className="shrink-0 flex">{opt.icon}</span>}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface StaloSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

export const StaloSwitch: React.FC<StaloSwitchProps> = ({
  checked,
  onChange,
  label,
  description,
  size = 'md',
  disabled = false,
}) => {
  const { appearanceState, settings } = useHub();
  const eff = appearanceState.effective;

  if (eff === 'liquid-webgl') {
    return (
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#10203A] dark:text-white">{label}</p>
          {description && (
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">{description}</p>
          )}
        </div>
        <div className="shrink-0">
          <LiquidSwitch
            checked={checked}
            onChange={onChange}
            label=""
            theme={settings.theme === 'light' ? 'light' : 'dark'}
            color={settings.accentColor || '#9270E8'}
            size={size}
            disabled={disabled}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#10203A] dark:text-white">{label}</p>
        {description && (
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'w-12 h-6.5 rounded-full transition-all duration-200 p-0.5 cursor-pointer shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-[#9270E8] disabled:opacity-50',
          checked
            ? eff === 'liquid'
              ? 'bg-gradient-to-r from-[#9270E8] to-[#7F5CE0] shadow-[inset_0_1px_2px_rgba(255,255,255,0.4),0_4px_12px_-3px_rgba(146,112,232,0.65)]'
              : 'bg-[#9270E8]'
            : eff === 'liquid'
            ? 'bg-[#CDE5F0]/80 dark:bg-[#24385D]/80 backdrop-blur-sm border border-white/60 dark:border-white/10 shadow-inner'
            : 'bg-[#CDE5F0] dark:bg-[#2A4068]'
        )}
      >
        <span
          className={cn(
            'block w-5.5 h-5.5 rounded-full bg-white transition-transform duration-200 ease-[cubic-bezier(0.22,1.2,0.36,1)]',
            eff === 'liquid' && 'shadow-[0_2px_6px_rgba(15,35,66,0.28),inset_0_1px_1px_rgba(255,255,255,1)]',
            checked ? 'translate-x-5.5' : 'translate-x-0'
          )}
        />
      </button>
    </div>
  );
};

interface StaloSliderProps {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  unit?: string;
}

export const StaloSlider: React.FC<StaloSliderProps> = ({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
  unit = '',
}) => {
  const { appearanceState, settings } = useHub();
  const eff = appearanceState.effective;

  if (eff === 'liquid-webgl') {
    return (
      <div className="space-y-1">
        <LiquidRangeSlider
          value={value}
          onChange={onChange}
          min={min}
          max={max}
          step={step}
          label={unit ? `${label} (${unit})` : label}
          theme={settings.theme === 'light' ? 'light' : 'dark'}
          color={settings.accentColor || '#9270E8'}
          size="sm"
          showValue
        />
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#10203A] dark:text-white">{label}</span>
        <span className="font-mono tabular-nums font-bold text-[#9270E8] dark:text-[#A78BFA]">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="w-full stalo-slider cursor-pointer"
      />
    </div>
  );
};

export interface StaloDropdownOption {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  active?: boolean;
  destructive?: boolean;
  separatorBefore?: boolean;
  onSelect: () => void;
}

interface StaloDropdownProps {
  trigger: React.ReactNode;
  header?: React.ReactNode;
  items: StaloDropdownOption[];
  align?: 'start' | 'center' | 'end';
  triggerClassName?: string;
  'aria-label'?: string;
}

export const StaloDropdown: React.FC<StaloDropdownProps> = ({
  trigger,
  header,
  items,
  align = 'end',
  triggerClassName,
  'aria-label': ariaLabel,
}) => {
  const { appearanceState } = useHub();
  const eff = appearanceState.effective;
  const [classicOpen, setClassicOpen] = useState(false);
  const classicRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (eff !== 'classic' || !classicOpen) return;
    const onDown = (e: MouseEvent) => {
      if (classicRef.current && !classicRef.current.contains(e.target as Node)) {
        setClassicOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [eff, classicOpen]);

  if (eff === 'liquid-webgl') {
    return (
      <GlassDropdownMenu tempo="quick">
        <GlassDropdownMenuTrigger
          aria-label={ariaLabel}
          className={cn('h-10 rounded-xl px-3 text-xs font-semibold', triggerClassName)}
        >
          {trigger}
        </GlassDropdownMenuTrigger>
        <GlassDropdownMenuContent align={align} className="min-w-56 z-50">
          {header && (
            <div className="px-3 py-2 border-b border-current/10 mb-1">
              {header}
            </div>
          )}
          {items.map((item) => (
            <React.Fragment key={item.id}>
              {item.separatorBefore && <GlassDropdownMenuSeparator />}
              <GlassDropdownMenuItem
                destructive={item.destructive}
                onSelect={item.onSelect}
                className={cn(
                  'text-xs h-9',
                  item.active && 'font-bold text-[#9270E8] dark:text-[#A78BFA]'
                )}
              >
                {item.icon && <span className="shrink-0 flex">{item.icon}</span>}
                <span className="flex-1 truncate">{item.label}</span>
                {item.active && <span className="text-[10px] font-bold">●</span>}
              </GlassDropdownMenuItem>
            </React.Fragment>
          ))}
        </GlassDropdownMenuContent>
      </GlassDropdownMenu>
    );
  }

  if (eff === 'liquid') {
    return (
      <Menu>
        <MenuTrigger
          aria-label={ariaLabel}
          className={cn(
            'inline-flex items-center justify-center gap-2 h-10 px-3 rounded-xl bg-white/70 dark:bg-[#192948]/70 backdrop-blur-md border border-white/80 dark:border-[#8DD4EB]/22 hover:border-[#9270E8] text-xs font-semibold text-[#10203A] dark:text-white transition-all cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] outline-none focus-visible:ring-2 focus-visible:ring-[#9270E8]',
            triggerClassName
          )}
        >
          {trigger}
        </MenuTrigger>
        <MenuContent align={align} className="min-w-56 z-50">
          {header && (
            <div className="px-2.5 py-2 border-b border-[color-mix(in_srgb,var(--lq-text)_12%,transparent)] mb-1">
              {header}
            </div>
          )}
          {items.map((item) => (
            <React.Fragment key={item.id}>
              {item.separatorBefore && <MenuSeparator />}
              <MenuItem
                variant={item.destructive ? 'danger' : 'default'}
                onClick={item.onSelect}
                className={cn(
                  'py-2 px-2.5 text-xs cursor-pointer',
                  item.active && 'font-bold text-[#9270E8] dark:text-[#A78BFA]'
                )}
              >
                {item.icon && <span className="shrink-0 flex">{item.icon}</span>}
                <span className="flex-1 truncate">{item.label}</span>
                {item.active && <span className="text-[10px] font-bold">●</span>}
              </MenuItem>
            </React.Fragment>
          ))}
        </MenuContent>
      </Menu>
    );
  }

  return (
    <div className="relative" ref={classicRef}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={classicOpen}
        onClick={() => setClassicOpen((o) => !o)}
        className={cn(
          'inline-flex items-center justify-center gap-2 h-10 px-3 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] hover:border-[#9270E8] text-xs font-semibold text-[#10203A] dark:text-white transition-colors cursor-pointer',
          triggerClassName
        )}
      >
        {trigger}
      </button>

      {classicOpen && (
        <div
          className={cn(
            'absolute mt-2 w-60 rounded-2xl bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] shadow-2xl p-2 space-y-1 z-50',
            align === 'start' ? 'left-0' : 'right-0'
          )}
        >
          {header && (
            <div className="p-2.5 border-b border-gray-100 dark:border-gray-800 mb-1">
              {header}
            </div>
          )}
          {items.map((item) => (
            <React.Fragment key={item.id}>
              {item.separatorBefore && <div className="my-1 border-t border-gray-100 dark:border-gray-800" />}
              <button
                type="button"
                onClick={() => {
                  item.onSelect();
                  setClassicOpen(false);
                }}
                className={cn(
                  'w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors',
                  item.destructive
                    ? 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                    : item.active
                    ? 'bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6F49D8] dark:text-[#EAE1FF]'
                    : 'text-[#10203A] dark:text-white hover:bg-[#F4F9FC] dark:hover:bg-[#121E36]'
                )}
              >
                {item.icon && <span className="shrink-0 flex">{item.icon}</span>}
                <span className="flex-1 truncate">{item.label}</span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};

const FrostedSlideToConfirm: React.FC<{
  label: string;
  pendingLabel: string;
  successLabel: string;
  onConfirm: () => unknown;
  destructive: boolean;
}> = ({ label, pendingLabel, successLabel, onConfirm, destructive }) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<'idle' | 'pending' | 'success'>('idle');

  const finishConfirm = async () => {
    setStatus('pending');
    setProgress(1);
    try {
      await onConfirm();
      setStatus('success');
      setTimeout(() => {
        setStatus('idle');
        setProgress(0);
      }, 1600);
    } catch {
      setStatus('idle');
      setProgress(0);
    }
  };

  const updateFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const usable = Math.max(1, rect.width - 40);
    const p = Math.max(0, Math.min(1, (clientX - rect.left - 20) / usable));
    setProgress(p);
    return p;
  };

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      onKeyDown={(e) => {
        if (status !== 'idle') return;
        if (e.key === 'End' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          finishConfirm();
        }
      }}
      onPointerDown={(e) => {
        if (status !== 'idle') return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
        const p = updateFromClientX(e.clientX);
        if (p >= 0.94) {
          setDragging(false);
          finishConfirm();
        }
      }}
      onPointerMove={(e) => {
        if (!dragging || status !== 'idle') return;
        const p = updateFromClientX(e.clientX);
        if (p >= 0.94) {
          setDragging(false);
          finishConfirm();
        }
      }}
      onPointerUp={(e) => {
        if (!dragging) return;
        setDragging(false);
        const p = updateFromClientX(e.clientX);
        if (p >= 0.78) {
          finishConfirm();
        } else {
          setProgress(0);
        }
      }}
      onPointerCancel={() => {
        setDragging(false);
        if (status === 'idle') setProgress(0);
      }}
      className="relative h-10 w-full max-w-[260px] sm:w-72 rounded-full select-none touch-none overflow-hidden bg-white/65 dark:bg-[#192948]/70 backdrop-blur-md border border-white/80 dark:border-[#8DD4EB]/22 shadow-[inset_0_1px_2px_rgba(15,35,66,0.12)] cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-[#9270E8]"
    >
      <div
        className={cn(
          'absolute inset-y-0 left-0 rounded-full transition-[width] duration-75',
          destructive
            ? 'bg-gradient-to-r from-rose-500/85 to-rose-600/90'
            : 'bg-gradient-to-r from-[#9E7DF0]/85 to-[#7F5CE0]/90'
        )}
        style={{ width: `calc(${progress * 100}% + ${progress > 0 ? 18 : 0}px)` }}
      />
      <div className="absolute inset-0 flex items-center justify-center pl-8 pr-3 pointer-events-none">
        <span
          className={cn(
            'text-xs font-bold truncate transition-colors',
            progress > 0.45 || status !== 'idle'
              ? 'text-white'
              : 'text-[#172554]/80 dark:text-[#E2EDF8]/85'
          )}
        >
          {status === 'pending' ? pendingLabel : status === 'success' ? successLabel : label}
        </span>
      </div>
      <div
        className="absolute top-1 left-1 w-8 h-8 rounded-full bg-white dark:bg-[#F4F8FC] shadow-[0_3px_10px_rgba(15,35,66,0.28),inset_0_1px_1px_rgba(255,255,255,1)] flex items-center justify-center text-[#10203A] transition-transform duration-75 pointer-events-none"
        style={{ transform: `translateX(${progress * 212}px)` }}
      >
        {status === 'success' ? (
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 3.5 4.5 4.5L6 12.5" />
          </svg>
        )}
      </div>
    </div>
  );
};

interface StaloSlideToConfirmProps {
  label: string;
  pendingLabel?: string;
  successLabel?: string;
  onConfirm: () => unknown;
  destructive?: boolean;
  onCancel?: () => void;
  className?: string;
}

export const StaloSlideToConfirm: React.FC<StaloSlideToConfirmProps> = ({
  label,
  pendingLabel = 'Executando...',
  successLabel = 'Confirmado',
  onConfirm,
  destructive = true,
  onCancel,
  className,
}) => {
  const { appearanceState } = useHub();
  const eff = appearanceState.effective;

  if (eff === 'classic') {
    return (
      <div className={cn('flex flex-wrap items-center gap-2', className)}>
        <button
          type="button"
          onClick={() => onConfirm()}
          className={cn(
            'px-3.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer transition-colors',
            destructive ? 'bg-rose-600 hover:bg-rose-500' : 'bg-[#9270E8] hover:bg-[#7F5CE0]'
          )}
        >
          {label}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-2 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] text-xs font-medium text-[#5B6D85] dark:text-[#9FB4CF] cursor-pointer"
          >
            Cancelar
          </button>
        )}
      </div>
    );
  }

  if (eff === 'liquid') {
    return (
      <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
        <FrostedSlideToConfirm
          label={label}
          pendingLabel={pendingLabel}
          successLabel={successLabel}
          onConfirm={onConfirm}
          destructive={destructive}
        />
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-xl border border-white/60 dark:border-white/15 bg-white/50 dark:bg-white/5 text-xs font-semibold text-[#5B6D85] dark:text-[#9FB4CF] hover:text-[#10203A] dark:hover:text-white cursor-pointer transition-colors"
          >
            Cancelar
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      <GlassSlideToConfirm
        size="sm"
        pendingLabel={pendingLabel}
        successLabel={successLabel}
        resetAfter={1800}
        onConfirm={onConfirm}
        fillClassName={destructive ? 'bg-rose-600 text-white' : 'bg-[#9270E8] text-white'}
        className="w-full max-w-[260px] sm:w-72"
      >
        {label}
      </GlassSlideToConfirm>
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1.5 rounded-xl border border-white/60 dark:border-white/15 bg-white/50 dark:bg-white/5 text-xs font-semibold text-[#5B6D85] dark:text-[#9FB4CF] hover:text-[#10203A] dark:hover:text-white cursor-pointer transition-colors"
        >
          Cancelar
        </button>
      )}
    </div>
  );
};

interface StaloSearchProps {
  layers: GlassSearchLayer[];
  query: string;
  onQueryChange: (q: string) => void;
  onAction: (item: GlassSearchItem, layer: GlassSearchLayer) => void;
  onSubmitClassic: (e: React.FormEvent) => void;
  placeholder?: string;
  className?: string;
}

const FrostedLiquidSearch: React.FC<StaloSearchProps> = ({
  layers,
  query,
  onQueryChange,
  onAction,
  onSubmitClassic,
  placeholder,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [activeLayer, setActiveLayer] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const q = query.trim().toLowerCase();
  const matches = React.useMemo(() => {
    const out: { item: GlassSearchItem; layer: GlassSearchLayer }[] = [];
    for (const layer of layers) {
      if (activeLayer && layer.value !== activeLayer) continue;
      for (const item of layer.items || []) {
        if (!q) {
          out.push({ item, layer });
        } else {
          const hay = `${item.label} ${item.description || ''} ${(item.keywords || []).join(' ')} ${layer.label}`.toLowerCase();
          if (hay.includes(q)) out.push({ item, layer });
        }
        if (out.length >= 8) break;
      }
      if (out.length >= 8) break;
    }
    return out;
  }, [layers, activeLayer, q]);

  return (
    <div ref={rootRef} className={cn('relative flex-1 max-w-xl', className)}>
      <form
        onSubmit={(e) => {
          onSubmitClassic(e);
          setOpen(false);
        }}
        className="flex items-center h-11 rounded-2xl bg-white/72 dark:bg-[#192948]/68 backdrop-blur-xl border border-white/85 dark:border-[#8DD4EB]/22 focus-within:border-[#9270E8] dark:focus-within:border-[#A78BFA] overflow-hidden transition-all shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_22px_-12px_rgba(15,35,66,0.22)]"
      >
        <input
          type="search"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onQueryChange(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Pesquisar ferramentas no STALO HUB"
          className="flex-1 h-full pl-4 pr-2 bg-transparent text-xs sm:text-sm text-[#10203A] dark:text-[#F4F8FC] placeholder:text-[#6C8099] dark:placeholder:text-[#8AA3C4] focus:outline-hidden min-w-0"
        />
        {query && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            className="p-1.5 mr-1 text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white cursor-pointer"
            aria-label="Limpar busca"
          >
            <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden>
              <path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        )}
        <button
          type="submit"
          className="h-full px-4 bg-gradient-to-b from-[#9E7DF0] to-[#835EE2] hover:from-[#A88AF5] hover:to-[#7953DC] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.4)]"
          title="Buscar no catálogo"
          aria-label="Buscar no catálogo"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>
      </form>

      {open && (
        <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-white/88 dark:bg-[#142340]/90 backdrop-blur-2xl border border-white/80 dark:border-[#8DD4EB]/22 shadow-[0_24px_48px_-16px_rgba(15,35,66,0.35),inset_0_1px_0_rgba(255,255,255,0.8)] p-2.5 z-50 space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveLayer(null)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors',
                activeLayer === null
                  ? 'bg-[#9270E8] text-white'
                  : 'bg-white/60 dark:bg-white/5 text-[#465A75] dark:text-[#CBE3F7] hover:bg-white/90 dark:hover:bg-white/10'
              )}
            >
              Todas
            </button>
            {layers.map((l) => (
              <button
                key={l.value}
                type="button"
                onClick={() => setActiveLayer(activeLayer === l.value ? null : l.value)}
                className={cn(
                  'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors',
                  activeLayer === l.value
                    ? 'bg-[#9270E8] text-white'
                    : 'bg-white/60 dark:bg-white/5 text-[#465A75] dark:text-[#CBE3F7] hover:bg-white/90 dark:hover:bg-white/10'
                )}
              >
                <span className="shrink-0 flex">{l.icon}</span>
                <span>{l.label}</span>
              </button>
            ))}
          </div>

          <div className="max-h-64 overflow-y-auto space-y-0.5">
            {matches.length === 0 ? (
              <p className="text-xs text-center text-[#5B6D85] dark:text-[#9FB4CF] py-4">
                Nenhuma ferramenta encontrada.
              </p>
            ) : (
              matches.map(({ item, layer }) => (
                <button
                  key={`${layer.value}-${item.value}`}
                  type="button"
                  onClick={() => {
                    onAction(item, layer);
                    setOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-[#EAE1FF]/70 dark:hover:bg-[#9270E8]/20 flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6F49D8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0">
                    {item.icon || layer.icon}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-xs font-bold text-[#10203A] dark:text-white truncate">
                      {item.label}
                    </span>
                    {item.description && (
                      <span className="block text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                        {item.description}
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] font-semibold text-[#7E92AA] dark:text-[#8DD4EB] shrink-0">
                    {layer.label}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const StaloSearch: React.FC<StaloSearchProps> = ({
  layers,
  query,
  onQueryChange,
  onAction,
  onSubmitClassic,
  placeholder = 'Pesquisar ferramentas, PDF, gráfica...',
  className,
}) => {
  const { appearanceState } = useHub();
  const eff = appearanceState.effective;

  if (eff === 'liquid-webgl') {
    return (
      <div className={cn('flex-1 max-w-xl', className)}>
        <GlassSearch
          label="Pesquisar ferramentas no STALO HUB"
          placeholder={placeholder}
          layers={layers}
          onQueryChange={onQueryChange}
          onAction={onAction}
          empty="Nenhuma ferramenta encontrada."
          tempo="quick"
          layersAfter={1600}
          className="w-full"
        />
      </div>
    );
  }

  if (eff === 'liquid') {
    return (
      <FrostedLiquidSearch
        layers={layers}
        query={query}
        onQueryChange={onQueryChange}
        onAction={onAction}
        onSubmitClassic={onSubmitClassic}
        placeholder={placeholder}
        className={className}
      />
    );
  }

  return (
    <form
      onSubmit={onSubmitClassic}
      className={cn(
        'flex-1 max-w-xl flex items-center h-11 rounded-2xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] focus-within:border-[#9270E8] dark:focus-within:border-[#A78BFA] overflow-hidden transition-colors shadow-[0_4px_14px_-8px_rgba(15,35,66,0.12)]',
        className
      )}
    >
      <input
        type="search"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Pesquisar ferramentas no STALO HUB"
        className="flex-1 h-full pl-4 pr-2 bg-transparent text-xs sm:text-sm text-[#10203A] dark:text-[#F4F8FC] placeholder:text-[#7E92AA] dark:placeholder:text-[#7E94B3] focus:outline-hidden min-w-0"
      />
      {query && (
        <button
          type="button"
          onClick={() => onQueryChange('')}
          className="p-1.5 mr-1 text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white cursor-pointer"
          aria-label="Limpar busca"
        >
          <svg viewBox="0 0 12 12" width="12" height="12" fill="none" aria-hidden>
            <path d="M2.5 2.5 9.5 9.5M9.5 2.5 2.5 9.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      )}
      <button
        type="submit"
        className="h-full px-4 bg-[#9270E8] hover:bg-[#7F5CE0] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
        title="Buscar no catálogo"
        aria-label="Buscar no catálogo"
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </button>
    </form>
  );
};
