import React, { useState, useEffect } from 'react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut, Move } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ZoomablePreviewProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  className?: string;
  contentClassName?: string;
  minScale?: number;
  maxScale?: number;
  initialScale?: number;
  allowFullscreen?: boolean;
  toolbarExtra?: React.ReactNode;
}

/**
 * Pinch-to-zoom, pan, double-tap & fullscreen preview wrapper for artworks, PDFs,
 * images, templates, and studios. Strictly uses data-glass-skip="" so zero glass
 * or optical distortion effects ever touch user artworks or print proofs.
 */
export const ZoomablePreview: React.FC<ZoomablePreviewProps> = ({
  children,
  title,
  subtitle,
  className,
  contentClassName,
  minScale = 0.5,
  maxScale = 5,
  initialScale = 1,
  allowFullscreen = true,
  toolbarExtra,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const renderCanvas = (fullscreenMode: boolean) => (
    <TransformWrapper
      initialScale={initialScale}
      minScale={minScale}
      maxScale={maxScale}
      centerOnInit
      wheel={{ step: 0.14 }}
      pinch={{ step: 5 }}
      doubleClick={{ mode: 'toggle', step: 1.5 }}
      panning={{ velocityDisabled: false }}
    >
      {({ zoomIn, zoomOut, resetTransform }) => (
        <div
          data-glass-skip=""
          className={cn(
            'relative flex flex-col overflow-hidden preview-mat',
            fullscreenMode
              ? 'fixed inset-0 z-[160] bg-slate-950/95 pt-safe pb-safe'
              : 'rounded-2xl border border-slate-200/80 dark:border-[#24385D]',
            !fullscreenMode && className
          )}
        >
          {/* Floating / Top Toolbar */}
          <div className="z-20 flex items-center justify-between gap-2 px-3 py-2 bg-white/90 dark:bg-[#0f1a2f]/90 border-b border-slate-200/70 dark:border-[#24385D]/80 shrink-0">
            <div className="min-w-0 flex items-center gap-2">
              <Move className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
              <div className="min-w-0">
                {title && (
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {title}
                  </p>
                )}
                {subtitle && (
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {subtitle}
                  </p>
                )}
                {!title && !subtitle && (
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    Pinça com 2 dedos ou scroll para zoom
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {toolbarExtra}
              <button
                type="button"
                onClick={() => zoomOut(0.35)}
                title="Diminuir zoom"
                aria-label="Diminuir zoom"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center border border-slate-200 dark:border-[#2A426E] bg-white dark:bg-[#192948] text-slate-700 dark:text-slate-200 hover:border-[var(--ac,#9270E8)] transition-colors"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => resetTransform()}
                title="Ajustar à tela"
                aria-label="Ajustar zoom"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center border border-slate-200 dark:border-[#2A426E] bg-white dark:bg-[#192948] text-slate-700 dark:text-slate-200 hover:border-[var(--ac,#9270E8)] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => zoomIn(0.35)}
                title="Aumentar zoom"
                aria-label="Aumentar zoom"
                className="w-9 h-9 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center border border-slate-200 dark:border-[#2A426E] bg-white dark:bg-[#192948] text-slate-700 dark:text-slate-200 hover:border-[var(--ac,#9270E8)] transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {allowFullscreen && (
                <button
                  type="button"
                  onClick={() => setIsFullscreen((v) => !v)}
                  title={fullscreenMode ? 'Sair da tela cheia' : 'Pré-visualizar em tela cheia'}
                  aria-label={fullscreenMode ? 'Sair da tela cheia' : 'Tela cheia'}
                  className="w-9 h-9 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center border border-slate-200 dark:border-[#2A426E] bg-[var(--ac-soft)] text-[var(--ac,#9270E8)] hover:bg-[var(--ac,#9270E8)] hover:text-white transition-colors"
                >
                  {fullscreenMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>

          {/* Interactive Pinch / Pan Viewport */}
          <div
            className={cn(
              'relative flex-1 w-full overflow-hidden touch-none select-none flex items-center justify-center',
              fullscreenMode ? 'h-full' : 'min-h-[260px] sm:min-h-[340px]'
            )}
          >
            <TransformComponent
              wrapperStyle={{ width: '100%', height: '100%' }}
              contentStyle={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <div className={cn('p-4 flex items-center justify-center', contentClassName)}>
                {children}
              </div>
            </TransformComponent>
          </div>
        </div>
      )}
    </TransformWrapper>
  );

  return (
    <>
      {renderCanvas(false)}
      {isFullscreen && renderCanvas(true)}
    </>
  );
};
