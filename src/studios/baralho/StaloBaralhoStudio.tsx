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
      className="rounded-2xl border border-[#DCEEF7] dark:border-[#24395E] bg-white dark:bg-[#121E36] overflow-hidden flex flex-col"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#F3F9FC] dark:bg-[#192948] border-b border-[#DCEEF7] dark:border-[#24395E]">
        <div className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
          Editor vetorial de baralhos (56 páginas · 58 × 89 mm com sangria · PDF/SVG)
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReload}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-[#E2EDF8] hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Recarregar</span>
          </button>
          <a
            href="/studios/stalo-baralho.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-[#E2EDF8] hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Nova aba</span>
          </a>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#9270E8] hover:bg-[#7F5CE0] text-white transition-colors cursor-pointer"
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
        className={`w-full border-0 bg-[#0c172c] ${
          isFullscreen ? 'flex-1 h-full' : 'h-[calc(100vh-14.5rem)] min-h-[680px]'
        }`}
      />
    </div>
  );
};

export default StaloBaralhoStudio;
