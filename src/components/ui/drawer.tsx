import React from 'react';
import { Drawer as DrawerPrimitive } from 'vaul';
import { SlidersHorizontal, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export function Drawer({
  shouldScaleBackground = false,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root>) {
  return (
    <DrawerPrimitive.Root
      shouldScaleBackground={shouldScaleBackground}
      {...props}
    />
  );
}

export const DrawerTrigger = DrawerPrimitive.Trigger;
export const DrawerPortal = DrawerPrimitive.Portal;
export const DrawerClose = DrawerPrimitive.Close;

export function DrawerOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Overlay>) {
  return (
    <DrawerPrimitive.Overlay
      className={cn(
        'fixed inset-0 z-[110] bg-slate-950/55 backdrop-blur-sm transition-opacity',
        className
      )}
      {...props}
    />
  );
}

export function DrawerContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPortal>
      <DrawerOverlay />
      <DrawerPrimitive.Content
        className={cn(
          'fixed inset-x-0 bottom-0 z-[120] mt-16 flex max-h-[88dvh] flex-col rounded-t-[28px] border border-white/60 dark:border-[#24385D] bg-white/95 dark:bg-[#101C33]/96 midnight:bg-[#080c17]/98 backdrop-blur-xl shadow-2xl outline-none pb-safe',
          className
        )}
        {...props}
      >
        <div className="mx-auto mt-3 mb-1 h-1.5 w-12 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600/80" />
        {children}
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
}

export function DrawerHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-b border-slate-200/70 dark:border-[#24385D]/80 px-5 py-3 text-left shrink-0',
        className
      )}
      {...props}
    />
  );
}

export function DrawerFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'mt-auto flex flex-col gap-2 border-t border-slate-200/70 dark:border-[#24385D]/80 px-5 py-3.5 shrink-0',
        className
      )}
      {...props}
    />
  );
}

export function DrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      className={cn(
        'text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-100',
        className
      )}
      {...props}
    />
  );
}

export function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      className={cn('text-xs text-slate-500 dark:text-slate-400', className)}
      {...props}
    />
  );
}

interface MobileSettingsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  triggerLabel?: string;
  triggerBadge?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  showTrigger?: boolean;
  triggerClassName?: string;
}

/**
 * Mobile-first Bottom Sheet for dense graphic/studio settings.
 * Gives comfortable >= 44px trigger and smooth swipe-to-dismiss ergonomics.
 */
export const MobileSettingsSheet: React.FC<MobileSettingsSheetProps> = ({
  open,
  onOpenChange,
  title,
  description,
  triggerLabel = 'Configurações',
  triggerBadge,
  children,
  footer,
  showTrigger = true,
  triggerClassName,
}) => {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      {showTrigger && (
        <DrawerTrigger asChild>
          <button
            type="button"
            className={cn(
              'inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-2xl text-xs font-bold border border-slate-200 dark:border-[#2A426E] bg-white/90 dark:bg-[#192948]/90 text-slate-800 dark:text-slate-100 shadow-sm active:scale-[0.98] transition-all',
              triggerClassName
            )}
          >
            <SlidersHorizontal className="w-4 h-4 text-[var(--ac,#9270E8)]" />
            <span>{triggerLabel}</span>
            {triggerBadge && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-[var(--ac-soft)] text-[var(--ac,#9270E8)]">
                {triggerBadge}
              </span>
            )}
          </button>
        </DrawerTrigger>
      )}
      <DrawerContent>
        <DrawerHeader>
          <div className="min-w-0">
            <DrawerTitle>{title}</DrawerTitle>
            {description && <DrawerDescription className="mt-0.5">{description}</DrawerDescription>}
          </div>
          <DrawerClose asChild>
            <button
              type="button"
              aria-label="Fechar configurações"
              className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-[#1C2D4D] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </DrawerClose>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {children}
        </div>
        {footer && <DrawerFooter>{footer}</DrawerFooter>}
      </DrawerContent>
    </Drawer>
  );
};
