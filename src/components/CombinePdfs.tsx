import React, { useState, useRef, useEffect } from 'react';
import { FileItem } from '../types';
import { 
  readFileItem, 
  combinePdfsAndImages, 
  formatBytes, 
  createImageUrlFromFileItem, 
  splitPdfIntoIndividualPages,
  extractPagesAsFileItems
} from '../lib/pdfUtils';
import { PdfPageSelectorModal, SelectedPdfPage } from './PdfPageSelectorModal';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { 
  Upload, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  FileText, 
  Image as ImageIcon, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ExternalLink,
  Combine as CombineIcon,
  CheckSquare,
  Square,
  Files,
  Split,
  Eye,
  Settings2,
  FolderArchive,
  Layers,
  Sparkles,
  Plus,
  FolderPlus,
  GripVertical
} from 'lucide-react';

export interface GeneratedPdfItem {
  id: string;
  fileName: string;
  url: string;
  bytes: Uint8Array;
  sizeBytes: number;
  pageCount: number;
  sourceFileCount: number;
  info: string;
}

type ExportMode = 'single' | 'individual' | 'batch_n';

/**
 * Recursively extracts all files from a DataTransfer object,
 * including subdirectories if a user drags and drops a folder.
 */
async function extractFilesFromDataTransfer(dataTransfer: DataTransfer): Promise<File[]> {
  const result: File[] = [];
  const items = dataTransfer.items;

  if (items && items.length > 0 && typeof (items[0] as any).webkitGetAsEntry === 'function') {
    const queue: any[] = [];
    for (let i = 0; i < items.length; i++) {
      const entry = (items[i] as any).webkitGetAsEntry?.();
      if (entry) queue.push(entry);
    }

    if (queue.length > 0) {
      const traverseEntry = async (entry: any) => {
        if (entry.isFile) {
          await new Promise<void>((resolve) => {
            entry.file(
              (f: File) => {
                result.push(f);
                resolve();
              },
              () => resolve()
            );
          });
        } else if (entry.isDirectory) {
          const reader = entry.createReader();
          await new Promise<void>((resolve) => {
            const readBatch = () => {
              reader.readEntries(
                async (entries: any[]) => {
                  if (!entries || entries.length === 0) {
                    resolve();
                  } else {
                    for (const sub of entries) {
                      await traverseEntry(sub);
                    }
                    readBatch();
                  }
                },
                () => resolve()
              );
            };
            readBatch();
          });
        }
      };

      for (const entry of queue) {
        await traverseEntry(entry);
      }

      if (result.length > 0) return result;
    }
  }

  // Fallback to standard files list
  if (dataTransfer.files && dataTransfer.files.length > 0) {
    for (let i = 0; i < dataTransfer.files.length; i++) {
      result.push(dataTransfer.files[i]);
    }
  }

  return result;
}

const SortableCombineRow: React.FC<{
  id: string;
  isSelected: boolean;
  children: (dragHandle: React.ReactNode) => React.ReactNode;
}> = ({ id, isSelected, children }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : undefined,
  };

  const handle = (
    <button
      type="button"
      {...attributes}
      {...listeners}
      title="Arraste para reordenar"
      aria-label="Arrastar para reordenar arquivo"
      className="p-1 rounded-lg text-[var(--mt)] hover:text-[var(--ac,#9270E8)] cursor-grab active:cursor-grabbing touch-none shrink-0"
    >
      <GripVertical className="w-4 h-4" />
    </button>
  );

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={`p-3 flex items-center justify-between gap-3 text-xs transition-colors ${
        isDragging
          ? 'bg-[var(--sf2)] shadow-xl ring-1 ring-[var(--ac,#9270E8)]'
          : isSelected
          ? 'bg-[var(--sf2)]/40 hover:bg-[var(--sf2)]'
          : 'opacity-60 hover:opacity-100 hover:bg-[var(--sf2)]/20'
      }`}
    >
      {children(handle)}
    </li>
  );
};

export const CombinePdfs: React.FC = () => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const handleFileDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setFiles((prev) => {
      const oldIndex = prev.findIndex((f) => f.id === active.id);
      const newIndex = prev.findIndex((f) => f.id === over.id);
      if (oldIndex < 0 || newIndex < 0) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
    setGeneratedPdfs([]);
    setActiveViewerId(null);
  };
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exportMode, setExportMode] = useState<ExportMode>('single');
  const [batchSize, setBatchSize] = useState<number>(2);
  const [imageMode, setImageMode] = useState<'a4' | 'orig'>('a4');
  const [baseFileName, setBaseFileName] = useState<string>('STALO_documentos');
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingText, setLoadingText] = useState<string>('Processando arquivos...');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});

  // Batch import progress state
  const [importing, setImporting] = useState<boolean>(false);
  const [importProgress, setImportProgress] = useState<{ current: number; total: number; fileName: string } | null>(null);
  
  // Results
  const [generatedPdfs, setGeneratedPdfs] = useState<GeneratedPdfItem[]>([]);
  const [activeViewerId, setActiveViewerId] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState<boolean>(false);
  const [downloadProgress, setDownloadProgress] = useState<string | null>(null);

  // Multipage inspection modal
  const [inspectFile, setInspectFile] = useState<FileItem | null>(null);

  // Dedicated file input refs for multi-selection
  const fileInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const pdfInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Generate thumbnail previews for added files
  useEffect(() => {
    let isMounted = true;
    const loadMissingThumbnails = async () => {
      for (const file of files) {
        if (!thumbnails[file.id]) {
          try {
            const url = await createImageUrlFromFileItem(file, 1);
            if (url && isMounted) {
              setThumbnails((prev) => ({ ...prev, [file.id]: url }));
            }
          } catch (err) {
            console.warn('Erro ao carregar miniatura do arquivo:', file.name, err);
          }
        }
      }
    };

    loadMissingThumbnails();
    return () => {
      isMounted = false;
    };
  }, [files]);

  // Handle batch reading of files with real-time progress and parallel chunking
  const handleFiles = async (fileList: FileList | File[]) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const filesArray = Array.from(fileList);
    setImporting(true);
    setImportProgress({ current: 0, total: filesArray.length, fileName: 'Iniciando leitura em lote...' });

    const added: FileItem[] = [];
    const errors: string[] = [];

    // Parallel chunking (5 files at a time) for blazing fast import of dozens of photos/PDFs
    const CHUNK_SIZE = 5;
    for (let i = 0; i < filesArray.length; i += CHUNK_SIZE) {
      const chunk = filesArray.slice(i, i + CHUNK_SIZE);
      setImportProgress({
        current: Math.min(i + chunk.length, filesArray.length),
        total: filesArray.length,
        fileName: chunk.map((c) => c.name).join(', '),
      });

      const chunkResults = await Promise.allSettled(
        chunk.map(async (file) => {
          return await readFileItem(file);
        })
      );

      chunkResults.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          added.push(res.value);
        } else {
          errors.push(chunk[idx].name);
        }
      });

      // Brief yield so the UI progress bar and animation update smoothly
      await new Promise((r) => setTimeout(r, 10));
    }

    if (errors.length > 0) {
      setErrorMsg(`Não foi possível processar ${errors.length} arquivo(s): ${errors.slice(0, 4).join(', ')}${errors.length > 4 ? '...' : ''}`);
    }

    if (added.length > 0) {
      setFiles((prev) => [...prev, ...added]);
      // Auto-select newly added files
      setSelectedIds((prev) => {
        const next = new Set(prev);
        added.forEach((f) => next.add(f.id));
        return next;
      });
      setGeneratedPdfs([]);
      setActiveViewerId(null);
    }

    setImporting(false);
    setImportProgress(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    setSelectedIds(new Set(files.map((f) => f.id)));
  };

  const deselectAll = () => {
    setSelectedIds(new Set());
  };

  const invertSelection = () => {
    setSelectedIds((prev) => {
      const next = new Set<string>();
      files.forEach((f) => {
        if (!prev.has(f.id)) next.add(f.id);
      });
      return next;
    });
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setFiles(copy);
    setGeneratedPdfs([]);
    setActiveViewerId(null);
  };

  const removeItem = (index: number) => {
    const removed = files[index];
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.delete(removed.id);
      return next;
    });
    setGeneratedPdfs([]);
    setActiveViewerId(null);
  };

  const clearAll = () => {
    setFiles([]);
    setSelectedIds(new Set());
    setGeneratedPdfs([]);
    setActiveViewerId(null);
    setErrorMsg(null);
  };

  // Split a multipage PDF into individual 1-page FileItems
  const handleSplitPdf = async (file: FileItem, index: number) => {
    if (file.kind !== 'pdf' || file.pages <= 1) return;
    setLoading(true);
    setLoadingText(`Separando ${file.pages} páginas de "${file.name}"...`);
    try {
      const splitItems = await splitPdfIntoIndividualPages(file);
      setFiles((prev) => {
        const copy = [...prev];
        copy.splice(index, 1, ...splitItems);
        return copy;
      });
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(file.id);
        splitItems.forEach((it) => next.add(it.id));
        return next;
      });
      setGeneratedPdfs([]);
      setActiveViewerId(null);
    } catch (err: any) {
      setErrorMsg(`Erro ao separar páginas: ${err.message || 'Falha no processamento'}`);
    } finally {
      setLoading(false);
    }
  };

  // Handle confirming pages selected in the inspect modal
  const handleConfirmInspectPages = async (selectedPages: SelectedPdfPage[]) => {
    if (!inspectFile || selectedPages.length === 0) {
      setInspectFile(null);
      return;
    }

    setLoading(true);
    setLoadingText(`Extraindo ${selectedPages.length} página(s) selecionada(s)...`);
    try {
      const pageNumbers = selectedPages.map((p) => p.pageNumber).sort((a, b) => a - b);
      const extracted = await extractPagesAsFileItems(inspectFile, pageNumbers);

      // Replace the original file in the list with the extracted items
      setFiles((prev) => {
        const idx = prev.findIndex((f) => f.id === inspectFile.id);
        if (idx === -1) return [...prev, ...extracted];
        const copy = [...prev];
        copy.splice(idx, 1, ...extracted);
        return copy;
      });

      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(inspectFile.id);
        extracted.forEach((it) => next.add(it.id));
        return next;
      });

      setGeneratedPdfs([]);
      setActiveViewerId(null);
    } catch (err: any) {
      setErrorMsg(`Erro ao extrair páginas: ${err.message || 'Falha'}`);
    } finally {
      setLoading(false);
      setInspectFile(null);
    }
  };

  // Selected files in list order
  const selectedFiles = files.filter((f) => selectedIds.has(f.id));
  const totalSelectedPages = selectedFiles.reduce((acc, f) => acc + f.pages, 0);

  // Primary Action: Process and generate PDFs according to chosen export mode
  const handleProcessExport = async () => {
    if (selectedFiles.length === 0) {
      setErrorMsg('Selecione pelo menos 1 arquivo para exportar.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    const cleanBaseName = (baseFileName || 'STALO_documentos').trim().replace(/[/\\?%*:|"<>]/g, '_');
    const results: GeneratedPdfItem[] = [];

    try {
      if (exportMode === 'single') {
        // Mode 1: Combine all selected into 1 single PDF
        setLoadingText(`Combinando ${selectedFiles.length} arquivos em 1 PDF...`);
        const res = await combinePdfsAndImages(selectedFiles, imageMode);
        const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const fileName = `${cleanBaseName}_${selectedFiles.length}_arquivos.pdf`;

        results.push({
          id: Math.random().toString(36).substring(2, 9),
          fileName,
          url,
          bytes: res.bytes,
          sizeBytes: res.bytes.byteLength,
          pageCount: res.pageCount,
          sourceFileCount: selectedFiles.length,
          info: res.info,
        });
      } else if (exportMode === 'individual') {
        // Mode 2: Export each selected file as its own individual PDF simultaneously
        setLoadingText(`Exportando ${selectedFiles.length} arquivos como PDFs individuais...`);
        for (let i = 0; i < selectedFiles.length; i++) {
          const item = selectedFiles[i];
          setLoadingText(`Gerando PDF ${i + 1} de ${selectedFiles.length}: "${item.name}"...`);
          const res = await combinePdfsAndImages([item], imageMode);
          const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);

          const rawName = item.name.replace(/\.[^/.]+$/, '').replace(/[/\\?%*:|"<>]/g, '_');
          const fileName = `${cleanBaseName}_${String(i + 1).padStart(2, '0')}_${rawName}.pdf`;

          results.push({
            id: Math.random().toString(36).substring(2, 9),
            fileName,
            url,
            bytes: res.bytes,
            sizeBytes: res.bytes.byteLength,
            pageCount: res.pageCount,
            sourceFileCount: 1,
            info: `PDF gerado a partir de ${item.name} (${res.pageCount} pág).`,
          });
        }
      } else if (exportMode === 'batch_n') {
        // Mode 3: Group every N files into separate PDFs simultaneously
        const groupSize = Math.max(1, batchSize);
        const chunks: FileItem[][] = [];
        for (let i = 0; i < selectedFiles.length; i += groupSize) {
          chunks.push(selectedFiles.slice(i, i + groupSize));
        }

        setLoadingText(`Gerando ${chunks.length} arquivos PDF (lotes de ${groupSize})...`);
        for (let c = 0; c < chunks.length; c++) {
          const chunk = chunks[c];
          setLoadingText(`Gerando Lote ${c + 1} de ${chunks.length} (${chunk.length} arquivos)...`);
          const res = await combinePdfsAndImages(chunk, imageMode);
          const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
          const url = URL.createObjectURL(blob);
          const fileName = `${cleanBaseName}_Lote_${c + 1}_(${chunk.length}_arquivos).pdf`;

          results.push({
            id: Math.random().toString(36).substring(2, 9),
            fileName,
            url,
            bytes: res.bytes,
            sizeBytes: res.bytes.byteLength,
            pageCount: res.pageCount,
            sourceFileCount: chunk.length,
            info: `Lote ${c + 1}: ${res.pageCount} página(s) gerada(s) a partir de ${chunk.length} arquivo(s).`,
          });
        }
      }

      setGeneratedPdfs(results);
      if (results.length > 0) {
        setActiveViewerId(results[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Falha ao processar e exportar os arquivos.');
    } finally {
      setLoading(false);
    }
  };

  // Batch download of all generated PDFs at the same time
  const handleDownloadAll = async () => {
    if (generatedPdfs.length === 0) return;
    setDownloadingAll(true);
    setDownloadProgress(`Iniciando download de ${generatedPdfs.length} PDFs...`);

    try {
      for (let i = 0; i < generatedPdfs.length; i++) {
        const item = generatedPdfs[i];
        setDownloadProgress(`Baixando (${i + 1}/${generatedPdfs.length}): ${item.fileName}`);

        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        // Safe delay to prevent browser download blocker
        if (i < generatedPdfs.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 350));
        }
      }
      setDownloadProgress(`Todos os ${generatedPdfs.length} PDFs foram baixados com sucesso!`);
      setTimeout(() => setDownloadProgress(null), 3000);
    } catch (err) {
      console.error('Erro no download múltiplo:', err);
      setErrorMsg('Ocorreu um problema ao baixar alguns arquivos.');
    } finally {
      setDownloadingAll(false);
    }
  };

  // Download a single generated PDF
  const handleDownloadSingle = (item: GeneratedPdfItem) => {
    const a = document.createElement('a');
    a.href = item.url;
    a.download = item.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const activeViewerPdf = generatedPdfs.find((p) => p.id === activeViewerId) || generatedPdfs[0] || null;
  const totalGeneratedPages = generatedPdfs.reduce((acc, p) => acc + p.pageCount, 0);
  const totalGeneratedBytes = generatedPdfs.reduce((acc, p) => acc + p.sizeBytes, 0);

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Hidden File Inputs for Multi-File Selection */}
      {/* 1. General multi-picker (Photos + PDFs) */}
      <input
        type="file"
        ref={fileInputRef}
        multiple
        accept="application/pdf,image/*,.pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tiff,.tif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      {/* 2. Photo gallery multi-picker */}
      <input
        type="file"
        ref={photoInputRef}
        multiple
        accept="image/*,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tiff,.tif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      {/* 3. PDF multi-picker */}
      <input
        type="file"
        ref={pdfInputRef}
        multiple
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      {/* 4. Folder batch picker */}
      <input
        type="file"
        ref={folderInputRef}
        multiple
        {...({ webkitdirectory: '', directory: '' } as any)}
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight flex items-center gap-2.5">
          <CombineIcon className="w-6 h-6 text-[#0067f4]" />
          <span>Combinar e Exportar PDFs</span>
        </h1>
        <p className="text-sm text-[#8b93a4] mt-1 leading-relaxed">
          Importe várias fotos e PDFs de uma única vez (sem precisar colocar 1 por 1) e combine ou exporte quantos PDFs você quiser ao mesmo tempo.
        </p>
      </div>

      <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-5 md:p-6 space-y-6">
        {/* Upload Drop Zone with Multiple Batch Import Options */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setIsDragging(false);
            const dropped = await extractFilesFromDataTransfer(e.dataTransfer);
            if (dropped.length > 0) handleFiles(dropped);
          }}
          className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center transition-all ${
            isDragging
              ? 'border-[#0067f4] bg-[#001b4a]/60 text-white scale-[1.005]'
              : 'border-[var(--bd)] bg-[#0B1930]/40 text-[var(--mt)] hover:border-[#0067f4]/60'
          }`}
        >
          <div className="flex flex-col items-center gap-3">
            <div className="p-3.5 rounded-full bg-[#181c24] border border-[#282d3a] text-[#0067f4] shadow-sm">
              <Upload className="w-6 h-6" />
            </div>

            <div>
              <p className="font-bold text-base text-[var(--tx)]">
                Arraste várias fotos e PDFs aqui ou selecione em lote
              </p>
              <p className="text-xs text-[var(--mt)] mt-1 max-w-md mx-auto">
                Você pode importar dezenas de arquivos de uma única vez. Suporta PDFs multipáginas e imagens (JPG, PNG, TIFF, BMP, WebP).
              </p>
            </div>

            {/* Quick Batch Upload Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] text-white font-semibold text-xs flex items-center gap-2 shadow-[0_0_15px_rgba(0,103,244,0.3)] transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Selecionar Vários Arquivos (Fotos ou PDFs)</span>
              </button>

              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="px-3.5 py-2.5 rounded-xl bg-[var(--sf2)] hover:bg-[#0067f4]/20 hover:text-white border border-[var(--bd)] text-[var(--tx)] font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
                title="Abre a galeria para selecionar várias fotos de uma vez só"
              >
                <ImageIcon className="w-4 h-4 text-sky-400" />
                <span>Várias Fotos da Galeria</span>
              </button>

              <button
                type="button"
                onClick={() => pdfInputRef.current?.click()}
                className="px-3.5 py-2.5 rounded-xl bg-[var(--sf2)] hover:bg-[#0067f4]/20 hover:text-white border border-[var(--bd)] text-[var(--tx)] font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
                title="Selecionar múltiplos documentos PDF de uma vez"
              >
                <FileText className="w-4 h-4 text-rose-400" />
                <span>Vários PDFs de Uma Vez</span>
              </button>

              <button
                type="button"
                onClick={() => folderInputRef.current?.click()}
                className="px-3.5 py-2.5 rounded-xl bg-[var(--sf2)] hover:bg-[#0067f4]/20 hover:text-white border border-[var(--bd)] text-[var(--tx)] font-medium text-xs flex items-center gap-2 transition-all cursor-pointer"
                title="Selecionar uma pasta inteira no computador com fotos e PDFs"
              >
                <FolderPlus className="w-4 h-4 text-amber-400" />
                <span>Importar Pasta Inteira</span>
              </button>
            </div>
          </div>
        </div>

        {/* Real-time Import Progress Bar */}
        {importing && importProgress && (
          <div className="p-4 rounded-xl bg-[#001b4a] border border-[#0067f4] text-white space-y-2.5 animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="flex items-center gap-2 text-sky-300">
                <Loader2 className="w-4 h-4 animate-spin text-[#0067f4]" />
                <span>Importando {importProgress.total} arquivo(s) de uma única vez...</span>
              </span>
              <span className="font-mono text-xs text-[var(--mt)]">
                {importProgress.current} / {importProgress.total} ({Math.round((importProgress.current / Math.max(1, importProgress.total)) * 100)}%)
              </span>
            </div>
            {/* Progress bar track */}
            <div className="w-full h-2.5 rounded-full bg-black/50 overflow-hidden border border-white/10">
              <div 
                className="h-full bg-gradient-to-r from-[#0067f4] to-cyan-400 transition-all duration-150"
                style={{ width: `${Math.round((importProgress.current / Math.max(1, importProgress.total)) * 100)}%` }}
              />
            </div>
            <p className="text-[11px] text-[var(--mt)] truncate font-mono">
              Processando: {importProgress.fileName}
            </p>
          </div>
        )}

        {/* File List Section with Selection & Thumbnails */}
        {files.length > 0 && (
          <div className="space-y-3.5">
            {/* Selection & Add More Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-[var(--sf2)]/60 border border-[var(--bd)] p-3 rounded-xl">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-semibold text-[var(--tx)]">
                  {selectedFiles.length} de {files.length} arquivos selecionados (~{totalSelectedPages} páginas)
                </span>
                <div className="flex items-center gap-1 border-l border-[var(--bd)] pl-2.5">
                  <button
                    onClick={selectAll}
                    className="px-2 py-1 rounded bg-[var(--sf3)] hover:bg-[#0067f4]/20 hover:text-white text-[var(--tx)] font-medium transition-colors"
                  >
                    Marcar Todos
                  </button>
                  <button
                    onClick={deselectAll}
                    className="px-2 py-1 rounded bg-[var(--sf3)] hover:bg-rose-500/20 hover:text-rose-300 text-[var(--tx)] font-medium transition-colors"
                  >
                    Desmarcar
                  </button>
                  <button
                    onClick={invertSelection}
                    className="px-2 py-1 rounded bg-[var(--sf3)] hover:bg-[var(--bd)] text-[var(--tx)] font-medium transition-colors"
                  >
                    Inverter
                  </button>
                </div>
              </div>

              {/* Add more in batch and Clear */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-2.5 py-1.5 rounded-lg bg-[#0067f4] hover:bg-[#1b65f7] text-white font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                    title="Adicionar mais fotos ou PDFs em lote"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Arquivos</span>
                  </button>
                  <button
                    onClick={() => photoInputRef.current?.click()}
                    className="px-2 py-1.5 rounded-lg bg-[var(--sf3)] hover:bg-[#0067f4]/20 text-[var(--tx)] font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer"
                    title="Adicionar mais fotos da galeria"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                    <span>+ Fotos</span>
                  </button>
                  <button
                    onClick={() => pdfInputRef.current?.click()}
                    className="px-2 py-1.5 rounded-lg bg-[var(--sf3)] hover:bg-[#0067f4]/20 text-[var(--tx)] font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer"
                    title="Adicionar mais PDFs"
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-400" />
                    <span>+ PDFs</span>
                  </button>
                  <button
                    onClick={() => folderInputRef.current?.click()}
                    className="px-2 py-1.5 rounded-lg bg-[var(--sf3)] hover:bg-[#0067f4]/20 text-[var(--tx)] font-medium text-xs flex items-center gap-1 transition-colors cursor-pointer"
                    title="Importar mais arquivos de uma pasta"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-amber-400" />
                    <span>+ Pasta</span>
                  </button>
                </div>

                <button
                  onClick={clearAll}
                  className="text-rose-400 hover:text-rose-300 font-medium transition-colors flex items-center gap-1 pl-2 border-l border-[var(--bd)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>
              </div>
            </div>

            {/* Sortable List of Files (@dnd-kit) */}
            <DndContext
              sensors={dndSensors}
              collisionDetection={closestCenter}
              onDragEnd={handleFileDragEnd}
            >
              <SortableContext items={files.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                <ul className="divide-y divide-[var(--bd)] border border-[var(--bd)] rounded-xl overflow-hidden bg-[var(--bg)] max-h-[500px] overflow-y-auto">
                  {files.map((file, idx) => {
                    const isSelected = selectedIds.has(file.id);
                    const thumb = thumbnails[file.id];

                    return (
                      <SortableCombineRow key={file.id} id={file.id} isSelected={isSelected}>
                        {(dragHandle) => (
                          <>
                            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                              {dragHandle}
                              {/* Checkbox */}
                              <button
                                onClick={() => toggleSelect(file.id)}
                                className="text-[var(--mt)] hover:text-[#0067f4] transition-colors shrink-0 cursor-pointer"
                                title={isSelected ? 'Desmarcar arquivo' : 'Selecionar arquivo'}
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-[#0067f4]" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>

                              {/* Numbering */}
                              <span className="text-xs font-bold text-[var(--mt)] w-5 text-right shrink-0 font-mono">
                                {idx + 1}.
                              </span>

                              {/* Miniature Thumbnail */}
                              <div className="w-10 h-12 rounded border border-[var(--bd)] bg-black/40 overflow-hidden flex items-center justify-center shrink-0" data-glass-skip="">
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={file.name}
                                    data-glass-skip=""
                                    className="w-full h-full object-contain"
                                  />
                                ) : file.kind === 'pdf' ? (
                                  <FileText className="w-5 h-5 text-rose-400" />
                                ) : (
                                  <ImageIcon className="w-5 h-5 text-sky-400" />
                                )}
                              </div>

                              {/* Name & Details */}
                              <div className="min-w-0 flex flex-col gap-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-[var(--tx)] truncate max-w-[160px] sm:max-w-xs md:max-w-md" title={file.name}>
                                    {file.name}
                                  </span>
                                  <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-[var(--sf3)] text-[var(--mt)] border border-[var(--bd)] shrink-0">
                                    {file.format || file.kind}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-[var(--mt)] font-mono">
                                  <span>{file.kind === 'pdf' ? `${file.pages} pág(s)` : 'imagem'}</span>
                                  {file.sizeBytes ? <span>• {formatBytes(file.sizeBytes)}</span> : null}
                                </div>
                              </div>
                            </div>

                            {/* Action buttons on the right */}
                            <div className="flex items-center gap-1.5 shrink-0">
                              {/* Multipage inspect / split tools */}
                              {file.kind === 'pdf' && file.pages > 1 && (
                                <>
                                  <button
                                    onClick={() => setInspectFile(file)}
                                    className="px-2 py-1 rounded bg-[var(--sf2)] hover:bg-[#0067f4]/20 hover:text-white border border-[var(--bd)] text-[var(--tx)] flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer"
                                    title="Inspecionar e selecionar páginas específicas"
                                  >
                                    <Eye className="w-3.5 h-3.5 text-[#0067f4]" />
                                    <span className="hidden sm:inline">Páginas</span>
                                  </button>
                                  <button
                                    onClick={() => handleSplitPdf(file, idx)}
                                    className="px-2 py-1 rounded bg-[var(--sf2)] hover:bg-indigo-500/20 hover:text-indigo-300 border border-[var(--bd)] text-[var(--tx)] flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer"
                                    title="Separar cada página deste PDF em arquivos independentes"
                                  >
                                    <Split className="w-3.5 h-3.5 text-indigo-400" />
                                    <span className="hidden sm:inline">Dividir</span>
                                  </button>
                                </>
                              )}

                              {/* Reorder Buttons */}
                              <button
                                onClick={() => moveItem(idx, -1)}
                                disabled={idx === 0}
                                title="Mover para cima"
                                className="p-1.5 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] disabled:opacity-20 disabled:cursor-not-allowed text-[var(--tx)] transition-colors cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => moveItem(idx, 1)}
                                disabled={idx === files.length - 1}
                                title="Mover para baixo"
                                className="p-1.5 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] disabled:opacity-20 disabled:cursor-not-allowed text-[var(--tx)] transition-colors cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => removeItem(idx)}
                                title="Remover arquivo"
                                className="p-1.5 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-rose-500 hover:bg-rose-500/10 text-rose-400 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </SortableCombineRow>
                    );
                  })}
                </ul>
              </SortableContext>
            </DndContext>
          </div>
        )}

        {/* Export Configuration Card: "Exportar quantos PDFs quiser" */}
        <div className="bg-[var(--sf2)]/50 border border-[var(--bd)] rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-white font-semibold text-sm pb-2 border-b border-[var(--bd)]">
            <Settings2 className="w-4 h-4 text-[#0067f4]" />
            <span>Como você deseja exportar os PDFs?</span>
          </div>

          {/* Mode Selector Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              onClick={() => setExportMode('single')}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                exportMode === 'single'
                  ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-sm ring-1 ring-[#0067f4]'
                  : 'bg-[var(--bg)] border-[var(--bd)] text-[var(--mt)] hover:text-white hover:border-[var(--bd)]'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-xs text-white mb-1">
                <CombineIcon className="w-4 h-4 text-[#0067f4]" />
                <span>1 PDF Único</span>
              </div>
              <p className="text-[11px] text-[var(--mt)] leading-tight">
                Junta todos os {selectedFiles.length} arquivos selecionados em um arquivo PDF sequencial.
              </p>
            </button>

            <button
              onClick={() => setExportMode('individual')}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                exportMode === 'individual'
                  ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-sm ring-1 ring-[#0067f4]'
                  : 'bg-[var(--bg)] border-[var(--bd)] text-[var(--mt)] hover:text-white hover:border-[var(--bd)]'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-xs text-white mb-1">
                <Files className="w-4 h-4 text-emerald-400" />
                <span>PDFs Individuais</span>
              </div>
              <p className="text-[11px] text-[var(--mt)] leading-tight">
                Exporta cada arquivo selecionado como seu próprio PDF independente ao mesmo tempo ({selectedFiles.length} PDFs).
              </p>
            </button>

            <button
              onClick={() => setExportMode('batch_n')}
              className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                exportMode === 'batch_n'
                  ? 'bg-[#001b4a] border-[#0067f4] text-white shadow-sm ring-1 ring-[#0067f4]'
                  : 'bg-[var(--bg)] border-[var(--bd)] text-[var(--mt)] hover:text-white hover:border-[var(--bd)]'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-xs text-white mb-1">
                <FolderArchive className="w-4 h-4 text-sky-400" />
                <span>Em Lotes (Dividir)</span>
              </div>
              <p className="text-[11px] text-[var(--mt)] leading-tight">
                Gera múltiplos PDFs agrupando a cada N arquivos (ex: de 2 em 2, de 3 em 3).
              </p>
            </button>
          </div>

          {/* Conditional Options per Mode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 pt-2">
            {/* Base File Name */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--mt)]">
                Nome Base dos Arquivos
              </label>
              <input
                type="text"
                value={baseFileName}
                onChange={(e) => setBaseFileName(e.target.value)}
                placeholder="STALO_documentos"
                className="w-full bg-[var(--bg)] text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl px-3 py-2"
              />
            </div>

            {/* Batch Size (only when batch_n is active) */}
            {exportMode === 'batch_n' && (
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-[var(--mt)]">
                  Arquivos por PDF (Lote)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max={Math.max(1, selectedFiles.length)}
                    value={batchSize}
                    onChange={(e) => setBatchSize(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-[var(--bg)] text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl px-3 py-2"
                  />
                  <span className="text-[11px] text-[var(--mt)] shrink-0 font-mono">
                    =&gt; {Math.ceil(selectedFiles.length / Math.max(1, batchSize))} PDF(s)
                  </span>
                </div>
              </div>
            )}

            {/* Image Mode */}
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--mt)]">
                Ajuste para Imagens (TIFF, BMP, JPG, PNG)
              </label>
              <select
                value={imageMode}
                onChange={(e) => setImageMode(e.target.value as 'a4' | 'orig')}
                className="w-full bg-[var(--bg)] text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl px-3 py-2"
              >
                <option value="a4">Ajustar em Folha A4 (margem 10 mm)</option>
                <option value="orig">Tamanho original da imagem (1:1)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Error notification */}
        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 p-3 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Action Button: Process & Generate */}
        <div>
          <button
            onClick={handleProcessExport}
            disabled={selectedFiles.length === 0 || loading || importing}
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-sm text-white flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,103,244,0.3)] hover:shadow-[0_0_25px_rgba(0,103,244,0.5)] cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{loadingText}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>
                  {exportMode === 'single' && `Combinar em 1 PDF (${selectedFiles.length} arquivos selecionados)`}
                  {exportMode === 'individual' && `Exportar ${selectedFiles.length} PDFs Individuais ao Mesmo Tempo`}
                  {exportMode === 'batch_n' && `Exportar ${Math.ceil(selectedFiles.length / Math.max(1, batchSize))} PDFs em Lotes ao Mesmo Tempo`}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Generated Results & Multi-Download Panel */}
      {generatedPdfs.length > 0 && (
        <div className="bg-[var(--sf)] border border-emerald-500/30 rounded-2xl p-5 md:p-6 space-y-5 animate-in fade-in duration-200">
          {/* Header with Multi-Download CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--bd)]">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>
                  {generatedPdfs.length === 1 
                    ? '1 arquivo PDF gerado com sucesso!' 
                    : `${generatedPdfs.length} arquivos PDF gerados com sucesso ao mesmo tempo!`}
                </span>
              </div>
              <p className="text-xs text-[var(--mt)]">
                Total de {totalGeneratedPages} página(s) • {formatBytes(totalGeneratedBytes)} no total
              </p>
            </div>

            {/* Main Batch Download Button */}
            <div className="flex items-center gap-2 flex-wrap">
              {generatedPdfs.length > 1 && (
                <button
                  onClick={handleDownloadAll}
                  disabled={downloadingAll}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-bold text-white flex items-center gap-2 transition-all shadow-[0_0_16px_rgba(16,185,129,0.3)] cursor-pointer"
                  title="Baixar todos os arquivos PDF gerados simultaneamente"
                >
                  {downloadingAll ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{downloadProgress || 'Baixando...'}</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>Baixar Todos os {generatedPdfs.length} PDFs ao Mesmo Tempo</span>
                    </>
                  )}
                </button>
              )}

              {activeViewerPdf && (
                <a
                  href={activeViewerPdf.url}
                  download={activeViewerPdf.fileName}
                  className="px-4 py-2.5 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] text-xs font-bold text-white flex items-center gap-2 transition-all shadow-md"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar "{activeViewerPdf.fileName.substring(0, 20)}..."</span>
                </a>
              )}
            </div>
          </div>

          {/* List of Generated PDFs Cards */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--mt)]">
              Arquivos PDF Prontos para Download ({generatedPdfs.length}):
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {generatedPdfs.map((pdf, idx) => {
                const isActive = activeViewerPdf?.id === pdf.id;

                return (
                  <div
                    key={pdf.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all ${
                      isActive
                        ? 'bg-[#001b4a]/70 border-[#0067f4] ring-1 ring-[#0067f4]/60'
                        : 'bg-[var(--bg)] border-[var(--bd)] hover:bg-[var(--sf2)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-lg bg-[#0067f4]/10 border border-[#0067f4]/20 text-[#0067f4] shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--tx)] truncate" title={pdf.fileName}>
                          {idx + 1}. {pdf.fileName}
                        </p>
                        <p className="text-[11px] text-[var(--mt)] font-mono">
                          {pdf.pageCount} pág(s) • {formatBytes(pdf.sizeBytes)}
                          {pdf.sourceFileCount > 1 ? ` • ${pdf.sourceFileCount} arquivos mesclados` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setActiveViewerId(pdf.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#0067f4] text-white border-[#0067f4]'
                            : 'bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[var(--tx)] border-[var(--bd)]'
                        }`}
                        title="Visualizar este PDF no leitor abaixo"
                      >
                        Visualizar
                      </button>
                      <button
                        onClick={() => handleDownloadSingle(pdf)}
                        className="p-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[#0067f4]/20 hover:text-white border border-[var(--bd)] text-[var(--tx)] transition-colors cursor-pointer"
                        title="Baixar este PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Embedded PDF Viewer for Selected Item */}
          {activeViewerPdf && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs text-[var(--mt)]">
                <span className="font-medium text-[var(--tx)]">
                  Visualizando: <span className="text-[#0067f4]">{activeViewerPdf.fileName}</span>
                </span>
                <a
                  href={activeViewerPdf.url}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors flex items-center gap-1 text-[11px]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir em aba cheia</span>
                </a>
              </div>
              <div className="rounded-xl overflow-hidden border border-[var(--bd)] bg-[#0B1930]/60">
                <iframe
                  src={activeViewerPdf.url}
                  title={activeViewerPdf.fileName}
                  className="w-full h-[520px] border-0"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Multipage PDF Inspection & Page Selection Modal */}
      <PdfPageSelectorModal
        isOpen={!!inspectFile}
        fileItem={inspectFile}
        onClose={() => setInspectFile(null)}
        onConfirm={handleConfirmInspectPages}
        title={`Páginas de: ${inspectFile?.name || ''}`}
        subtitle="Selecione quais páginas você deseja manter ou desmarque as que não quer incluir."
        confirmLabel="Extrair Páginas Selecionadas para a Lista"
        mode="multiple"
      />
    </div>
  );
};
