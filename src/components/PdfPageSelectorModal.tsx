import React, { useState, useEffect } from 'react';
import { FileItem } from '../types';
import { renderAllPdfPagesThumbnails, PdfPagePreview } from '../lib/pdfThumbnail';
import { 
  X, 
  Check, 
  CheckSquare, 
  Square, 
  ZoomIn, 
  Layers, 
  FileText, 
  Loader2, 
  ChevronLeft, 
  ChevronRight,
  Eye,
  BookOpen
} from 'lucide-react';

export interface SelectedPdfPage {
  file: FileItem;
  pageNumber: number; // 1-indexed
  dataUrl: string;
  width?: number;
  height?: number;
}

interface PdfPageSelectorModalProps {
  isOpen: boolean;
  fileItem: FileItem | null;
  onClose: () => void;
  onConfirm: (selectedPages: SelectedPdfPage[]) => void;
  title?: string;
  subtitle?: string;
  confirmLabel?: string;
  mode?: 'multiple' | 'single'; // multiple for Booklet/Nesting, single for Template front/back
}

export const PdfPageSelectorModal: React.FC<PdfPageSelectorModalProps> = ({
  isOpen,
  fileItem,
  onClose,
  onConfirm,
  title = 'Visualizar e Confirmar Páginas do PDF',
  subtitle,
  confirmLabel = 'Confirmar Páginas Selecionadas',
  mode = 'multiple',
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [progressText, setProgressText] = useState<string>('Carregando páginas...');
  const [pages, setPages] = useState<PdfPagePreview[]>([]);
  const [selectedPageNums, setSelectedPageNums] = useState<Set<number>>(new Set());
  const [zoomPage, setZoomPage] = useState<PdfPagePreview | null>(null);

  useEffect(() => {
    if (!isOpen || !fileItem || fileItem.kind !== 'pdf') {
      setPages([]);
      setSelectedPageNums(new Set());
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setProgressText('Lendo estrutura do PDF...');

    renderAllPdfPagesThumbnails(fileItem.b, 400, (curr, total) => {
      if (isMounted) {
        setProgressText(`Gerando miniatura da página ${curr} de ${total}...`);
      }
    })
      .then((renderedPages) => {
        if (!isMounted) return;
        setPages(renderedPages);
        // By default, select all pages in multiple mode, or first page in single mode
        if (mode === 'multiple') {
          setSelectedPageNums(new Set(renderedPages.map((p) => p.pageNumber)));
        } else {
          setSelectedPageNums(new Set([renderedPages[0]?.pageNumber || 1]));
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Erro ao processar páginas:', err);
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, fileItem, mode]);

  if (!isOpen || !fileItem) return null;

  const togglePageSelection = (pageNum: number) => {
    if (mode === 'single') {
      setSelectedPageNums(new Set([pageNum]));
      return;
    }

    setSelectedPageNums((prev) => {
      const next = new Set(prev);
      if (next.has(pageNum)) {
        next.delete(pageNum);
      } else {
        next.add(pageNum);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedPageNums(new Set(pages.map((p) => p.pageNumber)));
  };

  const deselectAll = () => {
    setSelectedPageNums(new Set());
  };

  const handleConfirm = () => {
    if (selectedPageNums.size === 0) return;
    const sortedNums = Array.from(selectedPageNums).sort((a, b) => a - b);
    const selected: SelectedPdfPage[] = [];

    for (const num of sortedNums) {
      const found = pages.find((p) => p.pageNumber === num);
      if (found) {
        selected.push({
          file: fileItem,
          pageNumber: num,
          dataUrl: found.dataUrl,
          width: found.width,
          height: found.height,
        });
      }
    }

    onConfirm(selected);
    onClose();
  };

  return (
    <>
      <div 
        className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
        onClick={onClose}
      >
        <div 
          onClick={(e) => e.stopPropagation()}
          className="bg-[#0B1930] border border-[#0067f4]/40 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[var(--bd)] bg-gradient-to-r from-[#001b4a]/70 to-[#0B1930] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-[#0067f4]/20 text-[#0067f4] border border-[#0067f4]/30">
                  <BookOpen className="w-4 h-4" />
                </span>
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  {title}
                </h2>
                <span className="text-xs font-mono font-bold text-sky-400 bg-sky-950/80 px-2 py-0.5 rounded-full border border-sky-800/40 shrink-0">
                  {fileItem.pages} pág(s)
                </span>
              </div>
              <p className="text-xs text-[var(--mt)] truncate mt-1">
                {subtitle || `Arquivo: ${fileItem.name} • Confira todas as páginas antes de confirmar a montagem.`}
              </p>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Selection Toolbar */}
          {mode === 'multiple' && !loading && pages.length > 0 && (
            <div className="px-4 sm:px-5 py-2.5 bg-[#070e1b] border-b border-[var(--bd)] flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <button
                  onClick={selectAll}
                  className="px-2.5 py-1 rounded-md bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-white font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-[#0067f4]" />
                  <span>Selecionar Todas ({pages.length})</span>
                </button>
                <button
                  onClick={deselectAll}
                  className="px-2.5 py-1 rounded-md bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-slate-400 hover:text-white font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Desmarcar Todas</span>
                </button>
              </div>

              <div className="text-sky-300 font-semibold">
                {selectedPageNums.size} de {pages.length} página(s) selecionada(s)
              </div>
            </div>
          )}

          {/* Body: Grid of All PDF Pages */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-[#070e1b]/60">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center text-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-[#0067f4]" />
                <p className="text-sm font-semibold text-white">Carregando e renderizando páginas do PDF...</p>
                <p className="text-xs text-sky-400 font-mono">{progressText}</p>
              </div>
            ) : pages.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-sm">
                Não foi possível carregar miniaturas para este PDF.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
                {pages.map((p) => {
                  const isSelected = selectedPageNums.has(p.pageNumber);
                  return (
                    <div
                      key={p.pageNumber}
                      onClick={() => togglePageSelection(p.pageNumber)}
                      className={`group relative rounded-xl border-2 p-2 transition-all cursor-pointer flex flex-col items-center justify-between ${
                        isSelected
                          ? 'border-[#0067f4] bg-[#001b4a]/60 shadow-[0_0_15px_rgba(0,103,244,0.3)] scale-[1.01]'
                          : 'border-slate-800 bg-[#0B1930]/80 opacity-60 hover:opacity-100 hover:border-slate-600'
                      }`}
                    >
                      {/* Checkbox indicator */}
                      <div className="w-full flex items-center justify-between pb-1.5">
                        <span className="font-bold text-xs text-sky-400 font-mono">
                          Pág {p.pageNumber}
                        </span>
                        <div className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors ${
                          isSelected ? 'bg-[#0067f4] border-[#0067f4] text-white' : 'border-slate-600 bg-slate-900 text-transparent'
                        }`}>
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      </div>

                      {/* Thumbnail Container */}
                      <div className="w-full aspect-3/4 rounded-lg overflow-hidden bg-white relative flex items-center justify-center shadow-md">
                        <img
                          src={p.dataUrl}
                          alt={`Página ${p.pageNumber}`}
                          className="w-full h-full object-contain pointer-events-none"
                        />

                        {/* Hover Overlay with Zoom Icon */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setZoomPage(p);
                          }}
                          className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity cursor-pointer"
                          title="Clique para ampliar"
                        >
                          <span className="px-2 py-1 rounded-md bg-black/80 text-white text-[10px] font-bold flex items-center gap-1 border border-white/20">
                            <ZoomIn className="w-3.5 h-3.5 text-sky-400" />
                            <span>Ampliar</span>
                          </span>
                        </button>
                      </div>

                      <div className="w-full pt-1.5 text-center">
                        <span className={`text-[10px] font-medium truncate block ${isSelected ? 'text-white' : 'text-slate-400'}`}>
                          {p.pageNumber === 1 ? 'Capa / Pág 1' : `Página ${p.pageNumber}`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 sm:p-5 border-t border-[var(--bd)] bg-[#0B1930] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[var(--mt)]">
              {mode === 'multiple' ? (
                <span>
                  <strong className="text-white">{selectedPageNums.size}</strong> de {pages.length} página(s) selecionada(s) para montagem.
                </span>
              ) : (
                <span>
                  Página <strong className="text-white">{Array.from(selectedPageNums)[0] || 1}</strong> selecionada para este lado.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Cancelar
              </button>

              <button
                onClick={handleConfirm}
                disabled={selectedPageNums.size === 0 || loading}
                className="px-5 py-2 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] disabled:opacity-40 text-xs font-bold text-white flex items-center gap-1.5 transition-all shadow-[0_0_15px_rgba(0,103,244,0.35)] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{confirmLabel} ({selectedPageNums.size})</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Lightbox / Zoom Sub-Modal */}
      {zoomPage && (
        <div 
          onClick={() => setZoomPage(null)}
          className="fixed inset-0 z-60 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-100"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0B1930] border border-[#0067f4]/40 rounded-2xl max-w-2xl w-full p-5 space-y-4 shadow-2xl relative"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--bd)]">
              <div>
                <span className="text-xs font-bold text-sky-400 uppercase">
                  Inspeção Detalhada • Página {zoomPage.pageNumber} de {pages.length}
                </span>
                <h3 className="text-sm font-bold text-white truncate max-w-md">
                  {fileItem.name}
                </h3>
              </div>
              <button
                onClick={() => setZoomPage(null)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-center bg-slate-950 rounded-xl p-3 min-h-[350px] max-h-[68vh] overflow-hidden">
              <img
                src={zoomPage.dataUrl}
                alt={`Página ${zoomPage.pageNumber}`}
                className="max-h-[65vh] max-w-full object-contain rounded-md shadow-2xl border border-white/10 bg-white"
              />
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                onClick={() => {
                  const idx = pages.findIndex((p) => p.pageNumber === zoomPage.pageNumber);
                  if (idx > 0) setZoomPage(pages[idx - 1]);
                }}
                disabled={zoomPage.pageNumber <= 1}
                className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] disabled:opacity-30 border border-[var(--bd)] text-white flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Página Anterior</span>
              </button>

              <button
                onClick={() => {
                  togglePageSelection(zoomPage.pageNumber);
                }}
                className={`px-3.5 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                  selectedPageNums.has(zoomPage.pageNumber)
                    ? 'bg-[#0067f4] text-white border-[#0067f4]'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{selectedPageNums.has(zoomPage.pageNumber) ? 'Página Selecionada' : 'Selecionar Esta Página'}</span>
              </button>

              <button
                onClick={() => {
                  const idx = pages.findIndex((p) => p.pageNumber === zoomPage.pageNumber);
                  if (idx < pages.length - 1) setZoomPage(pages[idx + 1]);
                }}
                disabled={zoomPage.pageNumber >= pages.length}
                className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] disabled:opacity-30 border border-[var(--bd)] text-white flex items-center gap-1 cursor-pointer"
              >
                <span>Próxima Página</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
