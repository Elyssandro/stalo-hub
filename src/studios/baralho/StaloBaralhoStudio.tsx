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
      win.postMessage({ type: 'stalo-theme', theme: settings.theme }, '*');
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    sendThemeToIframe();
  }, [settings.theme]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by browser policy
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
      className="rounded-2xl border border-[#DCEEF7] dark:border-[#24395E] bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 overflow-hidden flex flex-col lg:h-[calc(100vh-11.5rem)] lg:min-h-[680px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 shrink-0">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
          <span className="w-2 h-2 rounded-full bg-[#9270E8]"></span>
          <span>Editor Vetorial de Baralhos & Jogos (56 páginas · 58 × 89 mm com sangria · PDF/SVG)</span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Recarregar</span>
          </button>
          <a
            href="/studios/stalo-baralho.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Nova aba</span>
          </a>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#9270E8] hover:bg-[#7F5CE0] text-white transition-colors cursor-pointer shadow-xs"
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Sair da tela cheia</span>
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
        className={`w-full border-0 bg-slate-950 ${
          isFullscreen ? 'flex-1 h-full' : 'flex-1 min-h-[680px]'
        }`}
      />
    </div>
  );
};

export default StaloBaralhoStudio;
