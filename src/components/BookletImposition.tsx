import React, { useState, useRef, useMemo } from 'react';
import { FileItem, SheetFormat } from '../types';
import { readFileItem, formatBytes, createImageUrlFromFileItem } from '../lib/pdfUtils';
import { renderPdfPageThumbnail } from '../lib/pdfThumbnail';
import { 
  computeBookletPlan, 
  generateBookletPdf, 
  BookletImpositionPlan, 
  BookletPageSpread,
  BookletSideFilter,
  BookletInputMode
} from '../lib/bookletUtils';
import { PdfPageSelectorModal, SelectedPdfPage } from './PdfPageSelectorModal';
import { 
  BookOpen, 
  Upload, 
  Download, 
  ChevronLeft, 
  ChevronRight, 
  FileText, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Printer, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ExternalLink, 
  Layers, 
  Plus, 
  Sparkles,
  ZoomIn,
  X,
  FileCheck2,
  RotateCcw,
  FlipHorizontal,
  Scissors
} from 'lucide-react';

interface BookletItemState {
  id: string;
  originalFile?: FileItem;
  pageNumber: number; // 1-indexed in sequence
  sourcePdfPageIndex?: number; // 1-indexed page in original PDF
  name: string;
  previewUrl?: string;
  isBlank?: boolean;
}

export const BookletImposition: React.FC = () => {
  // Input files state
  const [pages, setPages] = useState<BookletItemState[]>([]);
  const [sheetFormat, setSheetFormat] = useState<SheetFormat>('A4');
  const [marginMm, setMarginMm] = useState<number>(3);
  const [drawFoldLine, setDrawFoldLine] = useState<boolean>(true);
  const [drawCropMarks, setDrawCropMarks] = useState<boolean>(true);
  const [inputMode, setInputMode] = useState<BookletInputMode>('single_pages');

  // Visual simulation state
  const [visualMode, setVisualMode] = useState<'flipbook' | 'sheets'>('flipbook');
  const [currentSpreadIndex, setCurrentSpreadIndex] = useState<number>(0);
  const [activeSheetTab, setActiveSheetTab] = useState<number>(1);
  const [activeSheetSide, setActiveSheetSide] = useState<'frente' | 'verso'>('frente');
  const [sideFilter, setSideFilter] = useState<BookletSideFilter>('all');
  const [showBothSidesComparison, setShowBothSidesComparison] = useState<boolean>(false);

  // File upload state & progress
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [loadingFiles, setLoadingFiles] = useState<boolean>(false);
  const [loadingProgress, setLoadingProgress] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Zoom / Lightbox modal state
  const [zoomPage, setZoomPage] = useState<BookletItemState | null>(null);

  // PDF Page Selection Modal state (inspect all pages before confirming)
  const [pendingPdfFile, setPendingPdfFile] = useState<FileItem | null>(null);
  const [spreadAutoNotice, setSpreadAutoNotice] = useState<string | null>(null);

  // PDF Generation State
  const [generatingPdf, setGeneratingPdf] = useState<boolean>(false);
  const [exportResult, setExportResult] = useState<{
    url: string;
    fileName: string;
    sizeBytes: number;
    info: string;
  } | null>(null);

  // Confirm pages from PDF selector modal (Replaces previous pages to avoid duplicating 54 + 54 = 108 pages)
  const handleConfirmPdfPages = (selectedPages: SelectedPdfPage[]) => {
    const newItems: BookletItemState[] = selectedPages.map((sp, idx) => ({
      id: `${sp.file.id}-p${sp.pageNumber}-${Date.now()}-${idx}`,
      originalFile: sp.file,
      sourcePdfPageIndex: sp.pageNumber,
      pageNumber: idx + 1,
      name: `${sp.file.name} — Pág ${sp.pageNumber}`,
      previewUrl: sp.dataUrl,
    }));

    // Auto-detect landscape 2-page spreads (e.g. Canva/Corel/InDesign exported spreads)
    const landscapeCount = selectedPages.filter(
      (sp) => sp.width && sp.height && sp.width > sp.height * 1.25
    ).length;
    if (selectedPages.length > 0 && landscapeCount >= Math.ceil(selectedPages.length * 0.5)) {
      setInputMode('split_spreads');
      setSpreadAutoNotice(
        `Detectamos ${landscapeCount} página(s) em formato paisagem (lâmina aberta). Ativamos automaticamente "✂️ Lâminas Abertas / Páginas Duplas" para dividir cada lâmina ao meio sem duplicar páginas na folha.`
      );
    } else {
      setInputMode('single_pages');
      setSpreadAutoNotice(null);
    }

    // Fresh replacement of pages prevents duplicate accumulation
    setPages(newItems);
    setExportResult(null);
    setCurrentSpreadIndex(0);
    setPendingPdfFile(null);
  };

  // Handle file uploads (PDF multi-page or multiple images)
  const handleFilesUpload = async (fileList: FileList | File[]) => {
    setUploadError(null);
    setLoadingFiles(true);
    setLoadingProgress('Iniciando processamento dos arquivos...');
    const newPages: BookletItemState[] = [];
    const errors: string[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      try {
        setLoadingProgress(`Lendo arquivo ${i + 1} de ${fileList.length}: ${file.name}`);
        const item = await readFileItem(file);

        if (item.kind === 'pdf') {
          // Open PDF Page Selector Modal so user can inspect and confirm all pages!
          setPendingPdfFile(item);
        } else {
          // Single image
          setLoadingProgress(`Gerando prévia da imagem: ${file.name}...`);
          const url = await createImageUrlFromFileItem(item);
          newPages.push({
            id: item.id,
            originalFile: item,
            pageNumber: newPages.length + 1,
            name: file.name,
            previewUrl: url || undefined,
          });
        }
      } catch (err: any) {
        errors.push(file.name);
      }
    }

    if (errors.length > 0) {
      setUploadError(`Erro ao carregar: ${errors.join(', ')}`);
    }

    if (newPages.length > 0) {
      setPages(newPages.map((item, idx) => ({ ...item, pageNumber: idx + 1 })));
      setExportResult(null);
      setCurrentSpreadIndex(0);
    }
    setLoadingFiles(false);
    setLoadingProgress(null);
  };

  // Move page up/down
  const movePage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= pages.length) return;
    const copy = [...pages];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setPages(copy.map((p, idx) => ({ ...p, pageNumber: idx + 1 })));
    setExportResult(null);
  };

  // Remove page
  const removePage = (index: number) => {
    const copy = pages.filter((_, idx) => idx !== index);
    setPages(copy.map((p, idx) => ({ ...p, pageNumber: idx + 1 })));
    setExportResult(null);
  };

  // Add a blank page at the end
  const addBlankPage = () => {
    setPages((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(2, 9),
        pageNumber: prev.length + 1,
        name: `Página em Branco ${prev.length + 1}`,
        isBlank: true,
      },
    ]);
    setExportResult(null);
  };

  // Clear all pages
  const clearAll = () => {
    setPages([]);
    setExportResult(null);
    setCurrentSpreadIndex(0);
  };

  // Compute booklet imposition plan (auto-pad to multiple of 4)
  const effectivePlanPageCount = useMemo(() => {
    if (inputMode === 'split_spreads') return pages.length * 2;
    if (inputMode === 'already_booklet') return pages.length * 2;
    return pages.length;
  }, [pages.length, inputMode]);

  const plan: BookletImpositionPlan = useMemo(() => {
    return computeBookletPlan(effectivePlanPageCount);
  }, [effectivePlanPageCount]);

  // Compute reading spreads for the Flipbook Simulator (Open Book View)
  interface ReadingSpread {
    index: number;
    title: string;
    leftPageNum: number; // 0 if none
    rightPageNum: number; // 0 if none
  }

  const readingSpreads: ReadingSpread[] = useMemo(() => {
    if (plan.totalBookletPages === 0) return [];
    const list: ReadingSpread[] = [];

    // Cover spread (Front cover on right)
    list.push({
      index: 0,
      title: 'Capa (Frente)',
      leftPageNum: 0,
      rightPageNum: 1,
    });

    // Inner facing spreads: [2, 3], [4, 5] ... [N-2, N-1]
    const middleCount = (plan.totalBookletPages - 2) / 2;
    for (let i = 0; i < middleCount; i++) {
      const left = 2 + i * 2;
      const right = 3 + i * 2;
      list.push({
        index: list.length,
        title: `Páginas ${left} e ${right} ${left === plan.totalBookletPages / 2 ? '(Centro do Livreto)' : ''}`,
        leftPageNum: left,
        rightPageNum: right,
      });
    }

    // Back cover spread (Contracapa on left)
    list.push({
      index: list.length,
      title: 'Contracapa (Verso)',
      leftPageNum: plan.totalBookletPages,
      rightPageNum: 0,
    });

    return list;
  }, [plan.totalBookletPages]);

  // Current reading spread
  const activeSpread = readingSpreads[currentSpreadIndex] || readingSpreads[0];

  // Helper to get page display details
  const getPageInfo = (pageNum: number) => {
    if (pageNum <= 0) return null;
    if (pageNum > pages.length) {
      return {
        item: undefined,
        title: `Página ${pageNum} (Em Branco)`,
        isPadded: true,
        previewUrl: undefined,
      };
    }
    const found = pages[pageNum - 1];
    return {
      item: found,
      title: found ? found.name : `Página ${pageNum}`,
      isPadded: found?.isBlank,
      previewUrl: found?.previewUrl,
    };
  };

  // Generate Booklet PDF
  const handleGeneratePdf = async (customFilter?: BookletSideFilter) => {
    if (pages.length === 0) return;
    setGeneratingPdf(true);
    const chosenFilter = customFilter !== undefined ? customFilter : sideFilter;
    try {
      const res = await generateBookletPdf({
        pageEntries: pages.map((p) => ({
          originalFile: p.originalFile,
          sourcePdfPageIndex: p.sourcePdfPageIndex,
          isBlank: p.isBlank,
          name: p.name,
        })),
        sheetFormat,
        marginMm,
        drawFoldLine,
        drawCropMarks,
        sideFilter: chosenFilter,
        inputMode,
      });

      const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const targetSubName = sheetFormat === 'A4' ? 'A5' : sheetFormat === 'A3' ? 'A4' : 'Livreto';
      const suffix = chosenFilter === 'front_only' ? '_SOMENTE_FRENTES' : chosenFilter === 'back_only' ? '_SOMENTE_VERSOS' : '_DUPLEX_COMPLETO';
      const fileName = `STALO_Livreto_${targetSubName}_em_folha_${sheetFormat}${suffix}.pdf`;

      setExportResult({
        url,
        fileName,
        sizeBytes: res.bytes.byteLength,
        info: res.info,
      });
    } catch (err: any) {
      setUploadError('Erro ao gerar o livreto: ' + (err?.message || 'falha inesperada'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-[#0067f4]" />
          <span>Modo Livreto (Imposição Grampo Canoa)</span>
        </h1>
        <p className="text-sm text-[#8b93a4] mt-1">
          Adicione as páginas do seu livro, catálogo ou revista. O sistema <strong>reordena e monta os pares de páginas automaticamente</strong> em folhas frente e verso para dobra e grampo central, com <strong>miniaturas visuais fiéis de cada página do PDF</strong> para conferência.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Upload & Pages List */}
        <div className="lg:col-span-5 space-y-5">
          {/* Card 1: Upload Files */}
          <div className="bg-[var(--sf)] border border-[#0067f4]/40 rounded-2xl p-4 md:p-5 space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-[#0067f4]" />
                <span>1. Páginas do Livreto</span>
              </h2>
              {pages.length > 0 && (
                <span className="text-[11px] font-bold text-sky-400 bg-sky-950/60 px-2 py-0.5 rounded-full border border-sky-800/40">
                  {pages.length} pág(s) carregadas
                </span>
              )}
            </div>

            {/* Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files) handleFilesUpload(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`p-6 border-2 border-dashed rounded-xl cursor-pointer text-center transition-all ${
                isDragging
                  ? 'border-[#0067f4] bg-[#001b4a]/50 scale-[0.99]'
                  : 'border-[var(--bd)] hover:border-[#0067f4]/60 bg-[#0B1930]/40'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,image/*,.tif,.tiff,.bmp"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFilesUpload(e.target.files);
                }}
              />
              <div className="flex flex-col items-center gap-2">
                <div className="p-3 rounded-full bg-[#001b4a] text-[#0067f4] border border-[#0067f4]/30 shadow-inner">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-semibold text-xs text-white">
                    Arraste seu PDF ou imagens das páginas aqui
                  </p>
                  <p className="text-[10px] text-[#8b93a4] mt-0.5">
                    PDF multipáginas, PNG, JPG, TIFF ou BMP em ordem de leitura
                  </p>
                </div>
              </div>
            </div>

            {/* Loading Progress State */}
            {loadingFiles && (
              <div className="p-3 rounded-xl bg-[#001b4a]/70 border border-[#0067f4]/40 text-xs text-sky-300 flex items-center gap-3">
                <Loader2 className="w-4 h-4 animate-spin text-[#0067f4] shrink-0" />
                <span className="truncate">{loadingProgress || 'Processando páginas...'}</span>
              </div>
            )}

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {spreadAutoNotice && (
              <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-sky-300 text-xs flex items-start gap-2">
                <Scissors className="w-4 h-4 shrink-0 mt-0.5 text-sky-400" />
                <span>{spreadAutoNotice}</span>
              </div>
            )}

            {/* Quick Actions */}
            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <button
                onClick={addBlankPage}
                className="px-2.5 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-[var(--tx)] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#0067f4]" />
                <span>Adicionar Página em Branco</span>
              </button>

              {pages.length > 0 && (
                <button
                  onClick={clearAll}
                  className="text-rose-400 hover:text-rose-300 transition-colors text-xs font-semibold cursor-pointer"
                >
                  Limpar tudo
                </button>
              )}
            </div>

            {/* Pages Sequence List with Visible Thumbnails */}
            {pages.length > 0 && (
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {pages.map((p, idx) => (
                  <div
                    key={p.id}
                    className="p-2 rounded-xl bg-[#0B1930]/90 border border-[var(--bd)] flex items-center justify-between gap-2 text-xs hover:border-[#0067f4]/50 transition-all shadow-xs group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Page number badge */}
                      <span className="w-6 text-center font-bold text-sky-400 text-xs shrink-0">
                        {p.pageNumber}º
                      </span>

                      {/* Crisp Page Miniature */}
                      <div 
                        onClick={() => p.previewUrl && setZoomPage(p)}
                        className={`w-12 h-16 rounded-md border shrink-0 overflow-hidden relative flex items-center justify-center bg-white shadow-xs transition-transform ${
                          p.previewUrl ? 'cursor-pointer group-hover:scale-105 border-[#0067f4]/40 hover:border-[#0067f4]' : 'border-dashed border-slate-700 bg-slate-900/60'
                        }`}
                        title={p.previewUrl ? 'Clique para ampliar miniatura' : undefined}
                      >
                        {p.previewUrl ? (
                          <>
                            <img 
                              src={p.previewUrl} 
                              alt={`Página ${p.pageNumber}`} 
                              className="w-full h-full object-contain pointer-events-none" 
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <ZoomIn className="w-3.5 h-3.5 text-white drop-shadow-md" />
                            </div>
                          </>
                        ) : p.isBlank ? (
                          <span className="text-[9px] font-mono text-slate-500 uppercase">Vazia</span>
                        ) : (
                          <FileText className="w-5 h-5 text-rose-400" />
                        )}
                      </div>

                      {/* Info & Name */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-white font-semibold text-xs max-w-[150px] sm:max-w-[180px]">
                            {p.name}
                          </span>
                          {idx === 0 && (
                            <span className="text-[9px] font-bold uppercase text-emerald-400 bg-emerald-950/80 px-1.5 py-0.2 rounded-xs border border-emerald-800/40">
                              Capa
                            </span>
                          )}
                          {idx === plan.totalBookletPages - 1 && (
                            <span className="text-[9px] font-bold uppercase text-amber-400 bg-amber-950/80 px-1.5 py-0.2 rounded-xs border border-amber-800/40">
                              Contracapa
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-[var(--mt)] truncate mt-0.5">
                          {p.sourcePdfPageIndex ? `Página ${p.sourcePdfPageIndex} do arquivo original` : p.isBlank ? 'Página em branco avulsa' : 'Imagem avulsa'}
                        </p>
                      </div>
                    </div>

                    {/* Order Controls */}
                    <div className="flex items-center gap-1 shrink-0">
                      {p.previewUrl && (
                        <button
                          onClick={() => setZoomPage(p)}
                          title="Ampliar miniatura"
                          className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] text-sky-400 cursor-pointer"
                        >
                          <ZoomIn className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        onClick={() => movePage(idx, -1)}
                        disabled={idx === 0}
                        title="Mover para cima"
                        className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] disabled:opacity-30 text-[var(--tx)] cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => movePage(idx, 1)}
                        disabled={idx === pages.length - 1}
                        title="Mover para baixo"
                        className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] disabled:opacity-30 text-[var(--tx)] cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => removePage(idx)}
                        title="Remover página"
                        className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-rose-500 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 2: Print Sheet Options */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-4">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Printer className="w-3.5 h-3.5 text-[#0067f4]" />
              <span>2. Formato da Folha de Impressão</span>
            </h2>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--mt)]">Tamanho da Folha da Impressora</label>
              <select
                value={sheetFormat}
                onChange={(e) => {
                  setSheetFormat(e.target.value as SheetFormat);
                  setExportResult(null);
                }}
                className="w-full bg-[#0B1930] border border-[var(--bd)] rounded-xl px-3 py-2 text-xs text-white font-medium focus:outline-hidden focus:border-[#0067f4]"
              >
                <option value="A4">Folha A4 (Gera livreto final tamanho A5 após dobra)</option>
                <option value="A3">Folha A3 (Gera revista/livreto final tamanho A4)</option>
                <option value="SRA3">Folha SRA3 (320 × 450 mm - Gráfica Offset/Digital)</option>
                <option value="Carta">Folha Carta (Gera livreto meio-carta)</option>
              </select>
            </div>

            {/* Input Page Mode Selection (Anti-Duplication Control) */}
            <div className="space-y-1.5 pt-2 border-t border-[var(--bd)]">
              <label className="text-[11px] font-bold text-white flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-sky-400" />
                  <span>Tipo de Página do Arquivo (Anti-Duplicação)</span>
                </span>
                <span className="text-[10px] text-emerald-400 font-semibold">Controle</span>
              </label>

              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode('single_pages');
                    setExportResult(null);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    inputMode === 'single_pages'
                      ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-xs'
                      : 'bg-[#0B1930] border-[var(--bd)] text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>📑 Páginas Simples (1 por folha - Retrato)</span>
                    {inputMode === 'single_pages' && <span className="text-emerald-400 text-[10px]">Padrão</span>}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    O sistema junta 2 páginas por face da folha (Capa + Contracapa na folha 1).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInputMode('split_spreads');
                    setExportResult(null);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    inputMode === 'split_spreads'
                      ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-xs'
                      : 'bg-[#0B1930] border-[var(--bd)] text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>✂️ Lâminas Abertas / Páginas Duplas (Paisagem)</span>
                    {inputMode === 'split_spreads' && <span className="text-emerald-400 text-[10px]">Ativo</span>}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Corta cada lâmina horizontal ao meio automaticamente (evita colocar 2 lâminas na mesma folha).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInputMode('already_booklet');
                    setExportResult(null);
                  }}
                  className={`w-full p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    inputMode === 'already_booklet'
                      ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-xs'
                      : 'bg-[#0B1930] border-[var(--bd)] text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>📄 O arquivo já é um Livreto Pronto (Lâminas completas)</span>
                    {inputMode === 'already_booklet' && <span className="text-emerald-400 text-[10px]">Ativo</span>}
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Cada página do arquivo já é a folha inteira (ex: Capa + Contracapa juntas). 1 por folha, sem duplicar!
                  </p>
                </button>
              </div>
            </div>

            {/* Prepress Marks Toggles */}
            <div className="space-y-2 pt-2 border-t border-[var(--bd)] text-xs">
              <label className="flex items-center gap-2 text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={drawFoldLine}
                  onChange={(e) => {
                    setDrawFoldLine(e.target.checked);
                    setExportResult(null);
                  }}
                  className="rounded-sm border-slate-700 bg-slate-900 text-[#0067f4] focus:ring-0"
                />
                <span>Indicar marca central de vinco e grampo</span>
              </label>

              <label className="flex items-center gap-2 text-white cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={drawCropMarks}
                  onChange={(e) => {
                    setDrawCropMarks(e.target.checked);
                    setExportResult(null);
                  }}
                  className="rounded-sm border-slate-700 bg-slate-900 text-[#0067f4] focus:ring-0"
                />
                <span>Desenhar marcas de corte nos cantos da folha</span>
              </label>
            </div>

            {/* Margin Slider */}
            <div className="space-y-1 pt-1">
              <div className="flex justify-between text-[11px] text-[var(--mt)]">
                <span>Margem de segurança da página:</span>
                <span className="font-mono text-white font-bold">{marginMm} mm</span>
              </div>
              <input
                type="range"
                min="0"
                max="15"
                step="0.5"
                value={marginMm}
                onChange={(e) => {
                  setMarginMm(parseFloat(e.target.value));
                  setExportResult(null);
                }}
                className="w-full accent-[#0067f4] cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Visual Simulator ("Visual de como vai ficar") & PDF Export */}
        <div className="lg:col-span-7 space-y-5">
          {/* Main Visual Simulator Card */}
          <div className="bg-[var(--sf)] border border-[#0067f4]/40 rounded-2xl p-5 md:p-6 space-y-5 shadow-xl">
            {/* Simulator Header & View Mode Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--bd)]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#60a5fa] bg-[#001b4a] px-2.5 py-0.5 rounded-full border border-[#0067f4]/30">
                  Simulação Visual Fiel do PDF
                </span>
                <h3 className="text-xl font-bold text-white tracking-tight mt-1 flex items-center gap-2">
                  <span>Conferência do Livreto</span>
                  {pages.length > 0 && (
                    <span className="text-xs font-normal text-[#8b93a4]">
                      ({plan.totalBookletPages} páginas • {plan.totalSheets} folhas)
                    </span>
                  )}
                </h3>
              </div>

              {/* View Mode Toggle */}
              <div className="flex items-center p-1 bg-[#0B1930] border border-[var(--bd)] rounded-xl">
                <button
                  onClick={() => setVisualMode('flipbook')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    visualMode === 'flipbook'
                      ? 'bg-[#0067f4] text-white shadow-xs'
                      : 'text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Folheável (Leitura)</span>
                </button>
                <button
                  onClick={() => setVisualMode('sheets')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    visualMode === 'sheets'
                      ? 'bg-[#0067f4] text-white shadow-xs'
                      : 'text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Chapas de Impressão</span>
                </button>
              </div>
            </div>

            {/* Mode 1: Flipbook / Open Book Simulator */}
            {visualMode === 'flipbook' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-[var(--mt)]">
                  <span className="font-semibold text-white flex items-center gap-2">
                    <span>{activeSpread?.title || 'Visual do Livreto'}</span>
                    {pages.length === 0 && (
                      <span className="text-[11px] text-slate-500 font-normal">(Aguardando envio das páginas)</span>
                    )}
                  </span>
                  {readingSpreads.length > 0 && (
                    <span className="font-mono text-sky-400">
                      Abertura {currentSpreadIndex + 1} de {readingSpreads.length}
                    </span>
                  )}
                </div>

                {/* Open Book Representation with Real Page Thumbnails */}
                <div className="w-full flex justify-center py-2 bg-[#070e1b] rounded-2xl border border-[var(--bd)] p-4 shadow-2xl relative overflow-hidden">
                  <div className="w-full max-w-xl aspect-16/10 flex rounded-xl overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-slate-700/70 bg-[#0B1930] relative">
                    
                    {/* Left Page of the open spread */}
                    <div className="w-1/2 h-full border-r border-slate-700/80 bg-gradient-to-r from-slate-950 via-[#0d182b] to-[#12233f] p-3 flex flex-col justify-between relative shadow-inner">
                      {activeSpread?.leftPageNum ? (
                        <>
                          <div className="flex justify-between items-center text-[10px] text-slate-400 border-b border-white/10 pb-1 shrink-0">
                            <span className="font-bold text-sky-400">Pág {activeSpread.leftPageNum}</span>
                            <span className="truncate max-w-[120px] text-[9px] text-slate-400">
                              {getPageInfo(activeSpread.leftPageNum)?.title}
                            </span>
                          </div>

                          <div className="flex-1 flex flex-col items-center justify-center p-1 relative overflow-hidden my-1">
                            {getPageInfo(activeSpread.leftPageNum)?.previewUrl ? (
                              <div 
                                onClick={() => getPageInfo(activeSpread.leftPageNum)?.item && setZoomPage(getPageInfo(activeSpread.leftPageNum)!.item!)}
                                className="w-full h-full flex items-center justify-center cursor-pointer group relative"
                                title="Clique para ampliar"
                              >
                                <img
                                  src={getPageInfo(activeSpread.leftPageNum)!.previewUrl}
                                  alt={`Página ${activeSpread.leftPageNum}`}
                                  className="max-h-full max-w-full object-contain rounded-xs shadow-lg border border-white/10 bg-white group-hover:scale-[1.02] transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-xs transition-opacity">
                                  <span className="px-2 py-1 rounded-md bg-black/70 text-white text-[10px] font-bold flex items-center gap-1 border border-white/20">
                                    <ZoomIn className="w-3 h-3 text-sky-400" />
                                    <span>Ampliar</span>
                                  </span>
                                </div>
                              </div>
                            ) : getPageInfo(activeSpread.leftPageNum)?.isPadded ? (
                              <div className="p-3 border border-dashed border-slate-600 rounded-lg text-slate-500 text-[11px] text-center">
                                Página em Branco<br/>
                                <span className="text-[9px] text-slate-600">(Ajuste para múltiplo de 4)</span>
                              </div>
                            ) : (
                              <div className="space-y-1 text-center">
                                <FileText className="w-8 h-8 text-[#0067f4] mx-auto opacity-70" />
                                <p className="text-xs font-bold text-white">Página {activeSpread.leftPageNum}</p>
                              </div>
                            )}
                          </div>

                          <div className="text-center text-[10px] text-slate-500 pt-1 border-t border-white/10 font-mono shrink-0">
                            {activeSpread.leftPageNum === plan.totalBookletPages ? 'Contracapa (Fim)' : `Pág ${activeSpread.leftPageNum}`}
                          </div>
                        </>
                      ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-600 text-xs italic">
                          (Sem página neste lado)
                        </div>
                      )}
                    </div>

                    {/* Central Spine Fold / Staple simulation */}
                    <div className="absolute top-0 bottom-0 left-1/2 w-1.5 -translate-x-1/2 bg-gradient-to-r from-black/80 via-black to-black/80 z-20 flex flex-col justify-around items-center pointer-events-none">
                      <div className="w-0.5 h-6 bg-slate-300 rounded-full shadow-md" title="Grampo superior" />
                      <div className="w-0.5 h-6 bg-slate-300 rounded-full shadow-md" title="Grampo inferior" />
                    </div>

                    {/* Right Page of the open spread */}
                    <div className="w-1/2 h-full bg-gradient-to-l from-slate-950 via-[#0d182b] to-[#12233f] p-3 flex flex-col justify-between relative shadow-inner">
                      {activeSpread?.rightPageNum ? (
                        <>
                          <div className="flex justify-between items-center text-[10px] text-slate-400 border-b border-white/10 pb-1 shrink-0">
                            <span className="truncate max-w-[120px] text-[9px] text-slate-400">
                              {getPageInfo(activeSpread.rightPageNum)?.title}
                            </span>
                            <span className="font-bold text-sky-400">Pág {activeSpread.rightPageNum}</span>
                          </div>

                          <div className="flex-1 flex flex-col items-center justify-center p-1 relative overflow-hidden my-1">
                            {getPageInfo(activeSpread.rightPageNum)?.previewUrl ? (
                              <div 
                                onClick={() => getPageInfo(activeSpread.rightPageNum)?.item && setZoomPage(getPageInfo(activeSpread.rightPageNum)!.item!)}
                                className="w-full h-full flex items-center justify-center cursor-pointer group relative"
                                title="Clique para ampliar"
                              >
                                <img
                                  src={getPageInfo(activeSpread.rightPageNum)!.previewUrl}
                                  alt={`Página ${activeSpread.rightPageNum}`}
                                  className="max-h-full max-w-full object-contain rounded-xs shadow-lg border border-white/10 bg-white group-hover:scale-[1.02] transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center rounded-xs transition-opacity">
                                  <span className="px-2 py-1 rounded-md bg-black/70 text-white text-[10px] font-bold flex items-center gap-1 border border-white/20">
                                    <ZoomIn className="w-3 h-3 text-sky-400" />
                                    <span>Ampliar</span>
                                  </span>
                                </div>
                              </div>
                            ) : getPageInfo(activeSpread.rightPageNum)?.isPadded ? (
                              <div className="p-3 border border-dashed border-slate-600 rounded-lg text-slate-500 text-[11px] text-center">
                                Página em Branco<br/>
                                <span className="text-[9px] text-slate-600">(Ajuste para múltiplo de 4)</span>
                              </div>
                            ) : (
                              <div className="space-y-1 text-center">
                                <FileText className="w-8 h-8 text-[#0067f4] mx-auto opacity-70" />
                                <p className="text-xs font-bold text-white">Página {activeSpread.rightPageNum}</p>
                              </div>
                            )}
                          </div>

                          <div className="text-center text-[10px] text-slate-500 pt-1 border-t border-white/10 font-mono shrink-0">
                            {activeSpread.rightPageNum === 1 ? 'Capa Principal (Início)' : `Pág ${activeSpread.rightPageNum}`}
                          </div>
                        </>
                      ) : (
                        <div className="flex-1 flex items-center justify-center text-slate-600 text-xs italic">
                          (Sem página neste lado)
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Flip Navigation Controls */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    onClick={() => setCurrentSpreadIndex((prev) => Math.max(0, prev - 1))}
                    disabled={currentSpreadIndex === 0}
                    className="px-3.5 py-2 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] disabled:opacity-30 disabled:cursor-not-allowed border border-[var(--bd)] text-xs font-bold text-white flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Folhear para Trás</span>
                  </button>

                  {/* Spread indicator dots */}
                  <div className="flex items-center gap-1.5 overflow-x-auto max-w-[200px] px-2 py-1">
                    {readingSpreads.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentSpreadIndex(idx)}
                        className={`w-2 h-2 rounded-full transition-all cursor-pointer ${
                          currentSpreadIndex === idx ? 'bg-[#0067f4] scale-125' : 'bg-slate-700 hover:bg-slate-500'
                        }`}
                        title={s.title}
                      />
                    ))}
                  </div>

                  <button
                    onClick={() => setCurrentSpreadIndex((prev) => Math.min(readingSpreads.length - 1, prev + 1))}
                    disabled={currentSpreadIndex >= readingSpreads.length - 1}
                    className="px-3.5 py-2 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] disabled:opacity-30 disabled:cursor-not-allowed border border-[var(--bd)] text-xs font-bold text-white flex items-center gap-1 transition-all cursor-pointer"
                  >
                    <span>Folhear para Frente</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Mode 2: Physical Printing Sheets Map (Frente e Verso) with Real Thumbnails */}
            {visualMode === 'sheets' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-[var(--mt)]">
                  <span className="font-semibold text-white flex items-center gap-2">
                    <span>Folhas Físicas de Impressão ({sheetFormat})</span>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full">
                      2 páginas por face da folha
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Total: {plan.totalSheets} folha(s) de papel • 2 faces por folha
                  </span>
                </div>

                {/* Sheet Tabs */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {Array.from({ length: plan.totalSheets }).map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveSheetTab(idx + 1)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          activeSheetTab === idx + 1
                            ? 'bg-[#0067f4] text-white shadow-xs'
                            : 'bg-[var(--sf2)] text-[var(--mt)] hover:text-white'
                        }`}
                      >
                        Folha {idx + 1}
                      </button>
                    ))}
                  </div>

                  {/* Toggle Comparison vs Single Face View */}
                  <button
                    onClick={() => setShowBothSidesComparison(!showBothSidesComparison)}
                    className="text-[11px] text-sky-400 hover:text-sky-300 underline cursor-pointer"
                  >
                    {showBothSidesComparison ? 'Ocultar comparativo (Ver 1 face por vez)' : 'Comparar Frente e Verso lado a lado'}
                  </button>
                </div>

                {/* Face Switcher Controls (Lado 1 - Frente vs Lado 2 - Verso) */}
                {!showBothSidesComparison && (
                  <div className="flex items-center justify-between gap-2 p-1.5 rounded-xl bg-[#0B1930] border border-[var(--bd)]">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setActiveSheetSide('frente')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          activeSheetSide === 'frente'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-[var(--mt)] hover:text-white'
                        }`}
                      >
                        <span>📄 Lado 1: FRENTE (2 Páginas)</span>
                      </button>
                      <button
                        onClick={() => setActiveSheetSide('verso')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          activeSheetSide === 'verso'
                            ? 'bg-[#0067f4] text-white shadow-xs'
                            : 'text-[var(--mt)] hover:text-white'
                        }`}
                      >
                        <span>🔄 Lado 2: VERSO (2 Páginas)</span>
                      </button>
                    </div>

                    {/* Interactive Flip Sheet Button */}
                    <button
                      onClick={() => setActiveSheetSide((prev) => (prev === 'frente' ? 'verso' : 'frente'))}
                      className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-xs font-bold text-white flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                      title="Virar folha física para ver o outro lado"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                      <span>Virar Folha ({activeSheetSide === 'frente' ? 'Ver Verso' : 'Ver Frente'})</span>
                    </button>
                  </div>
                )}

                {/* Single Face View (Default - Shows EXACTLY 2 pages on the sheet of paper) */}
                {!showBothSidesComparison && (
                  <div>
                    {(() => {
                      const spread = plan.spreads.find(
                        (s) => s.sheetNumber === activeSheetTab && s.side === activeSheetSide
                      );
                      const isFront = activeSheetSide === 'frente';
                      const leftInfo = spread?.leftPageNum ? getPageInfo(spread.leftPageNum) : null;
                      const rightInfo = spread?.rightPageNum ? getPageInfo(spread.rightPageNum) : null;

                      return (
                        <div className="p-4 rounded-2xl bg-[#0B1930] border border-[var(--bd)] space-y-3 shadow-xl">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-md ${
                                  isFront 
                                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800/60' 
                                    : 'bg-blue-950 text-blue-300 border border-blue-800/60'
                                }`}>
                                  FOLHA FÍSICA {activeSheetTab} DE {plan.totalSheets} — {isFront ? 'LADO 1 (FRENTE)' : 'LADO 2 (VERSO)'}
                                </span>
                                <span className="text-[11px] text-slate-400 font-medium">
                                  {isFront ? 'Face externa do papel' : 'Face interna do papel'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-1">
                                {isFront 
                                  ? 'Nesta face do papel são impressas APENAS 2 PÁGINAS (Esquerda e Direita). As outras 2 estão no verso desta folha.'
                                  : 'Nesta face do papel são impressas as OUTRAS 2 PÁGINAS no verso da folha física.'}
                              </p>
                            </div>

                            <button
                              onClick={() => setActiveSheetSide((prev) => (prev === 'frente' ? 'verso' : 'frente'))}
                              className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
                              <span>{isFront ? 'Ver o Verso desta folha' : 'Ver a Frente desta folha'}</span>
                            </button>
                          </div>

                          {/* Physical Sheet Container (Aspect 16/10) - EXACTLY 2 POSES */}
                          <div className="aspect-16/10 rounded-xl border-2 border-slate-700 bg-slate-950 flex overflow-hidden relative shadow-2xl">
                            {/* Left Pose (Pose 1 of 2) */}
                            <div className="w-1/2 h-full border-r-2 border-dashed border-slate-700/80 flex flex-col items-center justify-between p-3 text-center relative bg-gradient-to-r from-slate-950 to-slate-900/60">
                              <div className="w-full flex items-center justify-between text-[11px] font-bold text-sky-400 border-b border-white/10 pb-1">
                                <span>{spread?.leftPageNum ? `Página ${spread.leftPageNum}` : '[Página em Branco]'}</span>
                                <span className="text-[10px] text-slate-400 font-normal">Pose Esquerda</span>
                              </div>

                              <div className="flex-1 flex items-center justify-center my-2 w-full overflow-hidden">
                                {leftInfo?.previewUrl ? (
                                  <div 
                                    onClick={() => leftInfo.item && setZoomPage(leftInfo.item)}
                                    className="cursor-pointer group relative max-h-36 max-w-full"
                                    title="Clique para ampliar"
                                  >
                                    <img 
                                      src={leftInfo.previewUrl} 
                                      alt="" 
                                      className="max-h-36 max-w-full object-contain rounded-xs border border-white/20 bg-white shadow-md group-hover:scale-105 transition-transform" 
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-xs">
                                      <ZoomIn className="w-4 h-4 text-white" />
                                    </div>
                                  </div>
                                ) : (
                                  <div className="p-3 border border-dashed border-slate-700 rounded-lg text-slate-500 text-xs italic">
                                    {spread?.leftPageNum ? 'Carregando miniatura...' : 'Página em Branco (Ajuste)'}
                                  </div>
                                )}
                              </div>

                              <div className="w-full text-center text-[10px] text-slate-400 pt-1 border-t border-white/10">
                                {isFront && spread?.leftPageNum === plan.totalBookletPages ? (
                                  <span className="text-amber-400 font-bold">Contracapa do Livreto (Final)</span>
                                ) : (
                                  <span>{leftInfo?.title || 'Lado Esquerdo da Folha'}</span>
                                )}
                              </div>
                            </div>

                            {/* Central spine fold indicator */}
                            <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-0.5 bg-slate-600/40 pointer-events-none z-10 flex flex-col justify-between items-center py-2">
                              <span className="text-[8px] font-mono text-slate-500 -rotate-90 whitespace-nowrap">VINCO CENTRAL (DOBRA AO MEIO)</span>
                            </div>

                            {/* Right Pose (Pose 2 of 2) */}
                            <div className="w-1/2 h-full flex flex-col items-center justify-between p-3 text-center relative bg-gradient-to-l from-slate-950 to-slate-900/60">
                              <div className="w-full flex items-center justify-between text-[11px] font-bold text-sky-400 border-b border-white/10 pb-1">
                                <span className="text-[10px] text-slate-400 font-normal">Pose Direita</span>
                                <span>{spread?.rightPageNum ? `Página ${spread.rightPageNum}` : '[Página em Branco]'}</span>
                              </div>

                              <div className="flex-1 flex items-center justify-center my-2 w-full overflow-hidden">
                                {rightInfo?.previewUrl ? (
                                  <div 
                                    onClick={() => rightInfo.item && setZoomPage(rightInfo.item)}
                                    className="cursor-pointer group relative max-h-36 max-w-full"
                                    title="Clique para ampliar"
                                  >
                                    <img 
                                      src={rightInfo.previewUrl} 
                                      alt="" 
                                      className="max-h-36 max-w-full object-contain rounded-xs border border-white/20 bg-white shadow-md group-hover:scale-105 transition-transform" 
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity rounded-xs">
                                      <ZoomIn className="w-4 h-4 text-white" />
                                    </div>
                                  </div>
                                ) : (
                                  <div className="p-3 border border-dashed border-slate-700 rounded-lg text-slate-500 text-xs italic">
                                    {spread?.rightPageNum ? 'Carregando miniatura...' : 'Página em Branco (Ajuste)'}
                                  </div>
                                )}
                              </div>

                              <div className="w-full text-center text-[10px] text-slate-400 pt-1 border-t border-white/10">
                                {isFront && spread?.rightPageNum === 1 ? (
                                  <span className="text-emerald-400 font-bold">Capa Principal do Livreto (Início)</span>
                                ) : (
                                  <span>{rightInfo?.title || 'Lado Direito da Folha'}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                            <span>
                              {isFront 
                                ? '👉 Esta é a FRENTE da folha com exatamente 2 páginas. Quando o papel passar pela impressora e for virado, o VERSO receberá as outras 2 páginas.'
                                : '👉 Este é o VERSO da folha física com as outras 2 páginas. Ao dobrar ao meio pelo vinco, a sequência fica perfeita.'}
                            </span>
                            <button
                              onClick={() => setActiveSheetSide((prev) => (prev === 'frente' ? 'verso' : 'frente'))}
                              className="text-sky-400 hover:text-white font-bold underline whitespace-nowrap cursor-pointer"
                            >
                              {isFront ? 'Virar folha agora →' : '← Voltar para frente'}
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Both Sides Comparison View (Side by side when explicitly requested) */}
                {showBothSidesComparison && (
                  <div className="space-y-2">
                    <p className="text-[11px] text-slate-400 italic">
                      Visualizando as duas faces da mesma folha de papel física ({sheetFormat}):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Frente */}
                      {(() => {
                        const frontSpread = plan.spreads.find(
                          (s) => s.sheetNumber === activeSheetTab && s.side === 'frente'
                        );
                        const leftInfo = frontSpread?.leftPageNum ? getPageInfo(frontSpread.leftPageNum) : null;
                        const rightInfo = frontSpread?.rightPageNum ? getPageInfo(frontSpread.rightPageNum) : null;

                        return (
                          <div className="p-3.5 rounded-xl bg-[#0B1930] border border-emerald-500/40 space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400">
                              <span>FOLHA {activeSheetTab} — LADO 1 (FRENTE)</span>
                              <span className="text-[10px] text-slate-400 font-normal">2 Páginas (Face A)</span>
                            </div>
                            <div className="aspect-16/10 rounded-lg border border-slate-700 bg-slate-950 flex overflow-hidden relative shadow-inner">
                              <div className="w-1/2 h-full border-r border-dashed border-slate-700 flex flex-col items-center justify-between p-2 text-center relative">
                                <span className="text-[10px] font-bold text-sky-400">
                                  {frontSpread?.leftPageNum ? `Pág ${frontSpread.leftPageNum}` : '[Branco]'}
                                </span>
                                <div className="flex-1 flex items-center justify-center my-1 w-full overflow-hidden">
                                  {leftInfo?.previewUrl ? (
                                    <img src={leftInfo.previewUrl} alt="" className="max-h-24 max-w-full object-contain rounded-xs border border-white/10 bg-white" />
                                  ) : (
                                    <div className="text-[9px] text-slate-500 italic">Vazia</div>
                                  )}
                                </div>
                                <span className="text-[9px] text-slate-400">
                                  {frontSpread?.leftPageNum === plan.totalBookletPages ? 'Contracapa' : 'Lado Esquerdo'}
                                </span>
                              </div>
                              <div className="w-1/2 h-full flex flex-col items-center justify-between p-2 text-center relative">
                                <span className="text-[10px] font-bold text-sky-400">
                                  {frontSpread?.rightPageNum ? `Pág ${frontSpread.rightPageNum}` : '[Branco]'}
                                </span>
                                <div className="flex-1 flex items-center justify-center my-1 w-full overflow-hidden">
                                  {rightInfo?.previewUrl ? (
                                    <img src={rightInfo.previewUrl} alt="" className="max-h-24 max-w-full object-contain rounded-xs border border-white/10 bg-white" />
                                  ) : (
                                    <div className="text-[9px] text-slate-500 italic">Vazia</div>
                                  )}
                                </div>
                                <span className="text-[9px] text-slate-400">
                                  {frontSpread?.rightPageNum === 1 ? 'Capa Principal' : 'Lado Direito'}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Verso */}
                      {(() => {
                        const backSpread = plan.spreads.find(
                          (s) => s.sheetNumber === activeSheetTab && s.side === 'verso'
                        );
                        const leftInfo = backSpread?.leftPageNum ? getPageInfo(backSpread.leftPageNum) : null;
                        const rightInfo = backSpread?.rightPageNum ? getPageInfo(backSpread.rightPageNum) : null;

                        return (
                          <div className="p-3.5 rounded-xl bg-[#0B1930] border border-blue-500/40 space-y-2">
                            <div className="flex items-center justify-between text-[11px] font-bold text-sky-400">
                              <span>FOLHA {activeSheetTab} — LADO 2 (VERSO)</span>
                              <span className="text-[10px] text-slate-400 font-normal">2 Páginas (Face B)</span>
                            </div>
                            <div className="aspect-16/10 rounded-lg border border-slate-700 bg-slate-950 flex overflow-hidden relative shadow-inner">
                              <div className="w-1/2 h-full border-r border-dashed border-slate-700 flex flex-col items-center justify-between p-2 text-center relative">
                                <span className="text-[10px] font-bold text-sky-400">
                                  {backSpread?.leftPageNum ? `Pág ${backSpread.leftPageNum}` : '[Branco]'}
                                </span>
                                <div className="flex-1 flex items-center justify-center my-1 w-full overflow-hidden">
                                  {leftInfo?.previewUrl ? (
                                    <img src={leftInfo.previewUrl} alt="" className="max-h-24 max-w-full object-contain rounded-xs border border-white/10 bg-white" />
                                  ) : (
                                    <div className="text-[9px] text-slate-500 italic">Vazia</div>
                                  )}
                                </div>
                                <span className="text-[9px] text-slate-400">Lado Esquerdo</span>
                              </div>
                              <div className="w-1/2 h-full flex flex-col items-center justify-between p-2 text-center relative">
                                <span className="text-[10px] font-bold text-sky-400">
                                  {backSpread?.rightPageNum ? `Pág ${backSpread.rightPageNum}` : '[Branco]'}
                                </span>
                                <div className="flex-1 flex items-center justify-center my-1 w-full overflow-hidden">
                                  {rightInfo?.previewUrl ? (
                                    <img src={rightInfo.previewUrl} alt="" className="max-h-24 max-w-full object-contain rounded-xs border border-white/10 bg-white" />
                                  ) : (
                                    <div className="text-[9px] text-slate-500 italic">Vazia</div>
                                  )}
                                </div>
                                <span className="text-[9px] text-slate-400">Lado Direito</span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Prepress Multi-4 Notification with Crystal Clear Rule */}
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#001b4a]/80 via-[#0B1930] to-[#070e1b] border border-[#0067f4]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-white font-bold">
                    Regra da Gráfica: 2 Páginas por Face da Folha (Frente e Verso)
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  {pages.length} páginas originais montadas em{' '}
                  <strong className="text-sky-400">{plan.totalSheets} folha(s) física(s) {sheetFormat}</strong>. Cada folha contém 2 páginas na Frente e 2 páginas no Verso (totalizando {plan.totalBookletPages} páginas após dobra).
                </p>
              </div>

              <div className="shrink-0 text-right">
                <span className="text-[10px] uppercase font-bold text-emerald-400 bg-emerald-950/80 border border-emerald-800/60 px-2 py-1 rounded-md">
                  {plan.totalSheets} Folha(s) = {plan.totalSheets * 2} Faces de Impressão
                </span>
              </div>
            </div>

            {/* Export Mode Selection */}
            <div className="space-y-2 pt-1">
              <label className="text-xs font-bold text-white flex items-center gap-1.5">
                <Printer className="w-4 h-4 text-sky-400" />
                <span>Escolha como exportar o PDF para sua impressora:</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setSideFilter('all')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    sideFilter === 'all'
                      ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-xs'
                      : 'bg-[var(--sf)] border-[var(--bd)] text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center justify-between">
                    <span>📑 Duplex Completo</span>
                    {sideFilter === 'all' && <span className="text-emerald-400 text-[10px]">Padrão</span>}
                  </div>
                  <p className="text-[10px] mt-0.5 text-slate-400">
                    Frente e Verso intercalados num só arquivo (2 páginas por face).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSideFilter('front_only')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    sideFilter === 'front_only'
                      ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-xs'
                      : 'bg-[var(--sf)] border-[var(--bd)] text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center justify-between">
                    <span>📄 Somente Frentes</span>
                    {sideFilter === 'front_only' && <span className="text-emerald-400 text-[10px]">Ativo</span>}
                  </div>
                  <p className="text-[10px] mt-0.5 text-slate-400">
                    Gera apenas o Lado 1 de todas as folhas (para impressora manual).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSideFilter('back_only')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    sideFilter === 'back_only'
                      ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-xs'
                      : 'bg-[var(--sf)] border-[var(--bd)] text-[var(--mt)] hover:text-white'
                  }`}
                >
                  <div className="font-bold text-xs flex items-center justify-between">
                    <span>🔄 Somente Versos</span>
                    {sideFilter === 'back_only' && <span className="text-emerald-400 text-[10px]">Ativo</span>}
                  </div>
                  <p className="text-[10px] mt-0.5 text-slate-400">
                    Gera apenas o Lado 2 para imprimir após virar a pilha.
                  </p>
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2">
              <button
                onClick={() => handleGeneratePdf()}
                disabled={generatingPdf || pages.length === 0}
                className="w-full py-3.5 px-4 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,103,244,0.35)] cursor-pointer"
              >
                {generatingPdf ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Montando Imposição do Livreto (2 páginas por face)...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>
                      Gerar PDF do Livreto (2 páginas por face • {plan.totalSheets} folha(s) física(s) {sideFilter === 'front_only' ? '— Somente Frentes' : sideFilter === 'back_only' ? '— Somente Versos' : '— Duplex'})
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Result Box with Preview */}
            {exportResult && (
              <div className="p-3.5 rounded-xl bg-[#0B1930] border border-emerald-500/40 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[var(--bd)] text-xs">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{exportResult.info}</span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href={exportResult.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir PDF</span>
                    </a>
                    <a
                      href={exportResult.url}
                      download={exportResult.fileName}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0067f4] hover:bg-[#1b65f7] text-xs font-bold text-white flex items-center gap-1.5 shadow-md"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar ({formatBytes(exportResult.sizeBytes)})</span>
                    </a>
                  </div>
                </div>

                {/* Print instructions notice */}
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 flex items-start gap-2">
                  <Printer className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                  <div>
                    <strong className="block text-white">Como imprimir este livreto com perfeição:</strong>
                    <span>
                      Cada página do arquivo PDF gerado contém <strong>exatamente 2 páginas lado a lado</strong>. Ao imprimir em frente e verso, selecione nas configurações da sua impressora: <strong>"Virar / Inverter na Borda Curta" (Flip on Short Edge)</strong>. Em seguida, basta dobrar a folha ao meio no vinco central e grampear!
                    </span>
                  </div>
                </div>

                <div className="rounded-xl overflow-hidden border border-[var(--bd)] bg-black">
                  <iframe
                    src={exportResult.url}
                    title="Pré-visualização do PDF montado"
                    className="w-full h-[400px] border-0"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lightbox / Zoom Page Modal */}
      {zoomPage && (
        <div 
          onClick={() => setZoomPage(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0B1930] border border-[#0067f4]/40 rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--bd)]">
              <div>
                <span className="text-xs font-bold text-sky-400 uppercase">
                  Página {zoomPage.pageNumber} de {pages.length}
                </span>
                <h3 className="text-base font-bold text-white truncate max-w-md">
                  {zoomPage.name}
                </h3>
              </div>
              <button
                onClick={() => setZoomPage(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-center bg-slate-950 rounded-xl p-4 min-h-[350px] max-h-[70vh] overflow-hidden">
              {zoomPage.previewUrl ? (
                <img
                  src={zoomPage.previewUrl}
                  alt={zoomPage.name}
                  className="max-h-[60vh] max-w-full object-contain rounded-md shadow-2xl border border-white/10 bg-white"
                />
              ) : (
                <div className="text-slate-500 text-sm">Sem miniatura disponível para esta página</div>
              )}
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                onClick={() => {
                  const currIdx = pages.findIndex((p) => p.id === zoomPage.id);
                  if (currIdx > 0) setZoomPage(pages[currIdx - 1]);
                }}
                disabled={pages.findIndex((p) => p.id === zoomPage.id) === 0}
                className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] disabled:opacity-30 border border-[var(--bd)] text-white flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Página Anterior</span>
              </button>

              <button
                onClick={() => {
                  const currIdx = pages.findIndex((p) => p.id === zoomPage.id);
                  if (currIdx < pages.length - 1) setZoomPage(pages[currIdx + 1]);
                }}
                disabled={pages.findIndex((p) => p.id === zoomPage.id) === pages.length - 1}
                className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] disabled:opacity-30 border border-[var(--bd)] text-white flex items-center gap-1 cursor-pointer"
              >
                <span>Próxima Página</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PDF Page Selector Modal (inspect all pages before confirming) */}
      <PdfPageSelectorModal
        isOpen={!!pendingPdfFile}
        fileItem={pendingPdfFile}
        onClose={() => setPendingPdfFile(null)}
        onConfirm={handleConfirmPdfPages}
        title="Conferir e Selecionar Páginas do PDF"
        subtitle="Veja todas as miniaturas das páginas antes de confirmar a inclusão no livreto."
        confirmLabel="Confirmar e Adicionar ao Livreto"
        mode="multiple"
      />
    </div>
  );
};
