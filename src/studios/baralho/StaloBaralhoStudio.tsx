import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, RotateCw } from 'lucide-react';
import { useHub } from '../../context/HubContext';

export const StaloBaralhoStudio: React.FC = () => {
  const { settings } = useHub();
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const sendThemeToIframe = () => {
    const win = iframeRef.current?.contentWindow;
    if (win) {
      win.postMessage(
        { type: 'stalo-theme', theme: settings.theme === 'light' ? 'light' : 'dark' },
        '*'
      );
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) setIsFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    sendThemeToIframe();
  }, [settings.theme]);

  const toggleFullscreen = async () => {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Fallback CSS exit
        }
      }
      setIsFullscreen(false);
      return;
    }

    setIsFullscreen(true);
    try {
      if (containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
      }
    } catch {
      // iOS Safari fallback uses fixed inset-0 overlay automatically
    }
  };

  const handleReload = () => {
    if (iframeRef.current) {
      iframeRef.current.src = '/studios/stalo-baralho.html';
    }
  };

  return (
    <div
      ref={containerRef}
      data-glass-skip=""
      className={
        isFullscreen
          ? 'fixed inset-0 z-[160] bg-slate-950 text-slate-100 flex flex-col pt-safe pb-safe'
          : 'rounded-2xl border border-[#DCEEF7] dark:border-[#24395E] bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 overflow-hidden flex flex-col h-[76dvh] min-h-[520px] lg:h-[calc(100dvh-11.5rem)] lg:min-h-[680px]'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[var(--ac,#9270E8)] shrink-0" />
          <span className="truncate">
            Editor Vetorial de Baralhos (56 págs · 58 × 89 mm · PDF/SVG)
          </span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] sm:min-h-[34px] rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Recarregar</span>
          </button>
          <a
            href="/studios/stalo-baralho.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] sm:min-h-[34px] rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Nova aba</span>
          </a>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[40px] sm:min-h-[34px] rounded-xl text-xs font-semibold bg-[var(--ac,#9270E8)] hover:opacity-95 text-white transition-colors cursor-pointer shadow-xs"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Sair</span>
              </>
            ) : (
              <>
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Tela cheia</span>
              </>
            )}
          </button>
        </div>
      </div>

      <iframe
        ref={iframeRef}
        src="/studios/stalo-baralho.html"
        onLoad={sendThemeToIframe}
        title="Stalo Baralho - Editor Vetorial"
        className="w-full flex-1 border-0 bg-slate-950"
      />
    </div>
  );
};

export default StaloBaralhoStudio;
