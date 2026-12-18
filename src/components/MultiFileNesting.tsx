import React, { useState, useRef, useMemo } from 'react';
import { FileItem } from '../types';
import { readFileItem, createImageUrlFromFileItem, formatBytes } from '../lib/pdfUtils';
import { 
  calculateNesting, 
  generateNestingPdf, 
  NestingItemInput, 
  NestingResult 
} from '../lib/nestingUtils';
import { PdfPageSelectorModal, SelectedPdfPage } from './PdfPageSelectorModal';
import { ZoomablePreview } from './ui/ZoomablePreview';
import { 
  Maximize2, 
  Upload, 
  Plus, 
  Trash2, 
  Copy, 
  Download, 
  FileText, 
  FileImage, 
  ExternalLink, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  RotateCw, 
  Lock, 
  Unlock, 
  Layers, 
  Sparkles,
  Scissors
} from 'lucide-react';

interface SheetPresetCm {
  id: string;
  name: string;
  widthCm: number;
  heightCm: number;
  category: string;
}

const SHEET_PRESETS_CM: SheetPresetCm[] = [
  { id: 'chapa_100x70', name: 'Chapa 100 × 70 cm (Padrão Offset / Acrílico)', widthCm: 100, heightCm: 70, category: 'Chapas' },
  { id: 'chapa_120x200', name: 'Chapa 120 × 200 cm (ACM / MDF / Alucobond)', widthCm: 120, heightCm: 200, category: 'Chapas' },
  { id: 'chapa_100x150', name: 'Chapa 100 × 150 cm (PS / PVC Expandido)', widthCm: 100, heightCm: 150, category: 'Chapas' },
  { id: 'rolo_100', name: 'Bobina / Rolo 100 cm (100 × 100 cm)', widthCm: 100, heightCm: 100, category: 'Bobinas' },
  { id: 'rolo_150', name: 'Bobina de Lona 150 cm (150 × 200 cm)', widthCm: 150, heightCm: 200, category: 'Bobinas' },
  { id: 'folha_sra3', name: 'Folha SRA3 (32 × 45 cm) - Gráfica Rápida', widthCm: 32, heightCm: 45, category: 'Folhas' },
  { id: 'folha_a3', name: 'Folha A3 (29.7 × 42 cm)', widthCm: 29.7, heightCm: 42, category: 'Folhas' },
  { id: 'folha_a4', name: 'Folha A4 (21 × 29.7 cm)', widthCm: 21, heightCm: 29.7, category: 'Folhas' },
  { id: 'custom', name: 'Personalizado (digitar em cm)', widthCm: 100, heightCm: 70, category: 'Personalizado' },
];

interface NestingItemState extends NestingItemInput {
  aspectRatio: number;
  lockRatio: boolean;
}

export const MultiFileNesting: React.FC = () => {
  // Sheet dimensions in CENTIMETERS
  const [selectedPresetId, setSelectedPresetId] = useState<string>('chapa_100x70');
  const [sheetWidthCm, setSheetWidthCm] = useState<number>(100);
  const [sheetHeightCm, setSheetHeightCm] = useState<number>(70);
  const [marginCm, setMarginCm] = useState<number>(1);
  const [spacingCm, setSpacingCm] = useState<number>(0.5);
  const [allowRotation, setAllowRotation] = useState<boolean>(true);

  // Items to nest
  const [items, setItems] = useState<NestingItemState[]>([
    {
      id: 'demo-1',
      name: 'Banner Promocional',
      widthCm: 40,
      heightCm: 30,
      quantity: 2,
      aspectRatio: 40 / 30,
      lockRatio: true,
      color: '#0067f4',
    },
    {
      id: 'demo-2',
      name: 'Adesivo de Vitrine',
      widthCm: 25,
      heightCm: 25,
      quantity: 4,
      aspectRatio: 1,
      lockRatio: true,
      color: '#10b981',
    },
    {
      id: 'demo-3',
      name: 'Placa de Sinalização',
      widthCm: 35,
      heightCm: 15,
      quantity: 3,
      aspectRatio: 35 / 15,
      lockRatio: true,
      color: '#f59e0b',
    },
  ]);

  // Selected sheet tab for preview
  const [activeSheetIndex, setActiveSheetIndex] = useState<number>(1);

  // File upload state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // PDF Generation State
  const [generatingPdf, setGeneratingPdf] = useState<boolean>(false);
  const [exportResult, setExportResult] = useState<{
    url: string;
    fileName: string;
    sizeBytes: number;
    info: string;
  } | null>(null);

  // Apply preset selection
  const handlePresetChange = (id: string) => {
    setSelectedPresetId(id);
    const p = SHEET_PRESETS_CM.find((x) => x.id === id);
    if (p && id !== 'custom') {
      setSheetWidthCm(p.widthCm);
      setSheetHeightCm(p.heightCm);
      setExportResult(null);
    }
  };

  // PDF Page Selection Modal state
  const [pendingPdfFile, setPendingPdfFile] = useState<FileItem | null>(null);

  // Confirm pages from PDF selector modal
  const handleConfirmPdfPages = (selectedPages: SelectedPdfPage[]) => {
    const cleanName = pendingPdfFile?.name.replace(/\.[^/.]+$/, '') || 'Página';
    const newItems: NestingItemState[] = selectedPages.map((sp) => ({
      id: Math.random().toString(36).substring(2, 9),
      name: `${cleanName} — Pág ${sp.pageNumber}`,
      file: sp.file,
      previewUrl: sp.dataUrl,
      widthCm: 21,
      heightCm: 29.7,
      quantity: 1,
      aspectRatio: 21 / 29.7,
      lockRatio: true,
    }));
    setItems((prev) => [...prev, ...newItems]);
    setExportResult(null);
    setPendingPdfFile(null);
  };

  // Add multiple uploaded files
  const handleFilesUpload = async (fileList: FileList | File[]) => {
    setUploadError(null);
    const newItems: NestingItemState[] = [];
    const errors: string[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      try {
        const item = await readFileItem(file);

        if (item.kind === 'pdf') {
          // Open PDF Page Selector Modal so the user can inspect ALL pages before confirming!
          setPendingPdfFile(item);
          continue;
        }

        let previewUrl: string | undefined = undefined;
        let defaultW = 20;
        let defaultH = 20;

        const url = await createImageUrlFromFileItem(item);
        if (url) {
          previewUrl = url;
          // Detect natural dimensions
          const img = new Image();
          await new Promise<void>((resolve) => {
            img.onload = () => {
              if (img.naturalWidth && img.naturalHeight) {
                const ratio = img.naturalWidth / img.naturalHeight;
                defaultW = 30;
                defaultH = Math.round((30 / ratio) * 10) / 10;
              }
              resolve();
            };
            img.onerror = () => resolve();
            img.src = url;
          });
        }

        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        newItems.push({
          id: Math.random().toString(36).substring(2, 9),
          name: cleanName,
          file: item,
          previewUrl,
          widthCm: defaultW,
          heightCm: defaultH,
          quantity: 1,
          aspectRatio: defaultW / defaultH,
          lockRatio: true,
        });
      } catch (err: any) {
        errors.push(file.name);
      }
    }

    if (errors.length > 0) {
      setUploadError(`Erro ao ler arquivo(s): ${errors.join(', ')}`);
    }

    if (newItems.length > 0) {
      setItems((prev) => [...prev, ...newItems]);
      setExportResult(null);
    }
  };

  // Add a manual blank item
  const handleAddManualItem = () => {
    const defaultW = 20;
    const defaultH = 30;
    const newItem: NestingItemState = {
      id: Math.random().toString(36).substring(2, 9),
      name: `Peça Personalizada ${items.length + 1}`,
      widthCm: defaultW,
      heightCm: defaultH,
      quantity: 1,
      aspectRatio: defaultW / defaultH,
      lockRatio: true,
    };
    setItems((prev) => [...prev, newItem]);
    setExportResult(null);
  };

  // Update item field
  const updateItem = (id: string, updates: Partial<NestingItemState>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...updates };

        // Handle proportional sizing if locked
        if (updates.widthCm !== undefined && item.lockRatio && item.aspectRatio > 0) {
          merged.heightCm = Math.round((updates.widthCm / item.aspectRatio) * 10) / 10;
        } else if (updates.heightCm !== undefined && item.lockRatio && item.aspectRatio > 0) {
          merged.widthCm = Math.round((updates.heightCm * item.aspectRatio) * 10) / 10;
        }

        // Recalculate aspect ratio if unlocked
        if (!item.lockRatio && merged.widthCm > 0 && merged.heightCm > 0) {
          merged.aspectRatio = merged.widthCm / merged.heightCm;
        }

        return merged;
      })
    );
    setExportResult(null);
  };

  // Duplicate item
  const duplicateItem = (id: string) => {
    const found = items.find((x) => x.id === id);
    if (found) {
      const copy: NestingItemState = {
        ...found,
        id: Math.random().toString(36).substring(2, 9),
        name: `${found.name} (cópia)`,
      };
      setItems((prev) => [...prev, copy]);
      setExportResult(null);
    }
  };

  // Remove item
  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
    setExportResult(null);
  };

  // Clear all items
  const clearAllItems = () => {
    setItems([]);
    setExportResult(null);
  };

  // Reactive Nesting Calculation
  const nestingResult: NestingResult = useMemo(() => {
    return calculateNesting({
      sheetWidthCm,
      sheetHeightCm,
      marginCm,
      spacingCm,
      allowRotation,
      items,
    });
  }, [sheetWidthCm, sheetHeightCm, marginCm, spacingCm, allowRotation, items]);

  // Active sheet to render
  const currentSheet = nestingResult.sheets.find((s) => s.sheetIndex === activeSheetIndex) || nestingResult.sheets[0];

  // SVG dimensions for diagram
  const svgMaxDim = 460;
  const svgScale = Math.min(svgMaxDim / sheetWidthCm, svgMaxDim / sheetHeightCm);
  const svgW = sheetWidthCm * svgScale;
  const svgH = sheetHeightCm * svgScale;

  // Generate Nesting Production PDF
  const handleGeneratePdf = async () => {
    if (nestingResult.sheets.length === 0 || nestingResult.totalItemsPlaced === 0) return;
    setGeneratingPdf(true);
    try {
      const bytes = await generateNestingPdf({
        result: nestingResult,
        sheetWidthCm,
        sheetHeightCm,
        jobTitle: `Aproveitamento Multi-Arquivos (${sheetWidthCm}x${sheetHeightCm} cm)`,
      });

      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const fileName = `STALO_Aproveitamento_${sheetWidthCm}x${sheetHeightCm}cm_${nestingResult.sheets.length}chapas.pdf`;

      setExportResult({
        url,
        fileName,
        sizeBytes: bytes.byteLength,
        info: `${nestingResult.totalItemsPlaced} peças montadas com sucesso em ${nestingResult.sheets.length} chapa(s) com ${nestingResult.overallUtilizationPercent}% de aproveitamento!`,
      });
    } catch (err: any) {
      setUploadError('Erro ao gerar PDF de aproveitamento: ' + (err?.message || 'falha inesperada'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight flex items-center gap-2">
          <Maximize2 className="w-6 h-6 text-[#0067f4]" />
          <span>Aproveitamento Multi-Arquivos (Nesting 2D)</span>
        </h1>
        <p className="text-sm text-[#8b93a4] mt-1">
          Defina as medidas da sua chapa, folha ou bobina em <strong>centímetros (cm)</strong>, adicione múltiplos arquivos com suas medidas e tiragens, e o algoritmo organiza o <strong>melhor aproveitamento de espaço</strong> para reduzir perdas de material.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Sheet Configuration & Files List */}
        <div className="lg:col-span-5 space-y-5">
          {/* Card 1: Sheet Dimensions in CM */}
          <div className="bg-[var(--sf)] border border-[#0067f4]/40 rounded-2xl p-4 md:p-5 space-y-4 shadow-md">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#0067f4]" />
                <span>1. Tamanho da Chapa / Bobina (cm)</span>
              </label>
              <span className="text-[10px] text-sky-400 font-bold bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/20">
                Medidas em cm
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] text-[var(--mt)] font-medium">Formato / Preset da Chapa</label>
              <select
                value={selectedPresetId}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
              >
                {SHEET_PRESETS_CM.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-white">Largura da Chapa (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="5"
                  max="1000"
                  value={sheetWidthCm}
                  onChange={(e) => {
                    setSheetWidthCm(Math.max(1, Number(e.target.value)));
                    setSelectedPresetId('custom');
                    setExportResult(null);
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-sm font-bold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-white">Altura / Comprimento (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="5"
                  max="5000"
                  value={sheetHeightCm}
                  onChange={(e) => {
                    setSheetHeightCm(Math.max(1, Number(e.target.value)));
                    setSelectedPresetId('custom');
                    setExportResult(null);
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-sm font-bold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[var(--bd)]">
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--mt)] font-medium">Espaço entre peças (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={spacingCm}
                  onChange={(e) => {
                    setSpacingCm(Math.max(0, Number(e.target.value)));
                    setExportResult(null);
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[var(--mt)] font-medium">Margem da borda (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="20"
                  value={marginCm}
                  onChange={(e) => {
                    setMarginCm(Math.max(0, Number(e.target.value)));
                    setExportResult(null);
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--tx)] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={allowRotation}
                onChange={(e) => {
                  setAllowRotation(e.target.checked);
                  setExportResult(null);
                }}
                className="rounded bg-[#0B1930] border-[var(--bd)] text-[#0067f4] focus:ring-0 w-4 h-4 cursor-pointer"
              />
              <span className="flex items-center gap-1.5 text-white">
                <RotateCw className="w-3.5 h-3.5 text-[#0067f4]" />
                Permitir girar arquivos em 90° para economizar espaço
              </span>
            </label>
          </div>

          {/* Card 2: Upload Multiple Files & Items List */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-[#0067f4]" />
                <span>2. Arquivos para Encaixar ({items.length})</span>
              </label>
              {items.length > 0 && (
                <button
                  onClick={clearAllItems}
                  className="text-[11px] text-rose-400 hover:text-rose-300 font-medium"
                >
                  Limpar lista
                </button>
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
              className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[#0067f4] bg-[#001b4a]/60 text-white'
                  : 'border-[var(--bd)] hover:border-[#0067f4] bg-[#0B1930]/60 text-[var(--mt)] hover:text-white'
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                multiple
                accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tiff,.tif,application/pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) handleFilesUpload(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="flex flex-col items-center gap-1">
                <Upload className="w-5 h-5 text-[#0067f4]" />
                <p className="font-semibold text-xs text-white">
                  Arraste múltiplos arquivos aqui ou clique para selecionar
                </p>
                <p className="text-[10px] text-[#8b93a4]">
                  PDFs, Imagens, TIFF, BMP (você pode ajustar as medidas de cada um abaixo)
                </p>
              </div>
            </div>

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Add manual item button */}
            <button
              onClick={handleAddManualItem}
              className="w-full py-2 px-3 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-[var(--tx)] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-[#0067f4]" />
              <span>Adicionar Peça com Medida Manual (sem arquivo)</span>
            </button>

            {/* Items list */}
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {items.map((item, index) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-[#0B1930]/90 border border-[var(--bd)] hover:border-[#0067f4]/40 transition-colors space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-4 h-4 rounded-xs text-[10px] font-black text-white flex items-center justify-center shrink-0" style={{ backgroundColor: item.color || '#0067f4' }}>
                        {index + 1}
                      </span>
                      {item.previewUrl ? (
                        <img src={item.previewUrl} alt="" className="w-6 h-6 object-cover rounded-xs border border-[var(--bd)] shrink-0" />
                      ) : item.file?.kind === 'pdf' ? (
                        <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                      ) : (
                        <FileImage className="w-4 h-4 text-sky-400 shrink-0" />
                      )}
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateItem(item.id, { name: e.target.value })}
                        className="bg-transparent text-white font-semibold text-xs border-b border-transparent hover:border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden truncate"
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => duplicateItem(item.id)}
                        title="Duplicar peça"
                        className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] text-[var(--tx)]"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => removeItem(item.id)}
                        title="Remover peça"
                        className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-rose-500 text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Width, Height and Quantity in CM */}
                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-[var(--bd)]">
                    <div>
                      <label className="text-[10px] text-[var(--mt)] block">Largura (cm)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        value={item.widthCm}
                        onChange={(e) => updateItem(item.id, { widthCm: Math.max(0.5, Number(e.target.value)) })}
                        className="w-full bg-black text-white font-bold text-xs rounded-lg p-1.5 border border-[var(--bd)] mt-0.5"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label className="text-[10px] text-[var(--mt)] block">Altura (cm)</label>
                        <button
                          onClick={() => updateItem(item.id, { lockRatio: !item.lockRatio })}
                          title={item.lockRatio ? 'Proporção bloqueada' : 'Proporção livre'}
                          className="text-[var(--mt)] hover:text-white"
                        >
                          {item.lockRatio ? <Lock className="w-2.5 h-2.5 text-[#0067f4]" /> : <Unlock className="w-2.5 h-2.5" />}
                        </button>
                      </div>
                      <input
                        type="number"
                        step="0.5"
                        min="1"
                        value={item.heightCm}
                        onChange={(e) => updateItem(item.id, { heightCm: Math.max(0.5, Number(e.target.value)) })}
                        className="w-full bg-black text-white font-bold text-xs rounded-lg p-1.5 border border-[var(--bd)] mt-0.5"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] text-emerald-400 font-semibold block">Quantidade</label>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateItem(item.id, { quantity: Math.max(1, Number(e.target.value)) })}
                        className="w-full bg-black text-emerald-400 font-bold text-xs rounded-lg p-1.5 border border-emerald-500/40 mt-0.5"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Visual Diagram & Nesting Results */}
        <div className="lg:col-span-7 space-y-5">
          {/* Main Results Banner */}
          <div className="bg-[#001b4a]/60 border border-[#0067f4]/40 rounded-2xl p-5 md:p-6 space-y-4 shadow-[0_0_20px_rgba(0,103,244,0.15)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1d2029]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#60a5fa] bg-[#001b4a] px-2.5 py-0.5 rounded-full border border-[#0067f4]/30">
                  Resultado do Encaixe Otimizado
                </span>
                <h2 className="text-2xl font-black text-white tracking-tight mt-1 flex items-baseline gap-2">
                  <span>{nestingResult.overallUtilizationPercent}%</span>
                  <span className="text-sm font-semibold text-[#8b93a4]">da área aproveitada</span>
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-[var(--mt)]">Chapas necessárias:</span>
                <span className="text-lg font-black text-white bg-[#0B1930] px-3 py-1 rounded-xl border border-[var(--bd)]">
                  {nestingResult.sheets.length}
                </span>
              </div>
            </div>

            {/* Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-[var(--bd)]">
                <p className="text-[10px] text-[var(--mt)] font-semibold">Peças Encaixadas</p>
                <p className="text-base font-bold text-white mt-0.5">
                  {nestingResult.totalItemsPlaced} de {nestingResult.totalItemsRequested}
                </p>
                <p className="text-[10px] text-emerald-400">100% planejadas</p>
              </div>

              <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-[var(--bd)]">
                <p className="text-[10px] text-[var(--mt)] font-semibold">Área Ocupada</p>
                <p className="text-base font-bold text-sky-400 mt-0.5">
                  {(nestingResult.totalUtilizedAreaCm2 / 10000).toFixed(2)} m²
                </p>
                <p className="text-[10px] text-[var(--mt)]">{nestingResult.totalUtilizedAreaCm2} cm²</p>
              </div>

              <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-[var(--bd)]">
                <p className="text-[10px] text-[var(--mt)] font-semibold">Área da Chapa</p>
                <p className="text-base font-bold text-white mt-0.5">
                  {(nestingResult.totalSheetAreaCm2 / 10000).toFixed(2)} m²
                </p>
                <p className="text-[10px] text-[var(--mt)]">{sheetWidthCm} × {sheetHeightCm} cm</p>
              </div>

              <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-amber-500/30">
                <p className="text-[10px] text-amber-400 font-semibold">Sobra / Retalho</p>
                <p className="text-base font-bold text-amber-300 mt-0.5">
                  {((nestingResult.totalSheetAreaCm2 - nestingResult.totalUtilizedAreaCm2) / 10000).toFixed(2)} m²
                </p>
                <p className="text-[10px] text-amber-400/80">Retalho reaproveitável</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <button
                onClick={handleGeneratePdf}
                disabled={generatingPdf || nestingResult.totalItemsPlaced === 0}
                className="flex-1 py-3 px-4 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,103,244,0.35)] cursor-pointer"
              >
                {generatingPdf ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Gerando PDF de Produção...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Exportar PDF de Produção ({nestingResult.sheets.length} chapa{nestingResult.sheets.length > 1 ? 's' : ''})</span>
                  </>
                )}
              </button>
            </div>

            {/* Result Box */}
            {exportResult && (
              <div className="p-3.5 rounded-xl bg-[#0B1930] border border-emerald-500/40 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[var(--bd)] text-xs">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{exportResult.info}</span>
                  </div>

                  <div className="flex items-center gap-2">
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

                <div className="rounded-xl overflow-hidden border border-[var(--bd)] bg-black">
                  <iframe
                    src={exportResult.url}
                    title="Prévia do PDF de Aproveitamento"
                    className="w-full h-[400px] border-0"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Interactive Visual Map of the Sheet */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 flex flex-col items-center space-y-4">
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--bd)] text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Scissors className="w-4 h-4 text-[#0067f4]" />
                Mapa de Corte & Aproveitamento da Chapa ({sheetWidthCm} × {sheetHeightCm} cm)
              </span>

              {/* Sheet tabs if multiple sheets */}
              {nestingResult.sheets.length > 1 && (
                <div className="flex items-center gap-1 overflow-x-auto">
                  {nestingResult.sheets.map((s) => (
                    <button
                      key={s.sheetIndex}
                      onClick={() => setActiveSheetIndex(s.sheetIndex)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                        activeSheetIndex === s.sheetIndex
                          ? 'bg-[#0067f4] text-white shadow-xs'
                          : 'bg-[var(--sf2)] text-[var(--mt)] hover:text-white'
                      }`}
                    >
                      Chapa {s.sheetIndex} ({s.items.length} peças)
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* SVG Interactive Render with Pinch-Zoom & Fullscreen */}
            {currentSheet ? (
              <div className="w-full">
                <ZoomablePreview
                  title={`Chapa ${currentSheet.sheetIndex} (${sheetWidthCm} × ${sheetHeightCm} cm)`}
                  subtitle={`${currentSheet.items.length} peças · ${currentSheet.utilizationPercent}% aproveitamento`}
                >
                  <svg
                    width={svgW}
                    height={svgH}
                    viewBox={`0 0 ${sheetWidthCm} ${sheetHeightCm}`}
                    className="max-w-full h-auto rounded-sm border border-[var(--bd)] bg-[#0B1930] shadow-2xl"
                  >
                  {/* Outer margin border */}
                  <rect
                    x={marginCm}
                    y={marginCm}
                    width={Math.max(0, sheetWidthCm - 2 * marginCm)}
                    height={Math.max(0, sheetHeightCm - 2 * marginCm)}
                    fill="none"
                    stroke="rgba(220, 232, 242, 0.2)"
                    strokeWidth={0.3}
                    strokeDasharray="1,1"
                  />

                  {/* Placed Items */}
                  {currentSheet.items.map((it) => (
                    <g key={it.id}>
                      <rect
                        x={it.xCm}
                        y={it.yCm}
                        width={it.widthCm}
                        height={it.heightCm}
                        fill={it.color}
                        fillOpacity={0.22}
                        stroke={it.color}
                        strokeWidth={0.35}
                        rx={0.3}
                      />

                      {/* Item label */}
                      <text
                        x={it.xCm + it.widthCm / 2}
                        y={it.yCm + it.heightCm / 2 - (it.heightCm > 15 ? 1.5 : 0)}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize={Math.min(4, Math.min(it.widthCm, it.heightCm) * 0.25)}
                        fontWeight="bold"
                        fontFamily="sans-serif"
                      >
                        #{it.itemIndex} {it.name.length > 18 ? it.name.substring(0, 16) + '...' : it.name}
                      </text>

                      {/* Dimensions label */}
                      <text
                        x={it.xCm + it.widthCm / 2}
                        y={it.yCm + it.heightCm / 2 + (it.heightCm > 15 ? 2.5 : 1.5)}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize={Math.min(3, Math.min(it.widthCm, it.heightCm) * 0.18)}
                        fontFamily="sans-serif"
                      >
                        {it.widthCm} × {it.heightCm} cm {it.isRotated ? '↻ 90°' : ''}
                      </text>
                    </g>
                  ))}
                  </svg>
                </ZoomablePreview>
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-[var(--mt)]">
                Nenhum arquivo adicionado para encaixar na chapa.
              </div>
            )}

            {/* Legend & Stats */}
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-[var(--mt)] pt-1">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#0067f4]/40 border border-[#0067f4]" />
                Área Ocupada ({currentSheet ? currentSheet.utilizationPercent : 0}% da chapa)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#0B1930] border border-[var(--bd)]" />
                Sobra / Retalho Livre ({currentSheet ? (currentSheet.wastedAreaCm2 / 10000).toFixed(2) : 0} m²)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs border border-dashed border-slate-500" />
                Margem ({marginCm} cm)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* PDF Page Selector Modal (inspect all pages before confirming) */}
      <PdfPageSelectorModal
        isOpen={!!pendingPdfFile}
        fileItem={pendingPdfFile}
        onClose={() => setPendingPdfFile(null)}
        onConfirm={handleConfirmPdfPages}
        title="Visualizar e Selecionar Páginas do PDF para Aproveitamento"
        subtitle="Confira todas as miniaturas do arquivo e selecione as páginas que deseja adicionar à chapa/bobina."
        confirmLabel="Adicionar Páginas Selecionadas"
        mode="multiple"
      />
    </div>
  );
};
