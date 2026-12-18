import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Copy,
  Eye,
  FileDown,
  FileText,
  Grid2x2,
  Loader2,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { renderSheetToCanvas } from '../engine/agendaEngine';
import { AgendaConfig, PageKind, SheetLayout, SheetSide } from '../engine/types';

interface PreviewPanelProps {
  config: AgendaConfig;
  pages: PageKind[];
  sheetLayout: SheetLayout | null;
  sheetSides: SheetSide[];
  singleLayout: SheetLayout | null;
  singleSides: SheetSide[];
  previewMode: 'sheet' | 'single';
  onChangePreviewMode: (mode: 'sheet' | 'single') => void;
  currentIndex: number;
  onChangeIndex: (index: number) => void;
  errorMessage: string | null;
  isGeneratingPdf: boolean;
  onExportPrintPdf: () => void;
  onExportIndividualPdf: () => void;
  onToggleDuplicate: () => void;
}

const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
  config,
  pages,
  sheetLayout,
  sheetSides,
  singleLayout,
  singleSides,
  previewMode,
  onChangePreviewMode,
  currentIndex,
  onChangeIndex,
  errorMessage,
  isGeneratingPdf,
  onExportPrintPdf,
  onExportIndividualPdf,
  onToggleDuplicate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [showGuides, setShowGuides] = useState(true);
  const [pageInput, setPageInput] = useState('1');
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);

  const activeLayout = previewMode === 'sheet' ? sheetLayout : singleLayout;
  const activeSides = previewMode === 'sheet' ? sheetSides : singleSides;
  const totalSides = activeSides.length;
  const safeIndex = Math.max(0, Math.min(currentIndex, Math.max(0, totalSides - 1)));
  const activeSide = activeSides[safeIndex] ?? null;

  useEffect(() => {
    setPageInput(String(safeIndex + 1));
  }, [safeIndex]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !activeLayout || !activeSide || errorMessage) return;
    renderSheetToCanvas(
      canvas,
      config,
      activeLayout,
      activeSide,
      previewMode === 'sheet' && showGuides
    );
  }, [config, activeLayout, activeSide, previewMode, showGuides, errorMessage]);

  const handleZoomIn = () => {
    setZoomMode((prev) => {
      const current = prev === 'fit' ? 1 : prev;
      const next = ZOOM_STEPS.find((z) => z > current + 0.01);
      return next ?? ZOOM_STEPS[ZOOM_STEPS.length - 1];
    });
  };

  const handleZoomOut = () => {
    setZoomMode((prev) => {
      const current = prev === 'fit' ? 1 : prev;
      const lower = [...ZOOM_STEPS].reverse().find((z) => z < current - 0.01);
      return lower ?? ZOOM_STEPS[0];
    });
  };

  const handlePageJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(pageInput, 10);
    if (!Number.isNaN(parsed) && totalSides > 0) {
      const clamped = Math.max(1, Math.min(parsed, totalSides));
      onChangeIndex(clamped - 1);
      setPageInput(String(clamped));
    } else {
      setPageInput(String(safeIndex + 1));
    }
  };

  const physicalSheetsCount =
    sheetSides.length > 0
      ? config.imposition === 'simple'
        ? sheetSides.length
        : Math.ceil(sheetSides.length / 2)
      : 0;

  const currentSideLabel =
    previewMode === 'sheet'
      ? config.imposition === 'simple'
        ? `Lado ${safeIndex + 1}`
        : `Folha ${Math.floor(safeIndex / 2) + 1} · ${safeIndex % 2 === 0 ? 'Frente' : 'Verso'}`
      : `Página ${safeIndex + 1}`;

  const orientationLabel =
    activeLayout && activeLayout.W > activeLayout.H
      ? 'Horizontal'
      : activeLayout && activeLayout.W < activeLayout.H
        ? 'Vertical'
        : 'Quadrada';

  return (
    <section
      aria-label="Pré-visualização em tempo real"
      className="flex flex-col h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800/90"
    >
      {/* Preview toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800/90">
        {/* Segmented mode switch */}
        <div className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200/70 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onChangePreviewMode('sheet')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              previewMode === 'sheet'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5 shrink-0" />
            <span>Folha de impressão</span>
          </button>
          <button
            type="button"
            onClick={() => onChangePreviewMode('single')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              previewMode === 'single'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span>Individual</span>
          </button>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1">
          {previewMode === 'sheet' && sheetLayout && sheetLayout.n > 1 && (
            <>
              <button
                type="button"
                onClick={onToggleDuplicate}
                title={`Repetir a mesma página ${sheetLayout.n}× por lado nesta folha`}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  config.duplicateOnSheet
                    ? 'text-white bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>Duplicar {sheetLayout.n}×</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuides((v) => !v)}
                title="Mostrar/ocultar guias tracejadas de corte na pré-visualização"
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 mr-1 ${
                  showGuides
                    ? 'text-violet-700 bg-violet-50 dark:text-violet-300 dark:bg-violet-500/15'
                    : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Guias</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Reduzir zoom"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[46px] text-center font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
            {zoomMode === 'fit' ? 'Ajustar' : `${Math.round(zoomMode * 100)}%`}
          </span>
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Ampliar zoom"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreenPreview((v) => !v)}
            aria-label={isFullscreenPreview ? 'Sair da tela cheia' : 'Pré-visualizar em tela cheia'}
            title={isFullscreenPreview ? 'Sair da tela cheia' : 'Tela cheia'}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
              isFullscreenPreview
                ? 'bg-violet-600 text-white'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Compact tabular metrics bar */}
      <div className="grid grid-cols-4 divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40">
        <div className="px-3 py-2.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Miolo
          </div>
          <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
            {errorMessage ? '–' : pages.length}
          </div>
        </div>
        <div className="px-3 py-2.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Lados PDF
          </div>
          <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
            {errorMessage ? '–' : sheetSides.length}
          </div>
        </div>
        <div className="px-3 py-2.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            {config.duplicateOnSheet && sheetLayout && sheetLayout.n > 1
              ? 'Cópias / lado'
              : 'Por lado'}
          </div>
          <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
            {errorMessage || !sheetLayout
              ? '–'
              : config.duplicateOnSheet && sheetLayout.n > 1
                ? `${sheetLayout.n}×`
                : sheetLayout.n}
          </div>
        </div>
        <div className="px-3 py-2.5">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
            Folhas físicas
          </div>
          <div className="font-mono text-base font-semibold tabular-nums text-slate-900 dark:text-white">
            {errorMessage ? '–' : physicalSheetsCount}
          </div>
        </div>
      </div>

      {/* Paper preview stage with two-finger pinch-to-zoom & fullscreen */}
      <div
        data-glass-skip=""
        className={
          isFullscreenPreview
            ? 'fixed inset-0 z-[160] bg-slate-950/95 flex flex-col pt-safe pb-safe'
            : 'preview-mat relative flex-1 overflow-hidden flex flex-col items-center justify-center min-h-[340px]'
        }
      >
        {isFullscreenPreview && (
          <div className="flex items-center justify-between px-4 py-3 bg-slate-900/90 border-b border-slate-800 text-white shrink-0">
            <span className="text-xs font-bold truncate">
              {currentSideLabel} {activeLayout ? `· ${activeLayout.W} × ${activeLayout.H} mm` : ''}
            </span>
            <button
              type="button"
              onClick={() => setIsFullscreenPreview(false)}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold"
            >
              Fechar tela cheia
            </button>
          </div>
        )}
        {errorMessage ? (
          <div className="max-w-sm rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 p-6 m-4 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Ajuste necessário para renderizar
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {errorMessage}
            </p>
          </div>
        ) : (
          <TransformWrapper
            initialScale={1}
            minScale={0.6}
            maxScale={4.5}
            centerOnInit
            pinch={{ step: 5 }}
            doubleClick={{ mode: 'toggle', step: 1.5 }}
          >
            <TransformComponent
              wrapperStyle={{ width: '100%', height: '100%', flex: 1 }}
              contentStyle={{
                width: '100%',
                minHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px',
              }}
            >
              <div className="flex flex-col items-center max-w-full">
                {activeLayout && (
                  <div className="mb-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {currentSideLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeLayout.W} × {activeLayout.H} mm ({orientationLabel})
                    </span>
                    {previewMode === 'sheet' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Miolo {activeLayout.w} × {activeLayout.h} mm
                        </span>
                      </>
                    )}
                  </div>
                )}

                <div
                  className="paper-shadow bg-white transition-transform duration-150 ease-out origin-top"
                  style={
                    zoomMode === 'fit'
                      ? { width: '100%', maxWidth: activeLayout && activeLayout.W > activeLayout.H ? '560px' : '400px' }
                      : {
                          width: `${Math.round(
                            (activeLayout ? activeLayout.W : 210) * 1.9 * zoomMode
                          )}px`,
                        }
                  }
                >
                  <canvas
                    ref={canvasRef}
                    className="block w-full h-auto"
                    aria-label="Pré-visualização vetorial da página da agenda"
                  />
                </div>
              </div>
            </TransformComponent>
          </TransformWrapper>
        )}
      </div>

      {/* Page navigation & export footer */}
      <div className="border-t border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F172A] px-4 py-3.5 space-y-3">
        {/* Pagination bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeIndex(0)}
              disabled={safeIndex === 0 || totalSides === 0}
              aria-label="Primeira página"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeIndex(Math.max(0, safeIndex - 1))}
              disabled={safeIndex === 0 || totalSides === 0}
              aria-label="Página anterior"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handlePageJumpSubmit} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>{previewMode === 'sheet' ? 'Lado' : 'Página'}</span>
            <input
              type="text"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={handlePageJumpSubmit}
              aria-label="Ir para o lado ou página"
              className="w-12 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-1.5 py-1 text-center font-mono text-xs tabular-nums text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none focus:ring-1 focus:ring-violet-600"
            />
            <span className="font-mono tabular-nums">
              de {totalSides}
            </span>
          </form>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChangeIndex(Math.min(totalSides - 1, safeIndex + 1))}
              disabled={safeIndex >= totalSides - 1 || totalSides === 0}
              aria-label="Próxima página"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onChangeIndex(Math.max(0, totalSides - 1))}
              disabled={safeIndex >= totalSides - 1 || totalSides === 0}
              aria-label="Última página"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Direct PDF export buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onExportPrintPdf}
            disabled={isGeneratingPdf || Boolean(errorMessage)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            {isGeneratingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <FileDown className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>Gerar PDF para impressão</span>
          </button>
          <button
            type="button"
            onClick={onExportIndividualPdf}
            disabled={isGeneratingPdf || Boolean(errorMessage)}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
            <span>Gerar PDF individual</span>
          </button>
        </div>
      </div>
    </section>
  );
};
