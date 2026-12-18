import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  PanelLeft,
  RotateCw,
  Search,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
  AlertCircle,
} from 'lucide-react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';
import { useHub } from '../../context/HubContext';
import { AnimatedFileUpload } from '../ui/AnimatedFileUpload';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '../ui/drawer';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

interface PdfDocInfo {
  fileName: string;
  fileSizeBytes: number;
  numPages: number;
  title?: string;
  author?: string;
  pageWidthMm: number;
  pageHeightMm: number;
  pageWidthPt: number;
  pageHeightPt: number;
}

interface SearchMatch {
  pageNumber: number;
  occurrences: number;
  snippet: string;
}

const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2];

function formatBytesLocal(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const PdfViewerTool: React.FC = () => {
  const { recordToolActivity } = useHub();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageContainerRef = useRef<HTMLDivElement>(null);

  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [pdfDocProxy, setPdfDocProxy] = useState<any>(null);
  const [docInfo, setDocInfo] = useState<PdfDocInfo | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>('1');
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [fitWidthMode, setFitWidthMode] = useState<boolean>(true);
  const [viewRotation, setViewRotation] = useState<0 | 90 | 180 | 270>(0);
  const [showSidebar, setShowSidebar] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [mobileThumbsOpen, setMobileThumbsOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [loadingDoc, setLoadingDoc] = useState<boolean>(false);
  const [renderingPage, setRenderingPage] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Encrypted PDF handling (requires explicit password)
  const [needsPasswordFile, setNeedsPasswordFile] = useState<{
    name: string;
    size: number;
    buffer: ArrayBuffer;
  } | null>(null);
  const [passwordAttempt, setPasswordAttempt] = useState<string>('');

  // Text search inside PDF
  const [searchOpen, setSearchOpen] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [searchingText, setSearchingText] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const pageTextsRef = useRef<Record<number, string>>({});

  // Responsive container width tracking for Fit Width mode
  const [containerWidth, setContainerWidth] = useState<number>(800);

  useEffect(() => {
    const el = stageContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 120) {
          setContainerWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [pdfDocProxy]);

  const loadPdfBuffer = useCallback(
    async (fileName: string, fileSize: number, buffer: ArrayBuffer, password?: string) => {
      setLoadingDoc(true);
      setErrorMsg(null);
      setSearchResults([]);
      setThumbnails({});
      pageTextsRef.current = {};

      try {
        const safeData = new Uint8Array(buffer.slice(0));
        const loadingTask = pdfjsLib.getDocument({
          data: safeData,
          password: password || undefined,
          cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
          cMapPacked: true,
        });

        const pdf = await loadingTask.promise;
        const firstPage = await pdf.getPage(1);
        const vp = firstPage.getViewport({ scale: 1 });
        let title = '';
        let author = '';
        try {
          const meta = await pdf.getMetadata();
          const infoObj = meta?.info as Record<string, any> | undefined;
          if (infoObj?.Title) title = String(infoObj.Title);
          if (infoObj?.Author) author = String(infoObj.Author);
        } catch {
          // Optional metadata
        }

        const ptToMm = 25.4 / 72;
        setPdfBuffer(buffer);
        setPdfDocProxy(pdf);
        setNeedsPasswordFile(null);
        setPasswordAttempt('');
        setCurrentPage(1);
        setPageInput('1');
        setViewRotation(0);
        setFitWidthMode(true);
        setDocInfo({
          fileName,
          fileSizeBytes: fileSize,
          numPages: pdf.numPages,
          title: title || undefined,
          author: author || undefined,
          pageWidthPt: Math.round(vp.width),
          pageHeightPt: Math.round(vp.height),
          pageWidthMm: Math.round(vp.width * ptToMm * 10) / 10,
          pageHeightMm: Math.round(vp.height * ptToMm * 10) / 10,
        });

        recordToolActivity('pdf_visualizar', 1, 'sucesso', `${fileName} (${pdf.numPages} págs.)`);
      } catch (err: any) {
        if (err?.name === 'PasswordException') {
          setNeedsPasswordFile({ name: fileName, size: fileSize, buffer });
          setErrorMsg(
            password
              ? 'Senha incorreta. Informe a senha autorizada para visualizar este documento.'
              : 'Este documento está protegido por senha. Informe a senha de abertura autorizada.'
          );
        } else {
          setErrorMsg(err?.message || 'Não foi possível abrir o PDF. Verifique se o arquivo é válido.');
        }
      } finally {
        setLoadingDoc(false);
      }
    },
    [recordToolActivity]
  );

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setErrorMsg('Formato não suportado. Selecione um arquivo .pdf válido.');
      return;
    }
    const buf = await file.arrayBuffer();
    await loadPdfBuffer(file.name, file.size, buf);
  };

  // Render active page on Canvas whenever page, zoom, rotation, or containerWidth changes
  useEffect(() => {
    if (!pdfDocProxy || !canvasRef.current) return;
    let cancelled = false;
    let activeRenderTask: any = null;

    const renderPage = async () => {
      setRenderingPage(true);
      try {
        const page = await pdfDocProxy.getPage(currentPage);
        if (cancelled) return;

        const baseVp = page.getViewport({ scale: 1, rotation: (page.rotate + viewRotation) % 360 });
        const ptToMm = 25.4 / 72;
        setDocInfo((prev) =>
          prev
            ? {
                ...prev,
                pageWidthPt: Math.round(baseVp.width),
                pageHeightPt: Math.round(baseVp.height),
                pageWidthMm: Math.round(baseVp.width * ptToMm * 10) / 10,
                pageHeightMm: Math.round(baseVp.height * ptToMm * 10) / 10,
              }
            : prev
        );

        const targetWidth = Math.max(260, containerWidth - 40);
        const effectiveScale = fitWidthMode
          ? Math.min(2.6, Math.max(0.4, targetWidth / baseVp.width))
          : zoomScale;

        if (fitWidthMode) {
          setZoomScale(Math.round(effectiveScale * 100) / 100);
        }

        const vp = page.getViewport({
          scale: effectiveScale,
          rotation: (page.rotate + viewRotation) % 360,
        });

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = Math.max(1, Math.floor(vp.width * dpr));
        canvas.height = Math.max(1, Math.floor(vp.height * dpr));
        canvas.style.width = `${Math.floor(vp.width)}px`;
        canvas.style.height = `${Math.floor(vp.height)}px`;

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, vp.width, vp.height);

        activeRenderTask = page.render({ canvasContext: ctx, viewport: vp, canvas });
        await activeRenderTask.promise;
        ctx.restore();
      } catch (err: any) {
        if (err?.name !== 'RenderingCancelledException' && !cancelled) {
          console.warn('[STALO Visualizar PDF]', err);
        }
      } finally {
        if (!cancelled) setRenderingPage(false);
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (activeRenderTask && typeof activeRenderTask.cancel === 'function') {
        try {
          activeRenderTask.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDocProxy, currentPage, zoomScale, fitWidthMode, viewRotation, containerWidth]);

  // Progressive thumbnail loading (desktop rail or mobile drawer)
  useEffect(() => {
    if (!pdfDocProxy || (!showSidebar && !mobileThumbsOpen) || !docInfo) return;
    let cancelled = false;

    const loadThumbnails = async () => {
      const total = docInfo.numPages;
      const start = Math.max(1, currentPage - 8);
      const end = Math.min(total, currentPage + 12);
      const order: number[] = [];
      for (let p = start; p <= end; p++) order.push(p);
      for (let p = 1; p <= Math.min(total, 24); p++) {
        if (!order.includes(p)) order.push(p);
      }

      for (const pNum of order) {
        if (cancelled) break;
        if (thumbnails[pNum]) continue;
        try {
          const page = await pdfDocProxy.getPage(pNum);
          if (cancelled) break;
          const base = page.getViewport({ scale: 1 });
          const scale = Math.min(180 / base.width, 1);
          const vp = page.getViewport({ scale });
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.floor(vp.width));
          c.height = Math.max(1, Math.floor(vp.height));
          const ctx = c.getContext('2d', { alpha: false });
          if (!ctx) continue;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
          await page.render({ canvasContext: ctx, viewport: vp, canvas: c }).promise;
          if (cancelled) break;
          const url = c.toDataURL('image/jpeg', 0.78);
          setThumbnails((prev) => ({ ...prev, [pNum]: url }));
        } catch {
          // ignore per-page thumbnail failure
        }
      }
    };

    loadThumbnails();
    return () => {
      cancelled = true;
    };
  }, [pdfDocProxy, showSidebar, mobileThumbsOpen, docInfo, currentPage, thumbnails]);

  // Keyboard navigation when viewing document
  useEffect(() => {
    if (!docInfo) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setCurrentPage((p) => {
          const next = Math.min(docInfo.numPages, p + 1);
          setPageInput(String(next));
          return next;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setCurrentPage((p) => {
          const prev = Math.max(1, p - 1);
          setPageInput(String(prev));
          return prev;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [docInfo]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onEsc);
    };
  }, [isFullscreen]);

  const goToPage = (p: number) => {
    if (!docInfo) return;
    const clamped = Math.max(1, Math.min(docInfo.numPages, p));
    setCurrentPage(clamped);
    setPageInput(String(clamped));
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfDocProxy || !docInfo || !searchTerm.trim()) {
      setSearchResults([]);
      return;
    }
    setSearchingText(true);
    const query = searchTerm.trim().toLowerCase();
    const matches: SearchMatch[] = [];

    try {
      for (let p = 1; p <= docInfo.numPages; p++) {
        let text = pageTextsRef.current[p];
        if (text === undefined) {
          const page = await pdfDocProxy.getPage(p);
          const content = await page.getTextContent();
          text = content.items
            .map((it: any) => it.str || '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          pageTextsRef.current[p] = text;
        }

        const lower = text.toLowerCase();
        let idx = lower.indexOf(query);
        if (idx !== -1) {
          let count = 0;
          let pos = idx;
          while (pos !== -1) {
            count++;
            pos = lower.indexOf(query, pos + query.length);
          }
          const start = Math.max(0, idx - 32);
          const end = Math.min(text.length, idx + query.length + 48);
          const snippet = `${start > 0 ? '...' : ''}${text.slice(start, end)}${
            end < text.length ? '...' : ''
          }`;
          matches.push({ pageNumber: p, occurrences: count, snippet });
        }
      }
      setSearchResults(matches);
      if (matches.length > 0) {
        goToPage(matches[0].pageNumber);
      }
    } finally {
      setSearchingText(false);
    }
  };

  const handleDownloadPdfCopy = () => {
    if (!pdfBuffer || !docInfo) return;
    const blob = new Blob([pdfBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docInfo.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleExportCurrentPagePng = () => {
    if (!canvasRef.current || !docInfo) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docInfo.fileName.replace(/\.pdf$/i, '')}_pagina_${currentPage}.png`;
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <Eye className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Visualizar PDF
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              Leitor local com zoom contínuo, miniaturas laterais, rotação, busca de texto e inspeção de medidas em mm.
            </p>
          </div>
        </div>

        {docInfo && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e192d] hover:border-blue-500/40 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer self-start"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Abrir outro PDF</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Password prompt if document is protected */}
      {needsPasswordFile && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadPdfBuffer(
              needsPasswordFile.name,
              needsPasswordFile.size,
              needsPasswordFile.buffer,
              passwordAttempt
            );
          }}
          className="rounded-2xl bg-white dark:bg-[#0e192d] border border-slate-200 dark:border-slate-800 p-5 max-w-md space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <Lock className="w-4 h-4 text-blue-500" />
            <span>Documento protegido: {needsPasswordFile.name}</span>
          </div>
          <input
            type="password"
            value={passwordAttempt}
            onChange={(e) => setPasswordAttempt(e.target.value)}
            placeholder="Digite a senha autorizada do PDF..."
            className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#111e36] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white"
            autoFocus
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
            >
              Desbloquear visualização
            </button>
            <button
              type="button"
              onClick={() => {
                setNeedsPasswordFile(null);
                setErrorMsg(null);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Upload dropzone when no document loaded */}
      {!docInfo && !needsPasswordFile && (
        loadingDoc ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0e192d] p-10 sm:p-14 text-center space-y-2">
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Carregando documento PDF...
            </p>
          </div>
        ) : (
          <AnimatedFileUpload
            accept=".pdf,application/pdf"
            onFilesSelected={(files) => handleFileSelected(files[0])}
            title="Toque ou arraste um arquivo PDF para visualizar"
            subtitle="Leitura 100% local no navegador com zoom por pinça, busca de texto e medidas exatas em mm."
            hint="Suporte a múltiplos formatos e PDFs protegidos por senha"
          />
        )
      )}

      {/* Reader Workspace */}
      {docInfo && (
        <div className="rounded-2xl bg-white dark:bg-[#0e192d] border border-slate-200 dark:border-slate-800/90 overflow-hidden">
          {/* Reader Toolbar */}
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0c1628] flex flex-wrap items-center justify-between gap-2.5">
            {/* Left: Sidebar Toggle + File Specs */}
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined' && window.innerWidth < 768) {
                    setMobileThumbsOpen(true);
                  } else {
                    setShowSidebar((s) => !s);
                  }
                }}
                className={`p-2 min-w-[38px] min-h-[38px] sm:min-w-0 sm:min-h-0 rounded-lg border text-xs transition-colors cursor-pointer flex items-center justify-center ${
                  showSidebar || mobileThumbsOpen
                    ? 'bg-blue-600/15 border-blue-500/40 text-blue-600 dark:text-blue-300'
                    : 'bg-white dark:bg-[#111e36] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
                title="Mostrar/ocultar miniaturas"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate max-w-[180px] sm:max-w-[260px]">
                  {docInfo.fileName}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {formatBytesLocal(docInfo.fileSizeBytes)} · {docInfo.pageWidthMm}×{docInfo.pageHeightMm} mm
                </p>
              </div>
            </div>

            {/* Center: Page Nav */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => goToPage(currentPage - 1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] disabled:opacity-35 text-slate-700 dark:text-slate-200 cursor-pointer"
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const parsed = parseInt(pageInput, 10);
                  if (!isNaN(parsed)) goToPage(parsed);
                }}
                className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-700 dark:text-slate-200"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  onBlur={() => {
                    const parsed = parseInt(pageInput, 10);
                    if (!isNaN(parsed)) goToPage(parsed);
                    else setPageInput(String(currentPage));
                  }}
                  className="w-12 h-8 text-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-xs font-semibold text-slate-900 dark:text-white"
                  aria-label="Número da página"
                />
                <span className="text-slate-500 dark:text-slate-400">/ {docInfo.numPages}</span>
              </form>

              <button
                type="button"
                disabled={currentPage >= docInfo.numPages}
                onClick={() => goToPage(currentPage + 1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] disabled:opacity-35 text-slate-700 dark:text-slate-200 cursor-pointer"
                title="Próxima página"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Right: Zoom, Rotate, Search, Exports */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFitWidthMode(false);
                  setZoomScale((z) => Math.max(0.25, Math.round((z - 0.15) * 100) / 100));
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-slate-700 dark:text-slate-200 cursor-pointer"
                title="Reduzir zoom"
              >
                <ZoomOut className="w-4 h-4" />
              </button>

              <select
                value={fitWidthMode ? 'fit' : String(zoomScale)}
                onChange={(e) => {
                  if (e.target.value === 'fit') {
                    setFitWidthMode(true);
                  } else {
                    setFitWidthMode(false);
                    setZoomScale(parseFloat(e.target.value));
                  }
                }}
                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-xs font-mono tabular-nums text-slate-800 dark:text-slate-100"
                aria-label="Nível de zoom"
              >
                <option value="fit">Ajustar ({Math.round(zoomScale * 100)}%)</option>
                {ZOOM_PRESETS.map((z) => (
                  <option key={z} value={String(z)}>
                    {Math.round(z * 100)}%
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setFitWidthMode(false);
                  setZoomScale((z) => Math.min(3, Math.round((z + 0.15) * 100) / 100));
                }}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-slate-700 dark:text-slate-200 cursor-pointer"
                title="Ampliar zoom"
              >
                <ZoomIn className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setFitWidthMode(true)}
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  fitWidthMode
                    ? 'bg-blue-600/15 border-blue-500/40 text-blue-600 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-slate-700 dark:text-slate-200'
                }`}
                title="Ajustar à largura"
              >
                <FileText className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-[var(--ac-soft)] text-[var(--ac,#9270E8)] hover:bg-[var(--ac,#9270E8)] hover:text-white transition-colors cursor-pointer"
                title={isFullscreen ? 'Sair da tela cheia' : 'Visualizar em tela cheia'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setViewRotation((r) => (((r + 90) % 360) as 0 | 90 | 180 | 270))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-slate-700 dark:text-slate-200 cursor-pointer"
                title="Girar visualização em 90°"
              >
                <RotateCw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen((o) => !o)}
                className={`p-1.5 rounded-lg border cursor-pointer ${
                  searchOpen
                    ? 'bg-blue-600/15 border-blue-500/40 text-blue-600 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-slate-700 dark:text-slate-200'
                }`}
                title="Buscar texto no PDF"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleExportCurrentPagePng}
                className="px-2.5 h-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] hover:border-blue-500/40 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                title="Salvar página atual como imagem PNG"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">PNG</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPdfCopy}
                className="px-2.5 h-8 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                title="Baixar arquivo PDF"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Baixar</span>
              </button>
            </div>
          </div>

          {/* Search Bar Panel */}
          {searchOpen && (
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0e192d] space-y-2.5">
              <form onSubmit={handleSearch} className="flex items-center gap-2 max-w-xl">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar palavra ou trecho no documento..."
                    className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111e36] text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searchingText || !searchTerm.trim()}
                  className="px-3.5 h-9 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {searchingText && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Buscar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchResults([]);
                  }}
                  className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>

              {searchResults.length > 0 && (
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {searchResults.map((m) => (
                    <button
                      key={m.pageNumber}
                      type="button"
                      onClick={() => goToPage(m.pageNumber)}
                      title={m.snippet}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono tabular-nums cursor-pointer ${
                        m.pageNumber === currentPage
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white dark:bg-[#111e36] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500'
                      }`}
                    >
                      Pág. {m.pageNumber} ({m.occurrences})
                    </button>
                  ))}
                </div>
              )}

              {!searchingText && searchTerm.trim() && searchResults.length === 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Nenhuma correspondência encontrada para "{searchTerm}" (clique em Buscar para verificar).
                </p>
              )}
            </div>
          )}

          {/* Split Stage: Desktop Thumbnail Rail + Pinch-Zoomable Canvas Viewport */}
          <div className="flex min-h-[420px] sm:min-h-[540px] max-h-[75vh]">
            {showSidebar && (
              <aside className="hidden md:block w-40 sm:w-44 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b1424] overflow-y-auto p-2.5 space-y-2.5">
                {Array.from({ length: docInfo.numPages }).map((_, idx) => {
                  const pNum = idx + 1;
                  const active = pNum === currentPage;
                  const thumbUrl = thumbnails[pNum];
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => goToPage(pNum)}
                      className={`w-full rounded-xl p-1.5 border text-center transition-colors cursor-pointer ${
                        active
                          ? 'border-blue-500 bg-blue-500/10'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e192d] hover:border-blue-500/40'
                      }`}
                    >
                      <div className="aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={`Miniatura página ${pNum}`}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="text-[11px] font-mono text-slate-400">{pNum}</span>
                        )}
                      </div>
                      <span
                        className={`block mt-1 text-[11px] font-mono tabular-nums ${
                          active
                            ? 'font-bold text-blue-600 dark:text-blue-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Pág. {pNum}
                      </span>
                    </button>
                  );
                })}
              </aside>
            )}

            <div
              ref={stageContainerRef}
              data-glass-skip=""
              className={
                isFullscreen
                  ? 'fixed inset-0 z-[160] bg-slate-950/96 pt-safe pb-safe flex flex-col'
                  : 'flex-1 overflow-hidden bg-slate-200/70 dark:bg-[#070d18] flex flex-col relative'
              }
            >
              {isFullscreen && (
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-slate-900/95 text-white shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => goToPage(currentPage - 1)}
                      className="w-9 h-9 rounded-xl bg-slate-800 disabled:opacity-35 flex items-center justify-center"
                      aria-label="Página anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="text-xs font-mono font-bold">
                      Pág. {currentPage}/{docInfo.numPages}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= docInfo.numPages}
                      onClick={() => goToPage(currentPage + 1)}
                      className="w-9 h-9 rounded-xl bg-slate-800 disabled:opacity-35 flex items-center justify-center"
                      aria-label="Próxima página"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--ac,#9270E8)] text-white text-xs font-bold"
                  >
                    <Minimize2 className="w-4 h-4" />
                    <span>Fechar</span>
                  </button>
                </div>
              )}

              {renderingPage && (
                <div className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-lg bg-black/65 text-white flex items-center gap-1.5 text-[11px]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                </div>
              )}

              <div className="flex-1 w-full overflow-auto">
                <TransformWrapper
                  initialScale={1}
                  minScale={0.5}
                  maxScale={4}
                  pinch={{ step: 5 }}
                  wheel={{ disabled: true }}
                  doubleClick={{ mode: 'toggle', step: 1.5 }}
                  panning={{ velocityDisabled: false }}
                >
                  <TransformComponent
                    wrapperStyle={{ width: '100%', minHeight: '100%' }}
                    contentStyle={{
                      width: '100%',
                      minHeight: '100%',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'flex-start',
                      padding: '16px',
                    }}
                  >
                    <canvas
                      ref={canvasRef}
                      className="shadow-xl rounded-xs bg-white block max-w-full"
                    />
                  </TransformComponent>
                </TransformWrapper>
              </div>
            </div>
          </div>

          {/* Mobile Thumbnails Bottom Sheet Drawer */}
          <Drawer open={mobileThumbsOpen} onOpenChange={setMobileThumbsOpen}>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>Páginas do documento ({docInfo.numPages})</DrawerTitle>
                <DrawerClose asChild>
                  <button
                    type="button"
                    aria-label="Fechar miniaturas"
                    className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1C2D4D] flex items-center justify-center text-slate-600 dark:text-slate-300"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </DrawerClose>
              </DrawerHeader>
              <div className="flex-1 overflow-y-auto px-4 py-4 grid grid-cols-3 gap-2.5">
                {Array.from({ length: docInfo.numPages }).map((_, idx) => {
                  const pNum = idx + 1;
                  const active = pNum === currentPage;
                  const thumbUrl = thumbnails[pNum];
                  return (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => {
                        goToPage(pNum);
                        setMobileThumbsOpen(false);
                      }}
                      className={`rounded-xl p-1.5 border text-center transition-colors ${
                        active
                          ? 'border-[var(--ac,#9270E8)] bg-[var(--ac-soft)]'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0e192d]'
                      }`}
                    >
                      <div className="aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-900 flex items-center justify-center">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={`Miniatura página ${pNum}`}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span className="text-[11px] font-mono text-slate-400">{pNum}</span>
                        )}
                      </div>
                      <span className="block mt-1 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-200">
                        Pág. {pNum}
                      </span>
                    </button>
                  );
                })}
              </div>
            </DrawerContent>
          </Drawer>

          {/* Bottom Metadata Bar */}
          {(docInfo.title || docInfo.author) && (
            <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0c1628] text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap gap-4">
              {docInfo.title && <span>Título: <strong className="text-slate-700 dark:text-slate-200">{docInfo.title}</strong></span>}
              {docInfo.author && <span>Autor: <strong className="text-slate-700 dark:text-slate-200">{docInfo.author}</strong></span>}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
