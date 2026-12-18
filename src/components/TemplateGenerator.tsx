import React, { useState, useEffect, useRef } from 'react';
import { GabaritoPreset, FileItem, SheetFormat } from '../types';
import { 
  generateGabaritoPdf, 
  generateGabaritoWithArtworkPdf, 
  imposeGabaritoOnSheet, 
  readFileItem, 
  createImageUrlFromFileItem, 
  formatBytes,
  extractPagesAsFileItems,
  SHEET_SIZES_MM 
} from '../lib/pdfUtils';
import { renderPdfPageThumbnail } from '../lib/pdfThumbnail';
import { PdfPageSelectorModal, SelectedPdfPage } from './PdfPageSelectorModal';
import { useAuth } from '../context/AuthContext';
import { 
  Crop, 
  Download, 
  Layers, 
  FileCheck2, 
  HelpCircle,
  FileImage,
  Bookmark,
  BookmarkCheck,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Scissors,
  CheckCircle2,
  ExternalLink,
  Loader2,
  FileText,
  Sparkles,
  Grid3X3,
  RotateCw,
  AlertCircle,
  ArrowRightLeft,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { TransformWrapper, TransformComponent } from 'react-zoom-pan-pinch';

const PRESETS: GabaritoPreset[] = [
  {
    id: 'cartao_visita',
    name: 'Cartão de Visita',
    category: 'Comercial',
    widthMm: 90,
    heightMm: 50,
    defaultSangriaMm: 2,
    defaultSegurancaMm: 3,
    desc: 'Padrão tradicional de cartões de visita (90 × 50 mm).',
  },
  {
    id: 'cartao_duplo',
    name: 'Cartão Duplo com Vinco',
    category: 'Comercial',
    widthMm: 100,
    heightMm: 90,
    defaultSangriaMm: 2,
    defaultSegurancaMm: 4,
    desc: 'Cartão dobrável 100 × 90 mm (aberto) com vinco central.',
  },
  {
    id: 'panfleto_a6',
    name: 'Panfleto A6 (10,5 × 14,8 cm)',
    category: 'Promocional',
    widthMm: 105,
    heightMm: 148,
    defaultSangriaMm: 3,
    defaultSegurancaMm: 4,
    desc: 'Quarto de folha A4, ideal para panfletagem de rua e vouchers.',
  },
  {
    id: 'panfleto_a5',
    name: 'Panfleto A5 (14,8 × 21 cm)',
    category: 'Promocional',
    widthMm: 148,
    heightMm: 210,
    defaultSangriaMm: 3,
    defaultSegurancaMm: 5,
    desc: 'Metade de folha A4, muito usado para cardápios e flyers.',
  },
  {
    id: 'folheto_a4',
    name: 'Flyer / Folheto A4',
    category: 'Promocional',
    widthMm: 210,
    heightMm: 297,
    defaultSangriaMm: 3,
    defaultSegurancaMm: 5,
    desc: 'A4 padrão para catálogos, propostas e apresentações.',
  },
  {
    id: 'tag_etiqueta',
    name: 'Tag de Roupas / Etiqueta',
    category: 'Varejo',
    widthMm: 50,
    heightMm: 80,
    defaultSangriaMm: 2,
    defaultSegurancaMm: 4,
    desc: 'Tag retangular 5 × 8 cm com espaço superior para furo.',
  },
  {
    id: 'pasta_bolsa',
    name: 'Pasta A4 com Bolsa Interna',
    category: 'Corporativo',
    widthMm: 220,
    heightMm: 310,
    defaultSangriaMm: 5,
    defaultSegurancaMm: 5,
    desc: 'Pasta institucional 22 × 31 cm (fechada) com bolsa para folhas A4.',
  },
  {
    id: 'banner_roll',
    name: 'Banner Roll-up (80 × 200 cm)',
    category: 'Comunicação Visual',
    widthMm: 800,
    heightMm: 2000,
    defaultSangriaMm: 10,
    defaultSegurancaMm: 20,
    desc: 'Banner retrátil de pedestal para eventos e pontos de venda.',
  },
];

export const TemplateGenerator: React.FC = () => {
  const { currentUser, saveCustomGabarito } = useAuth();
  
  // Piece dimensions
  const [selectedPresetId, setSelectedPresetId] = useState<string>('cartao_visita');
  const [widthMm, setWidthMm] = useState<number>(90);
  const [heightMm, setHeightMm] = useState<number>(50);
  const [sangriaMm, setSangriaMm] = useState<number>(2);
  const [segurancaMm, setSegurancaMm] = useState<number>(3);
  const [presetTitle, setPresetTitle] = useState<string>('Cartão de Visita (90 × 50 mm)');
  
  // Artwork files: Frente & Verso (Multiple support)
  const [uploadedFilesFront, setUploadedFilesFront] = useState<FileItem[]>([]);
  const [uploadedFilesVerso, setUploadedFilesVerso] = useState<FileItem[]>([]);
  const [artworkImgsFront, setArtworkImgsFront] = useState<HTMLImageElement[]>([]);
  const [artworkImgsVerso, setArtworkImgsVerso] = useState<HTMLImageElement[]>([]);
  
  // Active canvas preview side
  const [activePreviewSide, setActivePreviewSide] = useState<'frente' | 'verso'>('frente');
  const [showGuides, setShowGuides] = useState<boolean>(true);
  const [isPreviewFullscreen, setIsPreviewFullscreen] = useState<boolean>(false);
  const [cutMarksOnlyFront, setCutMarksOnlyFront] = useState<boolean>(true);

  // PDF Page Selection Modal state
  const [pendingPdfFile, setPendingPdfFile] = useState<FileItem | null>(null);
  const [pendingPdfTarget, setPendingPdfTarget] = useState<'frente' | 'verso' | null>(null);

  // Active view tab
  const [activeTab, setActiveTab] = useState<'montar_folha' | 'gabarito'>('montar_folha');

  // Sheet Imposition configuration
  const [sheetFormat, setSheetFormat] = useState<SheetFormat | 'custom'>('SRA3');
  const [customSheetW, setCustomSheetW] = useState<number>(320);
  const [customSheetH, setCustomSheetH] = useState<number>(450);
  const [marginMm, setMarginMm] = useState<number>(5);
  const [gapMm, setGapMm] = useState<number>(0);
  const [cutMarks, setCutMarks] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [targetQuantity, setTargetQuantity] = useState<number>(1000);

  // Output and generation state
  const [generatingPdf, setGeneratingPdf] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [showSavePrompt, setShowSavePrompt] = useState<boolean>(false);
  const [saveTitleInput, setSaveTitleInput] = useState<string>('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [impositionResult, setImpositionResult] = useState<{
    url: string;
    info: string;
    fileName: string;
    sizeBytes: number;
    sheetCount: number;
    posesPerSheet: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputFrontRef = useRef<HTMLInputElement>(null);
  const fileInputVersoRef = useRef<HTMLInputElement>(null);

  // Apply preset selection
  const handleSelectPreset = (id: string) => {
    setSelectedPresetId(id);
    const p = PRESETS.find((x) => x.id === id);
    if (p) {
      setWidthMm(p.widthMm);
      setHeightMm(p.heightMm);
      setSangriaMm(p.defaultSangriaMm);
      setSegurancaMm(p.defaultSegurancaMm);
      setPresetTitle(p.name);
      setImpositionResult(null);
    }
  };

  // Calculations for piece
  const totalW = widthMm + 2 * sangriaMm;
  const totalH = heightMm + 2 * sangriaMm;
  const safeW = Math.max(0, widthMm - 2 * segurancaMm);
  const safeH = Math.max(0, heightMm - 2 * segurancaMm);

  const pxW300 = Math.round((totalW * 300) / 25.4);
  const pxH300 = Math.round((totalH * 300) / 25.4);

  // Sheet dimensions & live calculations
  const baseSheetW = sheetFormat === 'custom' ? customSheetW : SHEET_SIZES_MM[sheetFormat][0];
  const baseSheetH = sheetFormat === 'custom' ? customSheetH : SHEET_SIZES_MM[sheetFormat][1];
  const usableSheetW = Math.max(0, baseSheetW - 2 * marginMm);
  const usableSheetH = Math.max(0, baseSheetH - 2 * marginMm);

  // Normal orientation
  const colsNormal = Math.max(0, Math.floor((usableSheetW + gapMm) / (widthMm + gapMm)));
  const rowsNormal = Math.max(0, Math.floor((usableSheetH + gapMm) / (heightMm + gapMm)));
  const totalNormal = colsNormal * rowsNormal;

  // Rotated 90° orientation
  const colsRotated = Math.max(0, Math.floor((usableSheetW + gapMm) / (heightMm + gapMm)));
  const rowsRotated = Math.max(0, Math.floor((usableSheetH + gapMm) / (widthMm + gapMm)));
  const totalRotated = colsRotated * rowsRotated;

  // Best layout orientation
  const isRotatedBest = autoRotate && totalRotated > totalNormal;
  const sheetCols = isRotatedBest ? colsRotated : colsNormal;
  const sheetRows = isRotatedBest ? rowsRotated : rowsNormal;
  const sheetTotalPoses = isRotatedBest ? totalRotated : totalNormal;
  const estimatedSheetsNeeded = sheetTotalPoses > 0 ? Math.ceil(targetQuantity / sheetTotalPoses) : 0;

  // Confirm pages chosen from PDF selector modal (supports multiple pages)
  const handleConfirmPdfPage = async (selectedPages: SelectedPdfPage[]) => {
    if (!selectedPages || selectedPages.length === 0 || !pendingPdfTarget || !pendingPdfFile) return;

    try {
      const pageNums = selectedPages.map(p => p.pageNumber);
      const extractedItems = await extractPagesAsFileItems(pendingPdfFile, pageNums);

      const newImgs: HTMLImageElement[] = [];
      for (const sel of selectedPages) {
        const img = new Image();
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = sel.dataUrl;
        });
        newImgs.push(img);
      }

      if (pendingPdfTarget === 'frente') {
        setUploadedFilesFront(prev => [...prev, ...extractedItems]);
        setArtworkImgsFront(prev => [...prev, ...newImgs]);
        setActivePreviewSide('frente');
      } else {
        setUploadedFilesVerso(prev => [...prev, ...extractedItems]);
        setArtworkImgsVerso(prev => [...prev, ...newImgs]);
        setActivePreviewSide('verso');
      }
    } catch (err: any) {
      setUploadError(err.message || 'Erro ao extrair páginas do PDF.');
    } finally {
      setPendingPdfFile(null);
      setPendingPdfTarget(null);
    }
  };

  // Handle uploaded artwork files (supports multiple files)
  const handleFileUpload = async (files: FileList | File[], target: 'frente' | 'verso') => {
    setUploadError(null);
    if (!files || files.length === 0) return;
    try {
      const newItems: FileItem[] = [];
      const newImgs: HTMLImageElement[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const item = await readFileItem(file);
        if (item.kind === 'pdf') {
          if (newItems.length === 0 && i === 0) {
            setPendingPdfTarget(target);
            setPendingPdfFile(item);
            continue;
          }
        }

        let imgEl: HTMLImageElement | null = null;
        if (item.kind === 'img') {
          const url = await createImageUrlFromFileItem(item);
          if (url) {
            const img = new Image();
            await new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
              img.src = url;
            });
            imgEl = img;
          }
        }
        newItems.push(item);
        if (imgEl) newImgs.push(imgEl);
      }

      setImpositionResult(null);
      if (target === 'frente') {
        setUploadedFilesFront(prev => [...prev, ...newItems]);
        setArtworkImgsFront(prev => [...prev, ...newImgs]);
        setActivePreviewSide('frente');
      } else {
        setUploadedFilesVerso(prev => [...prev, ...newItems]);
        setArtworkImgsVerso(prev => [...prev, ...newImgs]);
        setActivePreviewSide('verso');
      }
    } catch (err: any) {
      setUploadError(err.message || 'Erro ao carregar arquivos da arte.');
    }
  };

  const removeUploadedFileIndex = (target: 'frente' | 'verso', index: number) => {
    if (target === 'frente') {
      setUploadedFilesFront(prev => prev.filter((_, i) => i !== index));
      setArtworkImgsFront(prev => prev.filter((_, i) => i !== index));
      if (fileInputFrontRef.current) fileInputFrontRef.current.value = '';
    } else {
      setUploadedFilesVerso(prev => prev.filter((_, i) => i !== index));
      setArtworkImgsVerso(prev => prev.filter((_, i) => i !== index));
      if (fileInputVersoRef.current) fileInputVersoRef.current.value = '';
    }
    setImpositionResult(null);
  };

  // Draw interactive visual guide & uploaded artwork on Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    const pad = 40;
    const availableW = cw - 2 * pad;
    const availableH = ch - 2 * pad;

    const scale = Math.min(availableW / totalW, availableH / totalH);
    const cx = cw / 2;
    const cy = ch / 2;

    const renderBleedW = totalW * scale;
    const renderBleedH = totalH * scale;
    const renderCutW = widthMm * scale;
    const renderCutH = heightMm * scale;
    const renderSafeW = safeW * scale;
    const renderSafeH = safeH * scale;

    const bleedX = cx - renderBleedW / 2;
    const bleedY = cy - renderBleedH / 2;
    const cutX = cx - renderCutW / 2;
    const cutY = cy - renderCutH / 2;
    const safeX = cx - renderSafeW / 2;
    const safeY = cy - renderSafeH / 2;

    // Canvas background
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(0, 0, cw, ch);

    // Grid dots
    ctx.fillStyle = '#172338';
    for (let x = 10; x < cw; x += 20) {
      for (let y = 10; y < ch; y += 20) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    const currentImgs = activePreviewSide === 'frente' ? artworkImgsFront : artworkImgsVerso;
    const currentFiles = activePreviewSide === 'frente' ? uploadedFilesFront : uploadedFilesVerso;
    const currentImg = currentImgs[0] || null;
    const currentFile = currentFiles[0] || null;

    // 0. Draw uploaded artwork if available (scaled to fill bleed)
    if (currentImg) {
      ctx.save();
      ctx.drawImage(currentImg, bleedX, bleedY, renderBleedW, renderBleedH);
      ctx.restore();
    } else if (currentFile?.kind === 'pdf') {
      ctx.fillStyle = '#001b4a';
      ctx.fillRect(cutX, cutY, renderCutW, renderCutH);
      ctx.fillStyle = '#60a5fa';
      ctx.font = 'bold 12px Montserrat, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`📄 PDF (${activePreviewSide.toUpperCase()}): ${currentFile.name}`, cx, cy - 8);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px Montserrat, sans-serif';
      ctx.fillText('Renderizado em alta resolução vetorial na exportação', cx, cy + 12);
    }

    // If guides are enabled:
    if (showGuides) {
      // 1. Bleed area (Sangria) - Red tint with dashed border
      if (!currentImg) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.08)';
        ctx.fillRect(bleedX, bleedY, renderBleedW, renderBleedH);
      }
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(bleedX, bleedY, renderBleedW, renderBleedH);

      // 2. Cut area (Corte Final) - Blue solid
      if (!currentImg && currentFile?.kind !== 'pdf') {
        ctx.fillStyle = 'rgba(0, 103, 244, 0.06)';
        ctx.fillRect(cutX, cutY, renderCutW, renderCutH);
      }
      ctx.strokeStyle = '#0067f4';
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.strokeRect(cutX, cutY, renderCutW, renderCutH);

      // 3. Safety Area (Área de Segurança) - Green dashed
      if (renderSafeW > 0 && renderSafeH > 0) {
        if (!currentImg && currentFile?.kind !== 'pdf') {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.06)';
          ctx.fillRect(safeX, safeY, renderSafeW, renderSafeH);
        }
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(safeX, safeY, renderSafeW, renderSafeH);
      }

      // Text in center if no artwork
      if (!currentImg && currentFile?.kind !== 'pdf') {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 13px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${widthMm} × ${heightMm} mm (${activePreviewSide.toUpperCase()})`, cx, cy - 6);

        ctx.fillStyle = '#8b93a4';
        ctx.font = '11px Montserrat, sans-serif';
        ctx.fillText(`Corte Real (Tamanho Final)`, cx, cy + 12);
      }
    }

    // 4. Crop Marks (Marcas de Corte) outside
    // Check if marks should be drawn on Verso
    const shouldDrawCropMarks = activePreviewSide === 'frente' || !cutMarksOnlyFront;
    if (shouldDrawCropMarks) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      const mLen = 14;
      const mDist = 4;

      const bX = bleedX;
      const bY = bleedY;
      const bW = renderBleedW;
      const bH = renderBleedH;

      // Top-left
      ctx.beginPath();
      // Vertical tick at cutX, pointing UP from top bleed (bY)
      ctx.moveTo(cutX, bY - mDist);
      ctx.lineTo(cutX, bY - mDist - mLen);
      // Horizontal tick at cutY, pointing LEFT from left bleed (bX)
      ctx.moveTo(bX - mDist, cutY);
      ctx.lineTo(bX - mDist - mLen, cutY);
      ctx.stroke();

      // Top-right
      ctx.beginPath();
      // Vertical tick at cutX + renderCutW, pointing UP from top bleed (bY)
      ctx.moveTo(cutX + renderCutW, bY - mDist);
      ctx.lineTo(cutX + renderCutW, bY - mDist - mLen);
      // Horizontal tick at cutY, pointing RIGHT from right bleed (bX + bW)
      ctx.moveTo(bX + bW + mDist, cutY);
      ctx.lineTo(bX + bW + mDist + mLen, cutY);
      ctx.stroke();

      // Bottom-left
      ctx.beginPath();
      // Vertical tick at cutX, pointing DOWN from bottom bleed (bY + bH)
      ctx.moveTo(cutX, bY + bH + mDist);
      ctx.lineTo(cutX, bY + bH + mDist + mLen);
      // Horizontal tick at cutY + renderCutH, pointing LEFT from left bleed (bX)
      ctx.moveTo(bX - mDist, cutY + renderCutH);
      ctx.lineTo(bX - mDist - mLen, cutY + renderCutH);
      ctx.stroke();

      // Bottom-right
      ctx.beginPath();
      // Vertical tick at cutX + renderCutW, pointing DOWN from bottom bleed (bY + bH)
      ctx.moveTo(cutX + renderCutW, bY + bH + mDist);
      ctx.lineTo(cutX + renderCutW, bY + bH + mDist + mLen);
      // Horizontal tick at cutY + renderCutH, pointing RIGHT from right bleed (bX + bW)
      ctx.moveTo(bX + bW + mDist, cutY + renderCutH);
      ctx.lineTo(bX + bW + mDist + mLen, cutY + renderCutH);
      ctx.stroke();
    }

  }, [widthMm, heightMm, sangriaMm, segurancaMm, totalW, totalH, safeW, safeH, artworkImgsFront, artworkImgsVerso, uploadedFilesFront, uploadedFilesVerso, activePreviewSide, showGuides, cutMarksOnlyFront]);

  // Generate Single Piece PDF
  const handleDownloadSinglePdf = async () => {
    setGeneratingPdf(true);
    try {
      let bytes: Uint8Array;
      if (uploadedFilesFront.length > 0 || uploadedFilesVerso.length > 0) {
        bytes = await generateGabaritoWithArtworkPdf({
          title: presetTitle,
          widthMm,
          heightMm,
          sangriaMm,
          segurancaMm,
          items: uploadedFilesFront.length > 0 ? uploadedFilesFront : undefined,
          item: uploadedFilesFront.length === 1 ? uploadedFilesFront[0] : undefined,
          itemsVerso: uploadedFilesVerso.length > 0 ? uploadedFilesVerso : undefined,
          itemVerso: uploadedFilesVerso.length === 1 ? uploadedFilesVerso[0] : undefined,
          cutMarksOnlyFront,
        });
      } else {
        bytes = await generateGabaritoPdf({
          title: presetTitle,
          widthMm,
          heightMm,
          sangriaMm,
          segurancaMm,
        });
      }

      const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `STALO_Gabarito_${widthMm}x${heightMm}_sangria${sangriaMm}mm.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setUploadError('Erro ao gerar gabarito: ' + (err?.message || 'falha inesperada'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Generate Imposed Sheet PDF (Montar na Folha)
  const handleGenerateSheetPdf = async () => {
    setGeneratingPdf(true);
    try {
      const res = await imposeGabaritoOnSheet({
        items: uploadedFilesFront.length > 0 ? uploadedFilesFront : undefined,
        item: uploadedFilesFront.length === 1 ? uploadedFilesFront[0] : undefined,
        itemsVerso: uploadedFilesVerso.length > 0 ? uploadedFilesVerso : undefined,
        itemVerso: uploadedFilesVerso.length === 1 ? uploadedFilesVerso[0] : undefined,
        pieceWmm: widthMm,
        pieceHmm: heightMm,
        sangriaMm,
        segurancaMm,
        sheetFormat,
        customSheetWmm: customSheetW,
        customSheetHmm: customSheetH,
        marginMm,
        gapMm,
        cutMarks,
        cutMarksOnlyFront,
        autoRotate,
        title: presetTitle,
        targetQuantity,
      });

      const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const fileName = `STALO_Folha_${sheetFormat}_${res.posesPerSheet}poses_${widthMm}x${heightMm}mm.pdf`;

      setImpositionResult({
        url,
        info: res.info,
        fileName,
        sizeBytes: res.bytes.byteLength,
        sheetCount: res.sheetCount,
        posesPerSheet: res.posesPerSheet,
      });
    } catch (err: any) {
      setUploadError('Erro ao montar na folha: ' + (err?.message || 'falha inesperada'));
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Download visual PNG
  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `STALO_Guia_Visual_${activePreviewSide}_${widthMm}x${heightMm}mm.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight flex items-center gap-2">
              <Crop className="w-6 h-6 text-[#0067f4]" />
              <span>Gabaritos, Sangria & Montagem na Folha</span>
            </h1>
            <p className="text-sm text-[#8b93a4] mt-1">
              Configure tamanho e sangria, adicione sua <strong>arte de Frente e Verso</strong> e monte automaticamente na folha de impressão (SRA3, A3 ou A4) com a opção de <strong>cortar apenas na frente</strong>.
            </p>
          </div>

          {/* Quick tab switcher */}
          <div className="flex items-center gap-1.5 p-1 bg-[var(--sf)] border border-[var(--bd)] rounded-xl">
            <button
              onClick={() => setActiveTab('montar_folha')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all ${
                activeTab === 'montar_folha'
                  ? 'bg-[#0067f4] text-white shadow-md'
                  : 'text-[var(--mt)] hover:text-white'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              <span>Montar na Folha</span>
            </button>
            <button
              onClick={() => setActiveTab('gabarito')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-all ${
                activeTab === 'gabarito'
                  ? 'bg-[#0067f4] text-white shadow-md'
                  : 'text-[var(--mt)] hover:text-white'
              }`}
            >
              <Crop className="w-3.5 h-3.5" />
              <span>Gabarito Único</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: File Uploads (Frente e Verso) + Presets + Dimensions */}
        <div className="lg:col-span-5 space-y-5">
          {/* Card 1: Artwork File Upload (Frente e Verso) */}
          <div className="bg-[var(--sf)] border border-[#0067f4]/40 rounded-2xl p-4 md:p-5 space-y-4 shadow-[0_0_15px_rgba(0,103,244,0.1)]">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5 text-[#0067f4]" />
                <span>1. Artes da Frente & Verso</span>
              </label>
              <span className="text-[10px] text-sky-400 font-medium bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/20">
                PDF, Imagens, TIFF, BMP
              </span>
            </div>

            {/* Upload Frente (Múltiplas Artes) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0067f4]" />
                  Artes da Frente ({uploadedFilesFront.length})
                </span>
                {uploadedFilesFront.length > 0 && (
                  <button
                    onClick={() => {
                      setUploadedFilesFront([]);
                      setArtworkImgsFront([]);
                      if (fileInputFrontRef.current) fileInputFrontRef.current.value = '';
                    }}
                    className="text-[10px] text-rose-400 hover:text-rose-300"
                  >
                    Remover todas
                  </button>
                )}
              </div>

              {uploadedFilesFront.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {uploadedFilesFront.map((file, idx) => (
                    <div key={file.id + idx} className="p-2.5 rounded-xl bg-[#001b4a]/70 border border-[#0067f4]/50 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        {file.kind === 'pdf' ? (
                          <FileText className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        ) : (
                          <FileImage className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        )}
                        <span className="font-medium text-white truncate max-w-[150px]">
                          {idx + 1}. {file.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => setActivePreviewSide('frente')}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            activePreviewSide === 'frente' ? 'bg-[#0067f4] text-white' : 'bg-[var(--sf3)] text-[var(--mt)] hover:text-white'
                          }`}
                        >
                          Ver
                        </button>
                        <button
                          onClick={() => removeUploadedFileIndex('frente', idx)}
                          className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                          title="Remover esta arte"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div
                onClick={() => fileInputFrontRef.current?.click()}
                className="border border-dashed border-[var(--bd)] hover:border-[#0067f4] bg-[#0B1930]/60 rounded-xl p-3 text-center cursor-pointer transition-all hover:bg-[#001b4a]/30"
              >
                <input
                  type="file"
                  multiple
                  ref={fileInputFrontRef}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tiff,.tif,application/pdf,image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleFileUpload(e.target.files, 'frente');
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center justify-center gap-2 text-xs text-[var(--mt)] hover:text-white">
                  <Upload className="w-4 h-4 text-[#0067f4]" />
                  <span className="font-semibold text-white">
                    {uploadedFilesFront.length > 0 ? 'Adicionar mais Frentes...' : 'Carregar Arte(s) da Frente (várias permitidas)'}
                  </span>
                </div>
              </div>
            </div>

            {/* Upload Verso (Múltiplas Artes) */}
            <div className="space-y-2 pt-2 border-t border-[var(--bd)]">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-400" />
                  Artes do Verso ({uploadedFilesVerso.length} - Opcional)
                </span>
                {uploadedFilesVerso.length > 0 && (
                  <button
                    onClick={() => {
                      setUploadedFilesVerso([]);
                      setArtworkImgsVerso([]);
                      if (fileInputVersoRef.current) fileInputVersoRef.current.value = '';
                    }}
                    className="text-[10px] text-rose-400 hover:text-rose-300"
                  >
                    Remover todas
                  </button>
                )}
              </div>

              {uploadedFilesVerso.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {uploadedFilesVerso.map((file, idx) => (
                    <div key={file.id + idx} className="p-2.5 rounded-xl bg-[#001b4a]/70 border border-indigo-500/50 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        {file.kind === 'pdf' ? (
                          <FileText className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        ) : (
                          <FileImage className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                        )}
                        <span className="font-medium text-white truncate max-w-[150px]">
                          {idx + 1}. {file.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => setActivePreviewSide('verso')}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            activePreviewSide === 'verso' ? 'bg-[#0067f4] text-white' : 'bg-[var(--sf3)] text-[var(--mt)] hover:text-white'
                          }`}
                        >
                          Ver
                        </button>
                        <button
                          onClick={() => removeUploadedFileIndex('verso', idx)}
                          className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                          title="Remover esta arte"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div
                onClick={() => fileInputVersoRef.current?.click()}
                className="border border-dashed border-[var(--bd)] hover:border-indigo-400 bg-[#0B1930]/60 rounded-xl p-3 text-center cursor-pointer transition-all hover:bg-[#001b4a]/30"
              >
                <input
                  type="file"
                  multiple
                  ref={fileInputVersoRef}
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tiff,.tif,application/pdf,image/*"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) handleFileUpload(e.target.files, 'verso');
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center justify-center gap-2 text-xs text-[var(--mt)] hover:text-white">
                  <Upload className="w-4 h-4 text-indigo-400" />
                  <span className="font-semibold text-white">
                    {uploadedFilesVerso.length > 0 ? 'Adicionar mais Versos...' : 'Carregar Arte(s) do Verso (várias permitidas)'}
                  </span>
                </div>
              </div>
            </div>

            {uploadError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          {/* Card 2: Presets List */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-3">
            <label className="block text-xs font-semibold text-[var(--mt)] uppercase tracking-wider">
              2. Formato do Produto
            </label>
            <div className="grid grid-cols-1 gap-1.5 max-h-52 overflow-y-auto pr-1">
              {PRESETS.map((p) => {
                const isSelected = selectedPresetId === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => handleSelectPreset(p.id)}
                    className={`p-2.5 rounded-xl border text-left text-xs transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-[#001b4a] border-[#0067f4] text-white font-semibold'
                        : 'bg-[#0B1930]/90 border-[var(--bd)] text-[var(--tx)] hover:bg-[var(--sf2)]'
                    }`}
                  >
                    <div>
                      <p className="font-medium">{p.name}</p>
                      <p className="text-[10px] text-[var(--mt)]">{p.widthMm} × {p.heightMm} mm</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--sf2)] border border-[var(--bd)] text-[var(--mt)]">
                      {p.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 3: Measurements Form */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-4">
            <h2 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Crop className="w-3.5 h-3.5 text-[#0067f4]" />
              <span>3. Dimensões do Corte & Sangria</span>
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[var(--mt)]">Largura (mm)</label>
                <input
                  type="number"
                  min="10"
                  max="5000"
                  value={widthMm}
                  onChange={(e) => {
                    setWidthMm(Math.max(1, Number(e.target.value)));
                    setSelectedPresetId('custom');
                    setPresetTitle(`Personalizado (${e.target.value} × ${heightMm} mm)`);
                    setImpositionResult(null);
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-sm font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-[var(--mt)]">Altura (mm)</label>
                <input
                  type="number"
                  min="10"
                  max="5000"
                  value={heightMm}
                  onChange={(e) => {
                    setHeightMm(Math.max(1, Number(e.target.value)));
                    setSelectedPresetId('custom');
                    setPresetTitle(`Personalizado (${widthMm} × ${e.target.value} mm)`);
                    setImpositionResult(null);
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-sm font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[var(--bd)]">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-rose-400">
                  Sangria Externa (+mm)
                </label>
                <select
                  value={sangriaMm}
                  onChange={(e) => {
                    setSangriaMm(Number(e.target.value));
                    setImpositionResult(null);
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-rose-500 focus:outline-hidden rounded-xl p-2.5"
                >
                  <option value={1}>1 mm (mínimo)</option>
                  <option value={2}>2 mm (cartões)</option>
                  <option value={3}>3 mm (padrão gráfica)</option>
                  <option value={5}>5 mm (pastas/livros)</option>
                  <option value={10}>10 mm (banners)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-emerald-400">
                  Segurança Interna (-mm)
                </label>
                <select
                  value={segurancaMm}
                  onChange={(e) => setSegurancaMm(Number(e.target.value))}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-emerald-500 focus:outline-hidden rounded-xl p-2.5"
                >
                  <option value={2}>2 mm</option>
                  <option value={3}>3 mm (recomendado)</option>
                  <option value={4}>4 mm (folhetos)</option>
                  <option value={5}>5 mm (muito seguro)</option>
                  <option value={10}>10 mm</option>
                </select>
              </div>
            </div>

            {/* Profile save */}
            <div className="pt-1">
              {showSavePrompt ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={saveTitleInput}
                    onChange={(e) => setSaveTitleInput(e.target.value)}
                    placeholder="Nome do gabarito..."
                    className="flex-1 bg-[var(--bg)] border border-[#0067f4] rounded-xl px-2.5 py-2 text-xs text-[var(--tx)] focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (saveTitleInput.trim()) {
                        saveCustomGabarito({
                          title: saveTitleInput.trim(),
                          widthMm,
                          heightMm,
                          sangriaMm,
                          segurancaMm,
                          notes: currentUser ? `Salvo por ${currentUser.name}` : undefined,
                        });
                        setSavedSuccess(true);
                        setShowSavePrompt(false);
                        setTimeout(() => setSavedSuccess(false), 2500);
                      }
                    }}
                    className="py-2 px-3 rounded-xl bg-[#0067f4] text-white text-xs font-semibold cursor-pointer"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSavePrompt(false)}
                    className="py-2 px-2.5 rounded-xl bg-[var(--sf2)] text-[var(--mt)] text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSaveTitleInput(presetTitle);
                    setShowSavePrompt(true);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-[var(--sf3)] hover:bg-[var(--sf2)] border border-[var(--bd)] text-[var(--tx)] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  {savedSuccess ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-semibold">Gabarito Salvo no seu Perfil!</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5 text-[#0067f4]" />
                      <span>Salvar Gabarito no Perfil</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Tabs for Imposition or Visual Guide */}
        <div className="lg:col-span-7 space-y-5">
          {/* Main Visual Display (Canvas + Artwork + Guides) */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 flex flex-col items-center">
            <div className="w-full flex flex-wrap items-center justify-between gap-2 pb-3 mb-2 border-b border-[var(--bd)] text-xs">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="font-bold text-[var(--tx)] flex items-center gap-1.5 truncate">
                  <FileCheck2 className="w-4 h-4 text-[#0067f4] shrink-0" />
                  <span className="truncate">{presetTitle}</span>
                </span>

                {/* Frente / Verso toggle pills */}
                <div className="flex items-center p-0.5 rounded-lg bg-[var(--sf2)] border border-[var(--bd)]">
                  <button
                    onClick={() => setActivePreviewSide('frente')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                      activePreviewSide === 'frente'
                        ? 'bg-[#0067f4] text-white shadow-xs'
                        : 'text-[var(--mt)] hover:text-white'
                    }`}
                  >
                    Frente {uploadedFilesFront.length > 0 ? '✓' : ''}
                  </button>
                  <button
                    onClick={() => setActivePreviewSide('verso')}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all ${
                      activePreviewSide === 'verso'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-[var(--mt)] hover:text-white'
                    }`}
                  >
                    Verso {uploadedFilesVerso.length > 0 ? '✓' : ''}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowGuides(!showGuides)}
                  className="p-1.5 px-2.5 rounded-lg border border-[var(--bd)] bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[11px] text-[var(--tx)] flex items-center gap-1 transition-colors"
                  title="Ocultar ou mostrar guias de corte e sangria sobre a imagem"
                >
                  {showGuides ? (
                    <>
                      <EyeOff className="w-3 h-3 text-[var(--mt)]" />
                      <span>Ocultar Linhas</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3 h-3 text-[#0067f4]" />
                      <span>Mostrar Linhas</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsPreviewFullscreen((v) => !v)}
                  className="p-1.5 rounded-lg border border-[var(--bd)] bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[#60a5fa] flex items-center justify-center transition-colors"
                  title={isPreviewFullscreen ? 'Sair da tela cheia' : 'Ampliar gabarito em tela cheia'}
                >
                  {isPreviewFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
                <span className="text-[var(--mt)] font-mono text-[11px]">
                  {totalW} × {totalH} mm
                </span>
              </div>
            </div>

            <div
              data-glass-skip=""
              className={
                isPreviewFullscreen
                  ? 'fixed inset-0 z-[160] bg-slate-950/95 pt-safe pb-safe flex flex-col'
                  : 'w-full max-w-md aspect-4/3 rounded-xl overflow-hidden border border-[var(--bd)] flex items-center justify-center bg-[#0B1930] relative shadow-inner'
              }
            >
              {isPreviewFullscreen && (
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-slate-900/95 text-white shrink-0">
                  <span className="text-xs font-bold truncate">
                    {presetTitle} · {totalW} × {totalH} mm
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsPreviewFullscreen(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0067f4] text-white text-xs font-bold"
                  >
                    <Minimize2 className="w-4 h-4" />
                    <span>Fechar</span>
                  </button>
                </div>
              )}
              <TransformWrapper
                initialScale={1}
                minScale={0.75}
                maxScale={4}
                centerOnInit
                pinch={{ step: 5 }}
                wheel={{ disabled: true }}
                doubleClick={{ mode: 'toggle', step: 1.5 }}
              >
                <TransformComponent
                  wrapperStyle={{ width: '100%', height: '100%', flex: 1 }}
                  contentStyle={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: isPreviewFullscreen ? '16px' : '0px' }}
                >
                  <canvas
                    ref={canvasRef}
                    width={500}
                    height={375}
                    className="max-w-full max-h-full object-contain"
                  />
                </TransformComponent>
              </TransformWrapper>
            </div>

            {/* Color Legend */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full mt-4 text-[11px]">
              <div className="p-2.5 rounded-xl bg-[var(--sf2)] border border-[var(--bd)] flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-xs border-2 border-dashed border-rose-500 bg-rose-500/10 shrink-0" />
                <div>
                  <p className="font-bold text-rose-400">Sangria (+{sangriaMm}mm)</p>
                  <p className="text-[10px] text-[var(--mt)]">Fundo estendido até aqui</p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[var(--sf2)] border border-[var(--bd)] flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-xs border-2 border-solid border-[#0067f4] bg-[#0067f4]/10 shrink-0" />
                <div>
                  <p className="font-bold text-[#60a5fa]">Linha de Corte</p>
                  <p className="text-[10px] text-[var(--mt)]">Corte exato da guilhotina</p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-[var(--sf2)] border border-[var(--bd)] flex items-center gap-2">
                <div className="w-3.5 h-3.5 rounded-xs border-2 border-dashed border-emerald-500 bg-emerald-500/10 shrink-0" />
                <div>
                  <p className="font-bold text-emerald-400">Área Segura (-{segurancaMm}mm)</p>
                  <p className="text-[10px] text-[var(--mt)]">Textos e logos protegidos</p>
                </div>
              </div>
            </div>
          </div>

          {/* Tab 1: Imposition Section (Montar na Folha de Impressão) */}
          {activeTab === 'montar_folha' && (
            <div className="bg-[var(--sf)] border border-[#0067f4]/40 rounded-2xl p-5 md:p-6 space-y-5 shadow-lg">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--bd)]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#60a5fa] bg-[#001b4a] px-2.5 py-0.5 rounded-full border border-[#0067f4]/30">
                    Montagem Automática na Folha
                  </span>
                  <h3 className="text-xl font-bold text-white tracking-tight mt-1">
                    Configuração da Folha de Impressão
                  </h3>
                </div>

                <div className="bg-[#001b4a]/70 border border-[#0067f4]/40 px-3.5 py-2 rounded-xl text-right">
                  <p className="text-[10px] text-[#8b93a4]">Capacidade da Folha</p>
                  <p className="text-base font-black text-white flex items-center justify-end gap-1.5">
                    <span className="text-[#60a5fa]">{sheetTotalPoses}</span>
                    <span className="text-xs font-normal text-[#8b93a4]">poses</span>
                  </p>
                </div>
              </div>

              {/* Sheet Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[var(--mt)]">Formato da Folha</label>
                  <select
                    value={sheetFormat}
                    onChange={(e) => {
                      setSheetFormat(e.target.value as SheetFormat | 'custom');
                      setImpositionResult(null);
                    }}
                    className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
                  >
                    <option value="SRA3">SRA3 (320 × 450 mm) - Gráfica Rápida</option>
                    <option value="A3">A3 (297 × 420 mm)</option>
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="Carta">Carta (215.9 × 279.4 mm)</option>
                    <option value="custom">Personalizado (mm)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[var(--mt)]">
                    Espaçamento entre Poses
                  </label>
                  <select
                    value={gapMm}
                    onChange={(e) => {
                      setGapMm(Number(e.target.value));
                      setImpositionResult(null);
                    }}
                    className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
                  >
                    <option value={0}>0 mm (Corte Compartilhado)</option>
                    <option value={2}>2 mm (Faca Dupla Pequena)</option>
                    <option value={3}>3 mm (Faca Dupla Padrão)</option>
                    <option value={4}>4 mm (Duplo Corte Amplo)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-[var(--mt)]">
                    Margem da Folha / Pinça (mm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={marginMm}
                    onChange={(e) => {
                      setMarginMm(Math.max(0, Number(e.target.value)));
                      setImpositionResult(null);
                    }}
                    className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
                  />
                </div>
              </div>

              {/* Custom sheet inputs if selected */}
              {sheetFormat === 'custom' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-[#0B1930]/60 rounded-xl border border-[var(--bd)]">
                  <div>
                    <label className="text-[10px] text-[var(--mt)]">Largura da Folha (mm)</label>
                    <input
                      type="number"
                      value={customSheetW}
                      onChange={(e) => {
                        setCustomSheetW(Math.max(50, Number(e.target.value)));
                        setImpositionResult(null);
                      }}
                      className="w-full bg-black text-white text-xs rounded-lg p-2 border border-[var(--bd)] mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] text-[var(--mt)]">Altura da Folha (mm)</label>
                    <input
                      type="number"
                      value={customSheetH}
                      onChange={(e) => {
                        setCustomSheetH(Math.max(50, Number(e.target.value)));
                        setImpositionResult(null);
                      }}
                      className="w-full bg-black text-white text-xs rounded-lg p-2 border border-[var(--bd)] mt-1"
                    />
                  </div>
                </div>
              )}

              {/* Special Prepress Options: Cut Marks, Cut Marks ONLY Front, Auto-Rotate, Tiragem */}
              <div className="p-3.5 rounded-xl bg-[#001b4a]/40 border border-[#0067f4]/30 space-y-3">
                <p className="text-[11px] font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Scissors className="w-3.5 h-3.5 text-[#0067f4]" />
                  <span>Opções Profissionais de Guilhotina & Acabamento</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs text-[var(--tx)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cutMarks}
                        onChange={(e) => setCutMarks(e.target.checked)}
                        className="rounded bg-[#0B1930] border-[var(--bd)] text-[#0067f4] focus:ring-0 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-medium text-white">
                        Incluir marcas de corte para guilhotina
                      </span>
                    </label>

                    {/* NEW: Cortar apenas na frente */}
                    <label className="flex items-start gap-2 text-xs text-[var(--tx)] cursor-pointer pl-6">
                      <input
                        type="checkbox"
                        checked={cutMarksOnlyFront}
                        onChange={(e) => setCutMarksOnlyFront(e.target.checked)}
                        disabled={!cutMarks}
                        className="rounded bg-[#0B1930] border-[var(--bd)] text-[#0067f4] focus:ring-0 w-4 h-4 cursor-pointer mt-0.5"
                      />
                      <div>
                        <span className="font-bold text-[#60a5fa] block">
                          Cortar apenas na frente (sem marcas no verso)
                        </span>
                        <span className="text-[10px] text-[var(--mt)] leading-tight block">
                          A guilhotina corta guiando-se pela frente. O verso fica 100% limpo, sem linhas pretas aparentes.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-[var(--tx)] cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={autoRotate}
                        onChange={(e) => setAutoRotate(e.target.checked)}
                        className="rounded bg-[#0B1930] border-[var(--bd)] text-[#0067f4] focus:ring-0 w-4 h-4 cursor-pointer"
                      />
                      <span className="flex items-center gap-1.5 text-white">
                        <RotateCw className="w-3.5 h-3.5 text-[#0067f4]" />
                        Girar poses automaticamente para maior aproveitamento
                      </span>
                    </label>
                  </div>

                  <div className="bg-[#0B1930]/70 p-3 rounded-xl border border-[var(--bd)] flex items-center justify-between gap-3">
                    <div>
                      <label className="text-[10px] text-[var(--mt)] font-semibold block">Tiragem Desejada</label>
                      <input
                        type="number"
                        min="1"
                        step="50"
                        value={targetQuantity}
                        onChange={(e) => setTargetQuantity(Math.max(1, Number(e.target.value)))}
                        className="w-24 bg-black text-white font-bold text-xs rounded-lg p-1.5 border border-[var(--bd)] mt-1"
                      />
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-[var(--mt)]">Folhas Necessárias</p>
                      <p className="text-sm font-bold text-emerald-400 mt-0.5">
                        {estimatedSheetsNeeded} folha(s) {sheetFormat}
                      </p>
                      {uploadedFilesVerso.length > 0 && (
                        <p className="text-[9px] text-[#8b93a4]">
                          {estimatedSheetsNeeded * 2} páginas (Frente e Verso)
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Layout Summary Pill */}
              <div className="p-3 rounded-xl bg-gradient-to-r from-[#001b4a]/60 to-[#0B1930] border border-[#0067f4]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#0067f4]" />
                  <span className="text-white font-medium">
                    Montagem: <strong>{sheetCols} colunas × {sheetRows} linhas</strong> ({sheetTotalPoses} poses por folha {isRotatedBest ? '• giro 90°' : '• sem giro'})
                    {uploadedFilesVerso.length > 0 ? ' • Duplex (Frente & Verso Casados)' : ''}
                  </span>
                </div>
                <div className="text-[11px] text-[#8b93a4]">
                  Sangria: +{sangriaMm}mm • Espaço: {gapMm}mm • Margem: {marginMm}mm
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  onClick={handleGenerateSheetPdf}
                  disabled={generatingPdf || sheetTotalPoses === 0}
                  className="min-h-[46px] py-3 px-4 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] text-white text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,103,244,0.35)] hover:shadow-[0_0_25px_rgba(0,103,244,0.5)] disabled:opacity-40 cursor-pointer"
                >
                  {generatingPdf ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Montando na Folha...</span>
                    </>
                  ) : (
                    <>
                      <Grid3X3 className="w-4 h-4" />
                      <span>Gerar Folha Pronta em PDF ({sheetTotalPoses} poses)</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleDownloadSinglePdf}
                  disabled={generatingPdf}
                  className="min-h-[46px] py-3 px-4 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-[var(--tx)] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4 text-sky-400" />
                  <span>Baixar 1 Peça {uploadedFilesVerso.length > 0 ? '(Frente & Verso)' : ''}</span>
                </button>
              </div>

              {/* Result Preview Box if generated */}
              {impositionResult && (
                <div className="mt-4 p-4 rounded-xl bg-[#0B1930] border border-emerald-500/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[var(--bd)]">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{impositionResult.info}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={impositionResult.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-xs font-semibold text-[var(--tx)] flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir PDF</span>
                      </a>
                      <a
                        href={impositionResult.url}
                        download={impositionResult.fileName}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0067f4] hover:bg-[#1b65f7] text-xs font-bold text-white flex items-center gap-1.5 transition-all shadow-md"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar ({formatBytes(impositionResult.sizeBytes)})</span>
                      </a>
                    </div>
                  </div>

                  <div className="rounded-xl overflow-hidden border border-[var(--bd)] bg-black">
                    <iframe
                      src={impositionResult.url}
                      title="Pré-visualização da Folha de Impressão Montada"
                      className="w-full h-[450px] border-0"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Gabarito Único Info Box */}
          {activeTab === 'gabarito' && (
            <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-4">
              <h3 className="text-xs font-bold text-[var(--tx)] uppercase tracking-wider">
                Resumo Técnico para Criação & Envio
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-[var(--bd)]">
                  <p className="text-[10px] font-semibold text-[var(--mt)]">Corte Final</p>
                  <p className="text-sm font-bold text-[var(--tx)] mt-0.5">{widthMm} × {heightMm} mm</p>
                  <p className="text-[10px] text-[var(--mt)]">Tamanho do produto</p>
                </div>

                <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-rose-500/30">
                  <p className="text-[10px] font-semibold text-rose-400">Total com Sangria</p>
                  <p className="text-sm font-bold text-[var(--tx)] mt-0.5">{totalW} × {totalH} mm</p>
                  <p className="text-[10px] text-rose-400/80">+{sangriaMm}mm em cada lado</p>
                </div>

                <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-emerald-500/30">
                  <p className="text-[10px] font-semibold text-emerald-400">Área Útil Segura</p>
                  <p className="text-sm font-bold text-[var(--tx)] mt-0.5">{safeW} × {safeH} mm</p>
                  <p className="text-[10px] text-emerald-400/80">-{segurancaMm}mm das bordas</p>
                </div>

                <div className="p-3 rounded-xl bg-[#0B1930]/90 border border-sky-500/30">
                  <p className="text-[10px] font-semibold text-sky-400">Tamanho 300 DPI</p>
                  <p className="text-sm font-bold text-[var(--tx)] mt-0.5">{pxW300} × {pxH300} px</p>
                  <p className="text-[10px] text-sky-400/80">Photoshop / Canva</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  onClick={handleDownloadSinglePdf}
                  disabled={generatingPdf}
                  className="py-2.5 px-4 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{generatingPdf ? 'Gerando PDF...' : 'Baixar Gabarito em PDF (Vetorial)'}</span>
                </button>

                <button
                  onClick={handleDownloadPng}
                  className="py-2.5 px-4 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-[var(--tx)] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <FileImage className="w-4 h-4 text-sky-400" />
                  <span>Baixar Guia Visual em Imagem (PNG)</span>
                </button>
              </div>

              <div className="flex items-start gap-2 text-xs text-[var(--mt)] bg-[var(--sf2)] p-3 rounded-xl border border-[var(--bd)]">
                <HelpCircle className="w-4 h-4 text-[#0067f4] shrink-0 mt-0.5" />
                <p>
                  <strong>Dica de Pré-Impressão:</strong> Ao imprimir frente e verso, a opção <strong>"Cortar apenas na frente"</strong> garante que qualquer variação de puxada de papel da impressora não faça marcas pretas aparecerem no verso do impresso final.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* PDF Page Selector Modal (inspect all pages before confirming) */}
      <PdfPageSelectorModal
        isOpen={!!pendingPdfFile}
        fileItem={pendingPdfFile}
        onClose={() => {
          setPendingPdfFile(null);
          setPendingPdfTarget(null);
        }}
        onConfirm={handleConfirmPdfPage}
        title={`Selecionar Páginas do PDF para ${pendingPdfTarget === 'frente' ? 'Frente' : 'Verso'}`}
        subtitle="Selecione uma ou várias páginas do PDF para adicionar às artes de impressão."
        confirmLabel={`Adicionar Páginas Selecionadas`}
        mode="multiple"
      />
    </div>
  );
};
