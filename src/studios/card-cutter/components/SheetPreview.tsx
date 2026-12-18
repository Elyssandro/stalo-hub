import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize,
  Maximize2,
  Minimize2,
  RotateCw,
  Image as ImageIcon,
  FileDown,
  RefreshCw,
  Printer,
  Sliders,
  Eye,
  EyeOff,
  Scissors,
} from 'lucide-react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { CardItem, CardPlacement, ImpositionResult, SheetPage, SheetSettings } from '../types/card';
import { downloadBlob, renderSheetToCanvas } from '../utils/pdfGenerator';

interface SheetPreviewProps {
  pages: SheetPage[];
  cards: CardItem[];
  settings: SheetSettings;
  imposition?: ImpositionResult;
  onGeneratePdf: () => void;
  onResetAutoLayout: () => void;
  onSwapPlacements: (pageIndex: number, indexA: number, indexB: number) => void;
  onRotateCard: (cardId: string) => void;
  isGeneratingPdf: boolean;
  onUpdateSettings?: (partial: Partial<SheetSettings>) => void;
}

export const SheetPreview: React.FC<SheetPreviewProps> = ({
  pages,
  cards,
  settings,
  imposition,
  onGeneratePdf,
  onResetAutoLayout,
  onSwapPlacements,
  onRotateCard,
  isGeneratingPdf,
  onUpdateSettings,
}) => {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [bleedVisibility, setBleedVisibility] = useState<number>(100); // 0 to 100%
  const [debouncedBleed, setDebouncedBleed] = useState<number>(100);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [draggedPlacementIndex, setDraggedPlacementIndex] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isFullscreen]);

  // Debounce canvas redraw when moving slider
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedBleed(bleedVisibility);
    }, 100);
    return () => clearTimeout(timer);
  }, [bleedVisibility]);

  // Cards lookup map
  const cardsMap = useRef(new Map<string, CardItem>());
  useEffect(() => {
    const map = new Map<string, CardItem>();
    for (const c of cards) {
      map.set(c.id, c);
    }
    cardsMap.current = map;
  }, [cards]);

  const currentPage = pages[currentPageIndex] || null;

  // Render current sheet to canvas when page or settings change
  useEffect(() => {
    let active = true;
    if (!currentPage) return;

    renderSheetToCanvas(currentPage, cardsMap.current, settings, 2, debouncedBleed / 100).then((rendered) => {
      if (!active) return;
      const targetCanvas = canvasRef.current;
      if (!targetCanvas) return;
      targetCanvas.width = rendered.width;
      targetCanvas.height = rendered.height;
      const ctx = targetCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, rendered.width, rendered.height);
        ctx.drawImage(rendered, 0, 0);
      }
    });

    return () => {
      active = false;
    };
  }, [currentPage, settings, cards, debouncedBleed]);

  const handleNextPage = () => {
    if (currentPageIndex < pages.length - 1) {
      setCurrentPageIndex(currentPageIndex + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPageIndex > 0) {
      setCurrentPageIndex(currentPageIndex - 1);
    }
  };

  const handleExportPng = async () => {
    if (!currentPage) return;
    setIsExportingImage(true);
    try {
      const fullCanvas = await renderSheetToCanvas(
        currentPage,
        cardsMap.current,
        settings,
        3,
        bleedVisibility / 100
      );
      fullCanvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, `cardcutter_folha_${currentPage.pageNumber}.png`);
        }
        setIsExportingImage(false);
      }, 'image/png');
    } catch (err) {
      console.error(err);
      setIsExportingImage(false);
    }
  };

  const handleExportJpg = async () => {
    if (!currentPage) return;
    setIsExportingImage(true);
    try {
      const fullCanvas = await renderSheetToCanvas(
        currentPage,
        cardsMap.current,
        settings,
        3,
        bleedVisibility / 100
      );
      fullCanvas.toBlob((blob) => {
        if (blob) {
          downloadBlob(blob, `cardcutter_folha_${currentPage.pageNumber}.jpg`);
        }
        setIsExportingImage(false);
      }, 'image/jpeg', 0.95);
    } catch (err) {
      console.error(err);
      setIsExportingImage(false);
    }
  };

  // Drag and drop placement reordering
  const handlePlacementDragStart = (e: React.DragEvent, index: number) => {
    setDraggedPlacementIndex(index);
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handlePlacementDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedPlacementIndex !== null && draggedPlacementIndex !== targetIndex) {
      onSwapPlacements(currentPageIndex, draggedPlacementIndex, targetIndex);
    }
    setDraggedPlacementIndex(null);
  };

  if (pages.length === 0 || !currentPage) {
    return (
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-12 text-center text-neutral-400">
        <Printer className="w-12 h-12 mx-auto mb-3 text-neutral-600" />
        <h3 className="text-base font-bold text-neutral-200 mb-1">Nenhuma folha montada ainda</h3>
        <p className="text-xs text-neutral-400 max-w-sm mx-auto mb-4">
          Adicione suas cartas e clique em "MONTAR FOLHAS" nas configurações para gerar a paginação gráfica.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
      {/* Top Sheet Controls Bar */}
      <div className="px-4 py-3 bg-neutral-950/80 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        {/* Page Switcher */}
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrevPage}
            disabled={currentPageIndex === 0}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Folha anterior"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="font-semibold text-neutral-100 flex items-center gap-1.5">
            <span>
              Folha <strong className="text-amber-400 font-mono">{currentPage.pageNumber}</strong> de{' '}
              <span className="font-mono">{pages.length}</span>
            </span>
            {currentPage.isBackPage && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono border border-blue-500/30">
                VERSO DUPLEX
              </span>
            )}
          </span>

          <button
            onClick={handleNextPage}
            disabled={currentPageIndex === pages.length - 1}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            title="Próxima folha"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Quick Page Select */}
          {pages.length > 1 && (
            <select
              value={currentPageIndex}
              onChange={(e) => setCurrentPageIndex(Number(e.target.value))}
              className="bg-neutral-800 text-neutral-300 px-2 py-1 rounded border border-neutral-700 focus:outline-none"
            >
              {pages.map((p, i) => (
                <option key={i} value={i} className="bg-neutral-900 text-white">
                  Página {p.pageNumber} {p.isBackPage ? '(Verso)' : '(Frente)'}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Zoom & Reset Layout Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setZoomLevel((z) => Math.max(0.4, z - 0.15))}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
            title="Reduzir zoom"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono text-neutral-400 w-12 text-center">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.15))}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
            title="Aumentar zoom"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => setZoomLevel(1)}
            className="p-2 sm:p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
            title="Ajustar à tela"
          >
            <Maximize className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsFullscreen((v) => !v)}
            className="p-2 sm:p-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/30 text-amber-300 transition-colors"
            title={isFullscreen ? 'Sair da tela cheia' : 'Pré-visualizar folha em tela cheia'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onResetAutoLayout}
            className="flex items-center gap-1 px-2.5 py-2 sm:py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors"
            title="Reorganizar automaticamente na melhor disposição"
          >
            <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Reorganizar Auto</span>
          </button>
        </div>

        {/* Export Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportPng}
            disabled={isExportingImage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors"
            title="Exportar esta folha como imagem PNG em alta resolução"
          >
            <ImageIcon className="w-3.5 h-3.5 text-emerald-400" />
            <span>PNG</span>
          </button>

          <button
            onClick={handleExportJpg}
            disabled={isExportingImage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white transition-colors"
            title="Exportar esta folha como imagem JPG em alta resolução"
          >
            <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
            <span>JPG</span>
          </button>

          {/* Quick DPI Selector */}
          <div className="flex items-center gap-1.5 bg-neutral-800/90 rounded-lg px-2 py-1.5 border border-neutral-700/80 text-xs">
            <span className="text-neutral-400 text-[11px] hidden sm:inline font-medium">DPI:</span>
            <select
              value={settings.exportDpi || 300}
              onChange={(e) => onUpdateSettings?.({ exportDpi: Number(e.target.value) as any })}
              className="bg-transparent text-amber-300 font-bold font-mono text-xs focus:outline-none cursor-pointer"
              title="Escolha a resolução do PDF para otimizar tamanho do arquivo"
            >
              <option value={72} className="bg-neutral-900 text-white">72 DPI (Leve)</option>
              <option value={150} className="bg-neutral-900 text-white">150 DPI (Médio)</option>
              <option value={300} className="bg-neutral-900 text-white">300 DPI (Gráfica)</option>
              <option value={600} className="bg-neutral-900 text-white">600 DPI (Ultra)</option>
            </select>
          </div>

          <button
            onClick={onGeneratePdf}
            disabled={isGeneratingPdf}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold shadow-sm transition-colors"
          >
            <FileDown className="w-4 h-4" />
            <span>{isGeneratingPdf ? 'Gerando...' : 'Baixar PDF'}</span>
          </button>
        </div>
      </div>

      {/* Bleed Inspection & Quality Check Toolbar with Slider */}
      <div className="px-4 py-2.5 bg-neutral-950/95 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Label & Icon */}
          <div className="flex items-center gap-2 font-medium text-neutral-200">
            <Scissors className="w-4 h-4 text-amber-400" />
            <span className="font-semibold">Visualizar Zonas de Sangria (Bleed):</span>
          </div>

          {/* Slider Control to toggle/fade bleed visibility */}
          <div className="flex items-center gap-2.5 bg-neutral-900 border border-neutral-800 px-3 py-1.5 rounded-lg shadow-inner">
            <button
              type="button"
              onClick={() => setBleedVisibility((v) => (v > 0 ? 0 : 100))}
              className="text-neutral-400 hover:text-amber-400 transition-colors flex items-center gap-1"
              title={bleedVisibility > 0 ? 'Ocultar zonas de sangria' : 'Mostrar zonas de sangria (100%)'}
            >
              {bleedVisibility > 0 ? (
                <Eye className="w-4 h-4 text-amber-400" />
              ) : (
                <EyeOff className="w-4 h-4 text-neutral-500" />
              )}
            </button>

            <input
              type="range"
              min="0"
              max="100"
              value={bleedVisibility}
              onChange={(e) => setBleedVisibility(Number(e.target.value))}
              className="w-24 sm:w-36 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer accent-amber-400"
              title="Controle deslizante para alternar entre mostrar e ocultar as zonas de sangria"
            />

            <span className="font-mono text-xs w-14 text-right tabular-nums font-semibold text-neutral-200">
              {bleedVisibility === 0 ? (
                <span className="text-neutral-500 font-normal">Oculto</span>
              ) : (
                `${bleedVisibility}%`
              )}
            </span>
          </div>

          {/* Current Bleed Badge & Quick Setter */}
          <div className="flex items-center gap-1.5">
            <span className="text-neutral-400">Sangria:</span>
            <span
              className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                settings.bleedMm > 0
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'bg-neutral-800 text-neutral-400'
              }`}
            >
              {settings.bleedMm} mm
            </span>

            {/* Quick bleed adjustment buttons */}
            {onUpdateSettings && (
              <div className="flex items-center gap-1 ml-1">
                {[0, 1.5, 2, 3].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onUpdateSettings({ bleedMm: val })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono transition-colors ${
                      settings.bleedMm === val
                        ? 'bg-amber-400 text-neutral-950 font-bold'
                        : 'bg-neutral-800 text-neutral-400 hover:text-white'
                    }`}
                    title={`Ajustar sangria para ${val} mm`}
                  >
                    {val === 0 ? '0' : `${val}mm`}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Visual Legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-neutral-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm border-2 border-cyan-400 bg-cyan-400/20 inline-block"></span>
            <span>Linha de Corte (Trim)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm border border-dashed border-rose-500 bg-rose-500/30 inline-block"></span>
            <span>Zona de Sangria (+{settings.bleedMm}mm)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-neutral-200 inline-block"></span>
            <span>Marcas de Corte</span>
          </span>
        </div>
      </div>

      {/* Realistic Interactive Sheet Viewport with Pinch-to-Zoom & Fullscreen */}
      <div
        data-glass-skip=""
        className={
          isFullscreen
            ? 'fixed inset-0 z-[160] bg-neutral-950/98 pt-safe pb-safe flex flex-col select-none'
            : 'bg-neutral-950 relative select-none min-h-[360px] sm:min-h-[540px] flex flex-col'
        }
      >
        {isFullscreen && (
          <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-neutral-800 bg-neutral-900/95 shrink-0">
            <div className="text-xs text-neutral-200 font-semibold truncate">
              Folha {currentPage.pageNumber}/{pages.length} · {currentPage.sheetWidthMm}×{currentPage.sheetHeightMm}mm · Pinça para zoom
            </div>
            <button
              type="button"
              onClick={() => setIsFullscreen(false)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 text-neutral-950 text-xs font-bold"
            >
              <Minimize2 className="w-4 h-4" />
              <span>Fechar tela cheia</span>
            </button>
          </div>
        )}

        <TransformWrapper
          initialScale={1}
          minScale={0.4}
          maxScale={4}
          centerOnInit
          pinch={{ step: 5 }}
          wheel={{ disabled: true }}
          doubleClick={{ mode: 'toggle', step: 1.5 }}
          panning={{ velocityDisabled: false, excluded: ['button'] }}
        >
          <TransformComponent
            wrapperStyle={{ width: '100%', flex: 1, minHeight: isFullscreen ? '0px' : '360px' }}
            contentStyle={{
              width: '100%',
              minHeight: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px',
            }}
          >
            <div
              style={{
                transform: `scale(${zoomLevel})`,
                transformOrigin: 'center center',
                transition: 'transform 0.15s ease-out',
              }}
              className="relative shadow-[0_20px_60px_rgba(0,0,0,0.8)] border border-neutral-700 rounded-sm bg-white max-w-full"
            >
              {/* Real High-Resolution Render Canvas */}
              <canvas
                ref={canvasRef}
                className="block max-w-full max-h-[68vh] object-contain"
                style={{
                  width: `min(100%, ${currentPage.sheetWidthMm * 2.2}px)`,
                  height: 'auto',
                  aspectRatio: `${currentPage.sheetWidthMm} / ${currentPage.sheetHeightMm}`,
                }}
              />

          {/* Interactive Drag/Swap & Visual Bleed Guide Overlay */}
          <div className="absolute inset-0 pointer-events-auto">
            {/* Visual Bleed Zones & Trim Lines (Controlled by bleedVisibility slider) */}
            {bleedVisibility > 0 &&
              currentPage.placements.map((placement) => {
                const sheetW = currentPage.sheetWidthMm;
                const sheetH = currentPage.sheetHeightMm;
                const opacity = bleedVisibility / 100;
                const isBack = currentPage.isBackPage;

                if (isBack) {
                  // On Back Page: placement is already expanded (e.g. 58x89mm)
                  const backLeft = (placement.xMm / sheetW) * 100;
                  const backTop = (placement.yMm / sheetH) * 100;
                  const backWidth = (placement.widthMm / sheetW) * 100;
                  const backHeight = (placement.heightMm / sheetH) * 100;

                  // Center trim box where cutter will slice from front (respects rotated / hybrid slots)
                  const backMargin = settings.backMarginMm ?? 2;
                  const trimX = placement.xMm + backMargin;
                  const trimY = placement.yMm + backMargin;
                  const trimW = Number(Math.max(1, placement.widthMm - 2 * backMargin).toFixed(2));
                  const trimH = Number(Math.max(1, placement.heightMm - 2 * backMargin).toFixed(2));

                  const trimLeft = (trimX / sheetW) * 100;
                  const trimTop = (trimY / sheetH) * 100;
                  const trimWidth = (trimW / sheetW) * 100;
                  const trimHeight = (trimH / sheetH) * 100;

                  return (
                    <div key={`guide_${placement.id}`} className="pointer-events-none">
                      {/* Expanded Back Outer Area */}
                      <div
                        style={{
                          left: `${backLeft}%`,
                          top: `${backTop}%`,
                          width: `${backWidth}%`,
                          height: `${backHeight}%`,
                          opacity,
                        }}
                        className="absolute border border-dashed border-rose-500/80 bg-rose-500/15 rounded-[1px] shadow-sm pointer-events-none"
                      >
                        <span className="absolute -top-3.5 right-0 text-[8px] font-mono font-bold bg-rose-950/90 border border-rose-500/50 text-rose-300 px-1 rounded shadow pointer-events-none whitespace-nowrap">
                          Verso: {placement.widthMm}×{placement.heightMm}mm (+{backMargin * 2}mm)
                        </span>
                      </div>

                      {/* Corresponding Front Cut Line (where knife cuts) */}
                      <div
                        style={{
                          left: `${trimLeft}%`,
                          top: `${trimTop}%`,
                          width: `${trimWidth}%`,
                          height: `${trimHeight}%`,
                          opacity,
                        }}
                        className="absolute border-2 border-dashed border-cyan-400 pointer-events-none shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
                      >
                        <span className="absolute -top-3.5 left-0 text-[8px] font-mono font-bold bg-cyan-950/90 border border-cyan-400/50 text-cyan-200 px-1 rounded shadow pointer-events-none whitespace-nowrap">
                          Linha de Corte ({trimW}×{trimH}mm)
                        </span>
                      </div>
                    </div>
                  );
                }

                // Front Page:
                const bleedMm = settings.bleedMm;
                const trimLeft = (placement.xMm / sheetW) * 100;
                const trimTop = (placement.yMm / sheetH) * 100;
                const trimWidth = (placement.widthMm / sheetW) * 100;
                const trimHeight = (placement.heightMm / sheetH) * 100;

                const bleedLeft = ((placement.xMm - bleedMm) / sheetW) * 100;
                const bleedTop = ((placement.yMm - bleedMm) / sheetH) * 100;
                const bleedWidth = ((placement.widthMm + 2 * bleedMm) / sheetW) * 100;
                const bleedHeight = ((placement.heightMm + 2 * bleedMm) / sheetH) * 100;

                return (
                  <div key={`guide_${placement.id}`} className="pointer-events-none">
                    {/* Outer Bleed Area (Magenta/Rose wash extending past cut line) */}
                    {bleedMm > 0 && (
                      <div
                        style={{
                          left: `${bleedLeft}%`,
                          top: `${bleedTop}%`,
                          width: `${bleedWidth}%`,
                          height: `${bleedHeight}%`,
                          opacity,
                        }}
                        className="absolute border border-dashed border-rose-500/80 bg-rose-500/20 rounded-[1px] shadow-sm pointer-events-none"
                      >
                        <span className="absolute -top-3.5 right-0 text-[8px] font-mono font-bold bg-rose-950/90 border border-rose-500/50 text-rose-300 px-1 rounded shadow pointer-events-none whitespace-nowrap">
                          +{bleedMm}mm sangria
                        </span>
                      </div>
                    )}

                    {/* Inner Trim Boundary Line (Cyan dashed line where the cut occurs) */}
                    <div
                      style={{
                        left: `${trimLeft}%`,
                        top: `${trimTop}%`,
                        width: `${trimWidth}%`,
                        height: `${trimHeight}%`,
                        opacity,
                      }}
                      className="absolute border-2 border-dashed border-cyan-400 pointer-events-none shadow-[0_0_0_1px_rgba(0,0,0,0.4)]"
                    >
                      <span className="absolute -top-3.5 left-0 text-[8px] font-mono font-bold bg-cyan-950/90 border border-cyan-400/50 text-cyan-200 px-1 rounded shadow pointer-events-none whitespace-nowrap">
                        Corte ({placement.widthMm}×{placement.heightMm}mm)
                      </span>
                    </div>
                  </div>
                );
              })}

            {/* Drag and Drop Placements */}
            {currentPage.placements.map((placement, idx) => {
              const card = cardsMap.current.get(placement.cardId);
              const sheetW = currentPage.sheetWidthMm;
              const sheetH = currentPage.sheetHeightMm;

              const leftPercent = (placement.xMm / sheetW) * 100;
              const topPercent = (placement.yMm / sheetH) * 100;
              const widthPercent = (placement.widthMm / sheetW) * 100;
              const heightPercent = (placement.heightMm / sheetH) * 100;

              return (
                <div
                  key={placement.id}
                  draggable
                  onDragStart={(e) => handlePlacementDragStart(e, idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handlePlacementDrop(e, idx)}
                  style={{
                    left: `${leftPercent}%`,
                    top: `${topPercent}%`,
                    width: `${widthPercent}%`,
                    height: `${heightPercent}%`,
                  }}
                  className="group absolute cursor-grab active:cursor-grabbing hover:ring-2 hover:ring-amber-400 hover:bg-amber-500/10 transition-all flex items-start justify-end p-1"
                  title={`${card?.name || 'Carta'} (Arraste para trocar posição)`}
                >
                  {/* Rotate card directly on sheet button */}
                  {card && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRotateCard(card.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 bg-black/80 hover:bg-black text-amber-400 rounded shadow transition-opacity"
                      title="Girar 90°"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
          </TransformComponent>
        </TransformWrapper>
      </div>

      {/* Sheet Dimensions & Print Info Footer */}
      <div className="px-4 py-2.5 bg-neutral-950/90 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
        <div className="flex items-center gap-3">
          <span>
            Folha: <strong className="text-neutral-200">{settings.paperSize}</strong> (
            <span className="font-mono text-neutral-300">
              {currentPage.sheetWidthMm} × {currentPage.sheetHeightMm} mm
            </span>
            )
          </span>
          <span>·</span>
          <span>
            Grade: <strong className="text-neutral-200">{currentPage.columns}</strong> colunas ×{' '}
            <strong className="text-neutral-200">{currentPage.rows}</strong> linhas (
            <strong className="text-amber-400 font-mono">{currentPage.totalCardsOnSheet}</strong>{' '}
            cartas nesta folha)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {imposition?.layoutStrategyUsed === 'hybrid-guillotine' && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 font-mono text-[10px]">
              Layout Híbrido {imposition.yieldGainPercent ? `(+${imposition.yieldGainPercent}% aproveitamento)` : ''}
            </span>
          )}
          {settings.duplexMode && imposition?.duplexAlignmentStatus && (
            <span className="px-2 py-0.5 rounded bg-blue-500/15 border border-blue-500/30 text-blue-300 font-mono text-[10px]">
              Duplex: {imposition.duplexAlignmentStatus.flipAxis === 'horizontal' ? 'Espelho ↔' : 'Espelho ↕'} · Verso {imposition.duplexAlignmentStatus.backRotationDeg}°
            </span>
          )}
          <span className="text-neutral-500">
            {settings.bleedMm > 0
              ? `Sangria ativa: a arte avança ${settings.bleedMm}mm além da linha de corte.`
              : 'Dica: configure sangria para estender a arte além das marcas de corte.'}
          </span>
        </div>
      </div>
    </div>
  );
};
