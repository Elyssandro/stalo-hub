import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Contrast,
  Copy,
  Download,
  Eye,
  FileCheck,
  FileCode,
  FileSearch,
  FileText,
  Grid3X3,
  Image as ImageIcon,
  Info,
  Layers,
  Loader2,
  Maximize2,
  Package,
  RefreshCw,
  Scissors,
  ShieldOff,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { formatBytes } from '../../lib/pdfUtils';
import { renderPdfPageThumbnail } from '../../lib/pdfThumbnail';
import {
  assertValidPdfBuffer,
  computePosterPlan,
  convertPdfToGrayscale,
  createExtractedImagesZip,
  ExtractedPdfImageItem,
  extractEmbeddedPdfImages,
  ExtractPdfImagesResult,
  extractPdfTextStructured,
  ExtractPdfTextResult,
  flattenPdfDocument,
  FlattenPdfResult,
  getPdfPageCountQuick,
  inspectPdfMetadata,
  inspectPdfPageOrientations,
  inspectPdfWebStructure,
  OptimizePdfWebResult,
  optimizePdfForWeb,
  OverlayPositionPreset,
  overlayPdfPages,
  PageContentFitMode,
  PAPER_PRESETS_MM,
  PaperPresetId,
  PdfMetadataInspection,
  PdfPageMetricSummary,
  PdfPosterOptions,
  PdfWebInspection,
  RemoveMetadataOptions,
  RemoveMetadataResult,
  removePdfMetadata,
  resizePdfPages,
  runSelectiveOcrForPages,
  splitDoublePdfPages,
  tilePdfToPoster,
  updatePdfMetadata,
} from '../../lib/pdfAdvancedOperations';
import { PdfAdvancedToolMode } from '../../types/hub';

interface LoadedPdfDoc {
  name: string;
  sizeBytes: number;
  buffer: ArrayBuffer;
  pageCount: number;
  previewUrl: string | null;
}

interface GeneratedArtifactOutput {
  fileName: string;
  bytes: Uint8Array;
  mimeType: string;
  url: string;
  summary: string;
}

interface PdfAdvancedSuiteToolProps {
  mode: PdfAdvancedToolMode;
  toolId: string;
}

const MODE_META: Record<
  PdfAdvancedToolMode,
  {
    title: string;
    subtitle: string;
    acceptMultiple?: boolean;
  }
> = {
  sobrepor: {
    title: 'Sobrepor PDF',
    subtitle:
      'Combine um PDF secundário (logotipo, carimbo, assinatura ou folha timbrada) sobre ou sob as páginas do PDF principal com controle de posição, escala e opacidade.',
  },
  redimensionar_paginas: {
    title: 'Alterar tamanho das páginas PDF',
    subtitle:
      'Modifique as dimensões físicas (MediaBox/CropBox) das páginas para A4, A3, A5, Carta, Ofício, SRA3 ou medida personalizada em mm, preservando vetores.',
  },
  extrair_imagens: {
    title: 'Extrair imagens do PDF',
    subtitle:
      'Inspecione objetos XObject reais embutidos no documento e extraia imagens em resolução nativa (JPEG DCTDecode e PNG sem perdas), individualmente ou em ZIP.',
  },
  extrair_texto: {
    title: 'Extrair texto do PDF',
    subtitle:
      'Extraia texto nativo preservando parágrafos, copie ou exporte em TXT/Markdown, e execute OCR seletivo quando houver páginas digitalizadas.',
  },
  poster: {
    title: 'PDF em Pôster',
    subtitle:
      'Divida uma página grande em várias folhas menores para impressão e colagem com grade configurável, escala, sobreposição, marcas de corte e identificação das partes.',
  },
  dividir_paginas_duplas: {
    title: 'Cortar páginas duplas ao meio',
    subtitle:
      'Separe spreads e páginas duplas (paisagem ou retrato) em páginas sequenciais individuais com detecção automática, linha de corte ajustável e margem de segurança.',
  },
  achatar: {
    title: 'Achatar PDF',
    subtitle:
      'Escolha entre achatamento estrutural (incorporando formulários e anotações mantendo textos pesquisáveis) ou rasterização opcional da página em imagem fixa.',
  },
  tons_cinza: {
    title: 'PDF em tons de cinza',
    subtitle:
      'Converta todas as páginas ou apenas páginas específicas para escala de cinza luminância BT.601 mantendo exatamente o tamanho físico original.',
  },
  metadados: {
    title: 'Editar metadados PDF',
    subtitle:
      'Visualize e edite Título, Autor, Assunto, Palavras-chave, Criador e Produtor diretamente no cabeçalho do documento PDF.',
  },
  remover_metadados: {
    title: 'Remover metadados PDF',
    subtitle:
      'Inspecione entradas /Info, XMP do catálogo e dados proprietários (/PieceInfo), remova seletivamente o que desejar e veja eventuais objetos embutidos.',
  },
  otimizar_web: {
    title: 'Otimizar PDF para Web',
    subtitle:
      'Analise a árvore interna de objetos, compacte com Object Streams (PDF 1.5+), remova objetos órfãos opcionais e compare o ganho real de bytes.',
  },
  color_bars: {
    title: 'Barras de Controle e Marcas',
    subtitle:
      'Injeção de barras de cor (CMYK densidade), escalas e marcas de registro/corte em arquivos PDF para pré-impressão.',
  },
};

function bytesToBlobUrl(bytes: Uint8Array, mimeType: string): string {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  return URL.createObjectURL(new Blob([safeCopy], { type: mimeType }));
}

function triggerDownloadUrl(url: string, fileName: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

const POSITION_PRESETS: { id: OverlayPositionPreset; label: string }[] = [
  { id: 'top_left', label: 'Sup. Esq.' },
  { id: 'top_center', label: 'Sup. Centro' },
  { id: 'top_right', label: 'Sup. Dir.' },
  { id: 'center_left', label: 'Meio Esq.' },
  { id: 'center', label: 'Centro' },
  { id: 'center_right', label: 'Meio Dir.' },
  { id: 'bottom_left', label: 'Inf. Esq.' },
  { id: 'bottom_center', label: 'Inf. Centro' },
  { id: 'bottom_right', label: 'Inf. Dir.' },
  { id: 'custom', label: 'Posição X/Y (mm)' },
];

export const PdfAdvancedSuiteTool: React.FC<PdfAdvancedSuiteToolProps> = ({ mode, toolId }) => {
  const { recordToolActivity, registerSessionArtifact } = useHub();
  const meta = MODE_META[mode];

  const mainInputRef = useRef<HTMLInputElement>(null);
  const overlayInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [primaryDoc, setPrimaryDoc] = useState<LoadedPdfDoc | null>(null);
  const [overlayDoc, setOverlayDoc] = useState<LoadedPdfDoc | null>(null);
  const [isDraggingPrimary, setIsDraggingPrimary] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [output, setOutput] = useState<GeneratedArtifactOutput | null>(null);

  // Shared page target controls
  const [applyTo, setApplyTo] = useState<'all' | 'selected'>('all');
  const [selectedPages, setSelectedPages] = useState('1');

  // 01. Sobrepor PDF states
  const [ovPosition, setOvPosition] = useState<OverlayPositionPreset>('center');
  const [ovOffsetXMm, setOvOffsetXMm] = useState(0);
  const [ovOffsetYMm, setOvOffsetYMm] = useState(0);
  const [ovScale, setOvScale] = useState(1.0);
  const [ovOpacity, setOvOpacity] = useState(0.85);
  const [ovLayer, setOvLayer] = useState<'front' | 'back'>('front');
  const [ovPageMode, setOvPageMode] = useState<'single' | 'cycle' | 'match_or_last'>('single');
  const [ovPageNumber, setOvPageNumber] = useState(1);

  // 02. Redimensionar páginas states
  const [resizePreset, setResizePreset] = useState<PaperPresetId>('A4');
  const [resizeCustomW, setResizeCustomW] = useState(210);
  const [resizeCustomH, setResizeCustomH] = useState(297);
  const [resizeOrientation, setResizeOrientation] = useState<'portrait' | 'landscape' | 'auto'>('portrait');
  const [resizeFit, setResizeFit] = useState<PageContentFitMode>('proportional_fit');
  const [resizeCenter, setResizeCenter] = useState(true);

  // 03. Extrair imagens states
  const [imgExtractResult, setImgExtractResult] = useState<ExtractPdfImagesResult | null>(null);
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());
  const [imgPreviewUrls, setImgPreviewUrls] = useState<Record<string, string>>({});
  const [zipBusy, setZipBusy] = useState(false);

  // 04. Extrair texto states
  const [preserveParagraphs, setPreserveParagraphs] = useState(true);
  const [textResult, setTextResult] = useState<ExtractPdfTextResult | null>(null);
  const [ocrMap, setOcrMap] = useState<Record<number, string>>({});
  const [ocrRunning, setOcrRunning] = useState(false);
  const [textViewTab, setTextViewTab] = useState<'separated' | 'native' | 'ocr'>('separated');
  const [copiedText, setCopiedText] = useState(false);

  // 05. PDF em Pôster states
  const [posterPageNum, setPosterPageNum] = useState(1);
  const [posterSheetPreset, setPosterSheetPreset] = useState<PaperPresetId>('A4');
  const [posterSheetW, setPosterSheetW] = useState(210);
  const [posterSheetH, setPosterSheetH] = useState(297);
  const [posterSheetOrient, setPosterSheetOrient] = useState<'portrait' | 'landscape'>('portrait');
  const [posterMode, setPosterMode] = useState<'grid' | 'scale'>('grid');
  const [posterCols, setPosterCols] = useState(2);
  const [posterRows, setPosterRows] = useState(2);
  const [posterScalePct, setPosterScalePct] = useState(200);
  const [posterOverlapMm, setPosterOverlapMm] = useState(10);
  const [posterMarginMm, setPosterMarginMm] = useState(10);
  const [posterCropMarks, setPosterCropMarks] = useState(true);
  const [posterTileLabels, setPosterTileLabels] = useState(true);

  // 06. Dividir páginas duplas states
  const [splitInspection, setSplitInspection] = useState<{
    totalPages: number;
    landscapeCount: number;
    portraitCount: number;
    pages: PdfPageMetricSummary[];
  } | null>(null);
  const [splitDir, setSplitDir] = useState<'auto' | 'vertical' | 'horizontal'>('auto');
  const [splitOnlyLandscape, setSplitOnlyLandscape] = useState(true);
  const [splitPosPct, setSplitPosPct] = useState(50);
  const [splitSafetyMm, setSplitSafetyMm] = useState(0);
  const [splitOrder, setSplitOrder] = useState<'ltr' | 'rtl'>('ltr');
  const [splitPreviewPageIdx, setSplitPreviewPageIdx] = useState(1);
  const [splitPreviewThumb, setSplitPreviewThumb] = useState<string | null>(null);

  // 07. Achatar PDF states
  const [flattenMode, setFlattenMode] = useState<'structural' | 'rasterize'>('structural');
  const [flattenForms, setFlattenForms] = useState(true);
  const [flattenAnnots, setFlattenAnnots] = useState(true);
  const [keepLinkAnnots, setKeepLinkAnnots] = useState(true);
  const [flattenRasterDpi, setFlattenRasterDpi] = useState(150);
  const [flattenRasterFormat, setFlattenRasterFormat] = useState<'jpeg' | 'png'>('jpeg');
  const [flattenReport, setFlattenReport] = useState<FlattenPdfResult | null>(null);

  // 08. Tons de cinza states
  const [grayDpi, setGrayDpi] = useState(200);
  const [grayContrast, setGrayContrast] = useState(1.0);

  // 09. Metadados states
  const [metaInspection, setMetaInspection] = useState<PdfMetadataInspection | null>(null);
  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [metaSubject, setMetaSubject] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');
  const [metaCreator, setMetaCreator] = useState('');
  const [metaProducer, setMetaProducer] = useState('');

  // 10. Remover Metadados states
  const [rmOpts, setRmOpts] = useState<RemoveMetadataOptions>({
    removeTitle: true,
    removeAuthor: true,
    removeSubject: true,
    removeKeywords: true,
    removeCreator: true,
    removeProducer: true,
    removeDates: true,
    removeCustomKeys: true,
    removeXmp: true,
    removePieceInfo: true,
  });
  const [rmResult, setRmResult] = useState<RemoveMetadataResult | null>(null);

  // 11. Otimizar Web states
  const [webInspection, setWebInspection] = useState<PdfWebInspection | null>(null);
  const [webUseObjStreams, setWebUseObjStreams] = useState(true);
  const [webCleanRebuild, setWebCleanRebuild] = useState(false);
  const [webStripPieceInfo, setWebStripPieceInfo] = useState(true);
  const [webStripXmp, setWebStripXmp] = useState(false);
  const [webResult, setWebResult] = useState<OptimizePdfWebResult | null>(null);

  // Cleanup URLs when mode resets or unmount
  const revokeOutputUrl = (target: GeneratedArtifactOutput | null) => {
    if (target?.url) URL.revokeObjectURL(target.url);
  };

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    // Reset per-tool transient results cleanly when switching tools
    revokeOutputUrl(output);
    setOutput(null);
    setErrorMsg(null);
    setPrimaryDoc(null);
    setOverlayDoc(null);
    setImgExtractResult(null);
    setTextResult(null);
    setOcrMap({});
    setSplitInspection(null);
    setFlattenReport(null);
    setMetaInspection(null);
    setRmResult(null);
    setWebInspection(null);
    setWebResult(null);
    setApplyTo('all');
    setSelectedPages('1');
  }, [mode]);

  useEffect(() => {
    // Release extracted image object URLs on replacement/unmount
    return () => {
      Object.values(imgPreviewUrls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [imgPreviewUrls]);

  const registerOutputAndHistory = (
    fileName: string,
    bytes: Uint8Array,
    mimeType: string,
    summary: string,
    filesCount = 1
  ) => {
    revokeOutputUrl(output);
    const url = bytesToBlobUrl(bytes, mimeType);
    setOutput({ fileName, bytes, mimeType, url, summary });

    const safeCopy = new Uint8Array(bytes.byteLength);
    safeCopy.set(bytes);
    const blob = new Blob([safeCopy], { type: mimeType });
    registerSessionArtifact({
      fileName,
      mimeType,
      sizeBytes: bytes.byteLength,
      toolId,
      blob,
    });
    recordToolActivity(toolId, filesCount, 'sucesso', summary);
  };

  const loadPdfFile = async (file: File, target: 'primary' | 'overlay') => {
    setErrorMsg(null);
    try {
      const buffer = await file.arrayBuffer();
      assertValidPdfBuffer(buffer, file.name);
      const pageCount = await getPdfPageCountQuick(buffer);
      if (pageCount <= 0) {
        throw new Error('O PDF não contém páginas válidas.');
      }
      const previewUrl = await renderPdfPageThumbnail(buffer, 1, 560);
      const loaded: LoadedPdfDoc = {
        name: file.name,
        sizeBytes: file.size,
        buffer,
        pageCount,
        previewUrl,
      };

      if (target === 'overlay') {
        setOverlayDoc(loaded);
        setOvPageNumber(1);
        return;
      }

      revokeOutputUrl(output);
      setOutput(null);
      setPrimaryDoc(loaded);
      setImgExtractResult(null);
      setTextResult(null);
      setOcrMap({});
      setFlattenReport(null);
      setRmResult(null);
      setWebResult(null);
      setPosterPageNum(1);

      // Run auto-inspections per tool
      if (mode === 'dividir_paginas_duplas') {
        const insp = await inspectPdfPageOrientations(buffer);
        setSplitInspection(insp);
        const firstLandscape = insp.pages.find((p) => p.isLandscape)?.pageNumber ?? 1;
        setSplitPreviewPageIdx(firstLandscape);
        const thumb = await renderPdfPageThumbnail(buffer, firstLandscape, 560);
        setSplitPreviewThumb(thumb);
      } else if (mode === 'metadados' || mode === 'remover_metadados') {
        const metaInfo = await inspectPdfMetadata(buffer);
        setMetaInspection(metaInfo);
        setMetaTitle(metaInfo.title);
        setMetaAuthor(metaInfo.author);
        setMetaSubject(metaInfo.subject);
        setMetaKeywords(metaInfo.keywords);
        setMetaCreator(metaInfo.creator);
        setMetaProducer(metaInfo.producer);
      } else if (mode === 'otimizar_web') {
        const wInfo = await inspectPdfWebStructure(buffer);
        setWebInspection(wInfo);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao ler o arquivo PDF.';
      setErrorMsg(msg);
      recordToolActivity(toolId, 1, 'erro', msg);
    }
  };

  // Update split preview thumbnail when user changes preview page
  useEffect(() => {
    if (mode === 'dividir_paginas_duplas' && primaryDoc && splitPreviewPageIdx >= 1) {
      let active = true;
      renderPdfPageThumbnail(primaryDoc.buffer, splitPreviewPageIdx, 560).then((thumb) => {
        if (active) setSplitPreviewThumb(thumb);
      });
      return () => {
        active = false;
      };
    }
  }, [mode, primaryDoc, splitPreviewPageIdx]);

  // Update poster preview thumbnail when user switches source page
  const [posterPageThumb, setPosterPageThumb] = useState<string | null>(null);
  useEffect(() => {
    if (mode === 'poster' && primaryDoc && posterPageNum >= 1) {
      let active = true;
      renderPdfPageThumbnail(primaryDoc.buffer, posterPageNum, 480).then((thumb) => {
        if (active) setPosterPageThumb(thumb);
      });
      return () => {
        active = false;
      };
    } else {
      setPosterPageThumb(null);
    }
  }, [mode, primaryDoc, posterPageNum]);

  // Live Poster Plan calculation
  const posterPlan = useMemo(() => {
    if (mode !== 'poster' || !primaryDoc) return null;
    // Approximate A4 aspect if page metrics aren't separately fetched; let's use exact metrics via state below
    return computePosterPlan(595.28, 841.89, {
      pageNumber: posterPageNum,
      sheetPreset: posterSheetPreset,
      sheetWidthMm: posterSheetW,
      sheetHeightMm: posterSheetH,
      sheetOrientation: posterSheetOrient,
      marginMm: posterMarginMm,
      overlapMm: posterOverlapMm,
      mode: posterMode,
      cols: posterCols,
      rows: posterRows,
      scalePercent: posterScalePct,
      addCropMarks: posterCropMarks,
      addTileLabels: posterTileLabels,
    });
  }, [
    mode,
    primaryDoc,
    posterPageNum,
    posterSheetPreset,
    posterSheetW,
    posterSheetH,
    posterSheetOrient,
    posterMarginMm,
    posterOverlapMm,
    posterMode,
    posterCols,
    posterRows,
    posterScalePct,
    posterCropMarks,
    posterTileLabels,
  ]);

  const [primaryPageMetrics, setPrimaryPageMetrics] = useState<PdfPageMetricSummary[]>([]);
  useEffect(() => {
    if (primaryDoc) {
      inspectPdfPageOrientations(primaryDoc.buffer)
        .then((r) => setPrimaryPageMetrics(r.pages))
        .catch(() => setPrimaryPageMetrics([]));
    } else {
      setPrimaryPageMetrics([]);
    }
  }, [primaryDoc]);

  const exactPosterPlan = useMemo(() => {
    if (mode !== 'poster' || !primaryDoc) return null;
    const m = primaryPageMetrics[posterPageNum - 1] ?? { widthMm: 210, heightMm: 297 };
    return computePosterPlan((m.widthMm * 72) / 25.4, (m.heightMm * 72) / 25.4, {
      pageNumber: posterPageNum,
      sheetPreset: posterSheetPreset,
      sheetWidthMm: posterSheetW,
      sheetHeightMm: posterSheetH,
      sheetOrientation: posterSheetOrient,
      marginMm: posterMarginMm,
      overlapMm: posterOverlapMm,
      mode: posterMode,
      cols: posterCols,
      rows: posterRows,
      scalePercent: posterScalePct,
      addCropMarks: posterCropMarks,
      addTileLabels: posterTileLabels,
    });
  }, [
    mode,
    primaryDoc,
    primaryPageMetrics,
    posterPageNum,
    posterSheetPreset,
    posterSheetW,
    posterSheetH,
    posterSheetOrient,
    posterMarginMm,
    posterOverlapMm,
    posterMode,
    posterCols,
    posterRows,
    posterScalePct,
    posterCropMarks,
    posterTileLabels,
  ]);

  const baseName = primaryDoc ? primaryDoc.name.replace(/\.pdf$/i, '') : 'documento';

  const startProcessingWrapper = async (fn: (signal: AbortSignal) => Promise<void>) => {
    setErrorMsg(null);
    setProcessing(true);
    setProgressPct(5);
    setProgressMsg('Iniciando processamento local...');
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      await fn(ac.signal);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Ocorreu uma falha durante o processamento.';
      setErrorMsg(msg);
      recordToolActivity(toolId, primaryDoc ? 1 : 0, 'erro', msg);
    } finally {
      setProcessing(false);
      abortRef.current = null;
    }
  };

  // =========================================================
  // HANDLERS PER TOOL
  // =========================================================
  const handleRunSobrepor = () => {
    if (!primaryDoc || !overlayDoc) {
      setErrorMsg('Envie o PDF principal e o PDF de sobreposição para continuar.');
      return;
    }
    startProcessingWrapper(async (signal) => {
      const res = await overlayPdfPages(
        primaryDoc.buffer,
        overlayDoc.buffer,
        {
          position: ovPosition,
          offsetXMm: ovOffsetXMm,
          offsetYMm: ovOffsetYMm,
          scale: ovScale,
          opacity: ovOpacity,
          overlayPageMode: ovPageMode,
          overlayPageNumber: ovPageNumber,
          applyTo,
          selectedPages,
          layer: ovLayer,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      registerOutputAndHistory(
        `${baseName}_sobreposto.pdf`,
        res.bytes,
        'application/pdf',
        `Sobreposição aplicada em ${res.appliedPages.length} de ${res.totalPages} página(s).`,
        2
      );
    });
  };

  const handleRunRedimensionar = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const res = await resizePdfPages(
        primaryDoc.buffer,
        {
          preset: resizePreset,
          customWidthMm: resizeCustomW,
          customHeightMm: resizeCustomH,
          orientation: resizeOrientation,
          contentFit: resizeFit,
          centerContent: resizeCenter,
          applyTo,
          selectedPages,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      registerOutputAndHistory(
        `${baseName}_${res.targetWidthMm}x${res.targetHeightMm}mm.pdf`,
        res.bytes,
        'application/pdf',
        `${res.resizedPages.length} página(s) redimensionadas para ${res.targetWidthMm} × ${res.targetHeightMm} mm.`
      );
    });
  };

  const handleRunExtrairImagens = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const res = await extractEmbeddedPdfImages(
        primaryDoc.buffer,
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );

      Object.values(imgPreviewUrls).forEach((u) => URL.revokeObjectURL(u));
      const newUrls: Record<string, string> = {};
      const selIds = new Set<string>();
      for (const img of res.images) {
        newUrls[img.id] = bytesToBlobUrl(img.bytes, img.mimeType);
        selIds.add(img.id);
      }
      setImgPreviewUrls(newUrls);
      setSelectedImageIds(selIds);
      setImgExtractResult(res);
      recordToolActivity(
        toolId,
        1,
        'sucesso',
        `${res.images.length} imagem(ns) extraída(s); ${res.unsupported.length} objeto(s) com limitação.`
      );
    });
  };

  const handleDownloadSelectedImagesZip = async () => {
    if (!imgExtractResult) return;
    const chosen = imgExtractResult.images.filter((i) => selectedImageIds.has(i.id));
    if (chosen.length === 0) {
      setErrorMsg('Selecione pelo menos 1 imagem para exportar em ZIP.');
      return;
    }
    setZipBusy(true);
    try {
      const zipBytes = await createExtractedImagesZip(chosen);
      const url = bytesToBlobUrl(zipBytes, 'application/zip');
      const fileName = `${baseName}_imagens_${chosen.length}.zip`;
      triggerDownloadUrl(url, fileName);
      registerSessionArtifact({
        fileName,
        mimeType: 'application/zip',
        sizeBytes: zipBytes.byteLength,
        toolId,
        blob: new Blob([new Uint8Array(zipBytes)], { type: 'application/zip' }),
      });
      setTimeout(() => URL.revokeObjectURL(url), 15000);
    } finally {
      setZipBusy(false);
    }
  };

  const handleRunExtrairTexto = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const res = await extractPdfTextStructured(
        primaryDoc.buffer,
        {
          docTitle: baseName,
          applyTo,
          selectedPages,
          preserveParagraphs,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      setTextResult(res);
      setOcrMap({});
      setTextViewTab('separated');
      recordToolActivity(
        toolId,
        1,
        'sucesso',
        `Texto nativo extraído de ${res.pages.length} página(s).`
      );
    });
  };

  const handleRunOcrExtraction = async (scope: 'scanned_only' | 'all_listed') => {
    if (!primaryDoc || !textResult) return;
    const targetNums =
      scope === 'scanned_only'
        ? textResult.pages.filter((p) => p.isLikelyScanned).map((p) => p.pageNumber)
        : textResult.pages.map((p) => p.pageNumber);

    if (targetNums.length === 0) {
      setErrorMsg('Todas as páginas analisadas já contêm texto nativo suficiente.');
      return;
    }

    setErrorMsg(null);
    setOcrRunning(true);
    setProgressPct(5);
    setProgressMsg('Iniciando mecanismo OCR local (Tesseract)...');
    const ac = new AbortController();
    abortRef.current = ac;
    try {
      const newOcr = await runSelectiveOcrForPages(
        primaryDoc.buffer,
        targetNums,
        'por+eng',
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        ac.signal
      );
      const merged: Record<number, string> = { ...ocrMap };
      newOcr.forEach((val, key) => {
        merged[key] = val;
      });
      setOcrMap(merged);
      setTextViewTab('separated');
      recordToolActivity(toolId, 1, 'sucesso', `OCR executado em ${newOcr.size} página(s).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha no reconhecimento OCR.');
    } finally {
      setOcrRunning(false);
      abortRef.current = null;
    }
  };

  const composedTextExports = useMemo(() => {
    if (!textResult) return { txt: '', md: '', ocrOnlyTxt: '' };
    const txtParts: string[] = [];
    const mdParts: string[] = [`# ${baseName}`, ''];
    const ocrOnlyParts: string[] = [];

    for (const p of textResult.pages) {
      const ocrText = ocrMap[p.pageNumber] || '';
      txtParts.push(`=== Página ${p.pageNumber} ===`);
      if (p.nativeText) {
        txtParts.push('[Texto Nativo do PDF]', p.nativeText);
      } else {
        txtParts.push('[Texto Nativo do PDF]', '(Nenhum texto vetorial nativo encontrado)');
      }
      if (ocrText) {
        txtParts.push('', '[Texto Reconhecido por OCR]', ocrText);
        ocrOnlyParts.push(`=== Página ${p.pageNumber} (OCR) ===\n${ocrText}`);
      }
      txtParts.push('');

      mdParts.push(`## Página ${p.pageNumber}`, '');
      if (p.nativeText) {
        mdParts.push('### Texto Nativo do PDF', '', ...p.nativeMarkdownLines.slice(1), '');
      }
      if (ocrText) {
        mdParts.push('### Texto Reconhecido por OCR', '', ocrText, '');
      }
    }

    return {
      txt: txtParts.join('\n').trim(),
      md: mdParts.join('\n').trim(),
      ocrOnlyTxt: ocrOnlyParts.join('\n\n').trim(),
    };
  }, [textResult, ocrMap, baseName]);

  const handleRunPoster = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const opts: PdfPosterOptions = {
        pageNumber: posterPageNum,
        sheetPreset: posterSheetPreset,
        sheetWidthMm: posterSheetW,
        sheetHeightMm: posterSheetH,
        sheetOrientation: posterSheetOrient,
        marginMm: posterMarginMm,
        overlapMm: posterOverlapMm,
        mode: posterMode,
        cols: posterCols,
        rows: posterRows,
        scalePercent: posterScalePct,
        addCropMarks: posterCropMarks,
        addTileLabels: posterTileLabels,
      };
      const res = await tilePdfToPoster(
        primaryDoc.buffer,
        opts,
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      registerOutputAndHistory(
        `${baseName}_poster_${res.plan.cols}x${res.plan.rows}.pdf`,
        res.bytes,
        'application/pdf',
        `Pôster montado em ${res.plan.totalSheets} folha(s) (${res.plan.cols}×${res.plan.rows}) a ${res.plan.effectiveScalePercent}% de escala.`
      );
    });
  };

  const handleRunSplitDouble = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const res = await splitDoublePdfPages(
        primaryDoc.buffer,
        {
          splitDirection: splitDir,
          onlyLandscape: splitOnlyLandscape,
          splitPositionPercent: splitPosPct,
          safetyMarginMm: splitSafetyMm,
          readingOrder: splitOrder,
          applyTo,
          selectedPages,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      registerOutputAndHistory(
        `${baseName}_paginas_individuais.pdf`,
        res.bytes,
        'application/pdf',
        `${res.splitCount} página(s) dupla(s) cortada(s); total final: ${res.outputPages} página(s).`
      );
    });
  };

  const handleRunFlatten = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const res = await flattenPdfDocument(
        primaryDoc.buffer,
        {
          mode: flattenMode,
          flattenForms: flattenForms,
          flattenAnnotations: flattenAnnots,
          keepLinkAnnotations: keepLinkAnnots,
          rasterDpi: flattenRasterDpi,
          rasterFormat: flattenRasterFormat,
          applyTo,
          selectedPages,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      setFlattenReport(res);
      registerOutputAndHistory(
        `${baseName}_achatado_${res.mode === 'structural' ? 'estrutural' : 'imagem'}.pdf`,
        res.bytes,
        'application/pdf',
        res.note
      );
    });
  };

  const handleRunGrayscale = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const res = await convertPdfToGrayscale(
        primaryDoc.buffer,
        {
          applyTo,
          selectedPages,
          dpi: grayDpi,
          contrast: grayContrast,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      registerOutputAndHistory(
        `${baseName}_tons_de_cinza.pdf`,
        res.bytes,
        'application/pdf',
        `${res.convertedPages.length} de ${res.totalPages} página(s) convertida(s) para tons de cinza mantendo formato físico.`
      );
    });
  };

  const handleRunSaveMetadata = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async () => {
      const res = await updatePdfMetadata(
        primaryDoc.buffer,
        {
          title: metaTitle,
          author: metaAuthor,
          subject: metaSubject,
          keywords: metaKeywords,
          creator: metaCreator,
          producer: metaProducer,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        }
      );
      setMetaInspection(res.updated);
      registerOutputAndHistory(
        `${baseName}_metadados.pdf`,
        res.bytes,
        'application/pdf',
        'Metadados do documento atualizados e gravados no novo PDF.'
      );
    });
  };

  const handleRunRemoveMetadata = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async () => {
      const res = await removePdfMetadata(primaryDoc.buffer, rmOpts, (p, m) => {
        setProgressPct(p);
        setProgressMsg(m);
      });
      setRmResult(res);
      registerOutputAndHistory(
        `${baseName}_sem_metadados.pdf`,
        res.bytes,
        'application/pdf',
        `${res.removedItems.length} item(ns) de metadados removidos com sucesso.`
      );
    });
  };

  const handleRunOptimizeWeb = () => {
    if (!primaryDoc) return;
    startProcessingWrapper(async (signal) => {
      const res = await optimizePdfForWeb(
        primaryDoc.buffer,
        {
          useObjectStreams: webUseObjStreams,
          cleanRebuildTree: webCleanRebuild,
          stripPieceInfo: webStripPieceInfo,
          stripXmpMetadata: webStripXmp,
        },
        (p, m) => {
          setProgressPct(p);
          setProgressMsg(m);
        },
        signal
      );
      setWebResult(res);
      registerOutputAndHistory(
        `${baseName}_web_otimizado.pdf`,
        res.bytes,
        'application/pdf',
        res.savedBytes > 0
          ? `Redução estrutural de ${formatBytes(res.savedBytes)} (${res.savedPercent}%).`
          : 'Estrutura reempacotada com Object Streams PDF 1.5+.'
      );
    });
  };

  const renderPageRangeSelector = () => (
    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
        Páginas de destino
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setApplyTo('all')}
          className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
            applyTo === 'all'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          Todas ({primaryDoc?.pageCount ?? 0})
        </button>
        <button
          type="button"
          onClick={() => setApplyTo('selected')}
          className={`px-3 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
            applyTo === 'selected'
              ? 'bg-blue-600 text-white border-blue-600'
              : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
          }`}
        >
          Páginas específicas
        </button>
      </div>
      {applyTo === 'selected' && (
        <input
          type="text"
          value={selectedPages}
          onChange={(e) => setSelectedPages(e.target.value)}
          placeholder="Ex: 1, 3-5, 8"
          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        />
      )}
    </div>
  );

  // Compute overlay visual preview rectangle for Sobrepor PDF
  const overlayPreviewMetrics = useMemo(() => {
    if (mode !== 'sobrepor' || !primaryDoc || !overlayDoc) return null;
    const baseMetric = primaryPageMetrics[0] ?? { widthMm: 210, heightMm: 297 };
    const bw = Math.max(1, baseMetric.widthMm);
    const bh = Math.max(1, baseMetric.heightMm);
    // Estimate overlay ratio using A4 ratio when direct page dims unavailable, or 40% scaled
    const ovRatio = 0.55 * ovScale;
    const wPct = Math.min(100, ovRatio * 100);
    const hPct = Math.min(100, ovRatio * 100);

    const marginPctX = (10 / bw) * 100;
    const marginPctY = (10 / bh) * 100;
    const offXPct = (ovOffsetXMm / bw) * 100;
    const offYPct = (ovOffsetYMm / bh) * 100;

    let leftPct = (100 - wPct) / 2;
    let topPct = (100 - hPct) / 2;

    if (ovPosition === 'top_left') {
      leftPct = marginPctX;
      topPct = marginPctY;
    } else if (ovPosition === 'top_center') {
      leftPct = (100 - wPct) / 2;
      topPct = marginPctY;
    } else if (ovPosition === 'top_right') {
      leftPct = 100 - wPct - marginPctX;
      topPct = marginPctY;
    } else if (ovPosition === 'center_left') {
      leftPct = marginPctX;
    } else if (ovPosition === 'center_right') {
      leftPct = 100 - wPct - marginPctX;
    } else if (ovPosition === 'bottom_left') {
      leftPct = marginPctX;
      topPct = 100 - hPct - marginPctY;
    } else if (ovPosition === 'bottom_center') {
      leftPct = (100 - wPct) / 2;
      topPct = 100 - hPct - marginPctY;
    } else if (ovPosition === 'bottom_right') {
      leftPct = 100 - wPct - marginPctX;
      topPct = 100 - hPct - marginPctY;
    } else if (ovPosition === 'custom') {
      leftPct = 0;
      topPct = 0;
    }

    return {
      leftPct: leftPct + offXPct,
      topPct: ovPosition === 'custom' ? topPct + offYPct : topPct - offYPct,
      wPct,
      hPct,
    };
  }, [mode, primaryDoc, overlayDoc, primaryPageMetrics, ovScale, ovPosition, ovOffsetXMm, ovOffsetYMm]);

  // Compute live resize box preview metrics
  const resizePreviewMetrics = useMemo(() => {
    if (mode !== 'redimensionar_paginas' || !primaryDoc) return null;
    const srcM = primaryPageMetrics[0] ?? { widthMm: 210, heightMm: 297 };
    const presetDim =
      resizePreset === 'custom'
        ? { w: Math.max(10, resizeCustomW), h: Math.max(10, resizeCustomH) }
        : PAPER_PRESETS_MM[resizePreset];
    let targetW = presetDim.w;
    let targetH = presetDim.h;
    if (resizeOrientation === 'portrait' && targetW > targetH) [targetW, targetH] = [targetH, targetW];
    if (resizeOrientation === 'landscape' && targetH > targetW) [targetW, targetH] = [targetH, targetW];
    if (resizeOrientation === 'auto') {
      const srcLand = srcM.widthMm > srcM.heightMm;
      if (srcLand && targetH > targetW) [targetW, targetH] = [targetH, targetW];
      if (!srcLand && targetW > targetH) [targetW, targetH] = [targetH, targetW];
    }

    let contentW = srcM.widthMm;
    let contentH = srcM.heightMm;
    if (resizeFit === 'proportional_fit') {
      const f = Math.min(targetW / srcM.widthMm, targetH / srcM.heightMm);
      contentW = srcM.widthMm * f;
      contentH = srcM.heightMm * f;
    } else if (resizeFit === 'stretch_fill') {
      contentW = targetW;
      contentH = targetH;
    }

    return {
      srcW: srcM.widthMm,
      srcH: srcM.heightMm,
      targetW,
      targetH,
      contentWPct: (contentW / targetW) * 100,
      contentHPct: (contentH / targetH) * 100,
    };
  }, [
    mode,
    primaryDoc,
    primaryPageMetrics,
    resizePreset,
    resizeCustomW,
    resizeCustomH,
    resizeOrientation,
    resizeFit,
  ]);

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              {meta.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
              {meta.subtitle}
            </p>
          </div>
          {primaryDoc && (
            <button
              type="button"
              onClick={() => {
                setPrimaryDoc(null);
                setOutput(null);
                setImgExtractResult(null);
                setTextResult(null);
                setSplitInspection(null);
                setMetaInspection(null);
                setRmResult(null);
                setWebInspection(null);
                setWebResult(null);
                setFlattenReport(null);
                setErrorMsg(null);
              }}
              className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Trocar PDF</span>
            </button>
          )}
        </div>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 px-4 py-3.5 flex items-start gap-3 text-rose-700 dark:text-rose-300 text-xs sm:text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Fechar alerta"
            className="opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Primary Dropzone when no file loaded */}
      {!primaryDoc && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingPrimary(true);
          }}
          onDragLeave={() => setIsDraggingPrimary(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingPrimary(false);
            const f = e.dataTransfer.files?.[0];
            if (f) loadPdfFile(f, 'primary');
          }}
          onClick={() => mainInputRef.current?.click()}
          className={`rounded-2xl border-2 border-dashed p-10 sm:p-14 text-center transition-all cursor-pointer ${
            isDraggingPrimary
              ? 'border-blue-500 bg-blue-500/10'
              : 'border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#0e192d]/80 hover:border-blue-500/60 hover:bg-blue-500/5'
          }`}
        >
          <input
            ref={mainInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadPdfFile(f, 'primary');
              e.target.value = '';
            }}
          />
          <div className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <Upload className="w-7 h-7" />
          </div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Clique ou arraste o arquivo PDF aqui
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">
            Processamento local no navegador — seu documento não é enviado a servidores externos.
          </p>
        </div>
      )}

      {/* Loaded Workspace Grid */}
      {primaryDoc && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT PANEL: CONTROLS */}
          <div className="lg:col-span-5 space-y-4 rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 shadow-sm">
            {/* File Summary */}
            <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {primaryDoc.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {primaryDoc.pageCount} página(s) · {formatBytes(primaryDoc.sizeBytes)}
                  {primaryPageMetrics[0]
                    ? ` · ${primaryPageMetrics[0].widthMm} × ${primaryPageMetrics[0].heightMm} mm`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => mainInputRef.current?.click()}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
              >
                Alterar
              </button>
              <input
                ref={mainInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) loadPdfFile(f, 'primary');
                  e.target.value = '';
                }}
              />
            </div>

            {/* ===================================================== */}
            {/* MODE 01: SOBREPOR PDF                                 */}
            {/* ===================================================== */}
            {mode === 'sobrepor' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    PDF de sobreposição (logo, carimbo, marca ou papel timbrado)
                  </label>
                  <input
                    ref={overlayInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) loadPdfFile(f, 'overlay');
                      e.target.value = '';
                    }}
                  />
                  {overlayDoc ? (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 truncate">
                          {overlayDoc.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {overlayDoc.pageCount} página(s) · {formatBytes(overlayDoc.sizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => overlayInputRef.current?.click()}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                      >
                        Trocar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => overlayInputRef.current?.click()}
                      className="w-full py-3 px-4 rounded-xl border border-dashed border-blue-500/50 bg-blue-500/5 hover:bg-blue-500/10 text-xs font-semibold text-blue-600 dark:text-blue-300 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Selecionar PDF de sobreposição</span>
                    </button>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Posição da sobreposição
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {POSITION_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setOvPosition(p.id)}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                          p.id === 'custom' ? 'col-span-3' : ''
                        } ${
                          ovPosition === p.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Deslocamento X (mm)
                    </label>
                    <input
                      type="number"
                      step={1}
                      value={ovOffsetXMm}
                      onChange={(e) => setOvOffsetXMm(Number(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Deslocamento Y (mm)
                    </label>
                    <input
                      type="number"
                      step={1}
                      value={ovOffsetYMm}
                      onChange={(e) => setOvOffsetYMm(Number(e.target.value) || 0)}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Escala ({Math.round(ovScale * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={5}
                      value={Math.round(ovScale * 100)}
                      onChange={(e) => setOvScale(Number(e.target.value) / 100)}
                      className="w-full accent-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Transparência ({Math.round(ovOpacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      value={Math.round(ovOpacity * 100)}
                      onChange={(e) => setOvOpacity(Number(e.target.value) / 100)}
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOvLayer('front')}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                      ovLayer === 'front'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Frente (acima do conteúdo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOvLayer('back')}
                    className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                      ovLayer === 'back'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    Fundo (atrás do conteúdo)
                  </button>
                </div>

                {overlayDoc && overlayDoc.pageCount > 1 && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Mapeamento das páginas da sobreposição
                    </label>
                    <select
                      value={ovPageMode}
                      onChange={(e) => setOvPageMode(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="single">Usar apenas página específica do PDF de sobreposição</option>
                      <option value="cycle">Alternar em ciclo (pág. 1, 2, ...)</option>
                      <option value="match_or_last">1:1 correspondente (ou repetir última)</option>
                    </select>
                    {ovPageMode === 'single' && (
                      <input
                        type="number"
                        min={1}
                        max={overlayDoc.pageCount}
                        value={ovPageNumber}
                        onChange={(e) => setOvPageNumber(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    )}
                  </div>
                )}

                {renderPageRangeSelector()}

                <button
                  type="button"
                  disabled={processing || !overlayDoc}
                  onClick={handleRunSobrepor}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                  <span>Gerar PDF sobreposto</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 02: ALTERAR TAMANHO DAS PÁGINAS                  */}
            {/* ===================================================== */}
            {mode === 'redimensionar_paginas' && (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-[11px] text-blue-700 dark:text-blue-300 leading-relaxed">
                  Altera o formato físico real da folha PDF (MediaBox/CropBox em milímetros), diferente de redimensionar uma imagem comum.
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Formato físico de saída
                  </label>
                  <select
                    value={resizePreset}
                    onChange={(e) => setResizePreset(e.target.value as PaperPresetId)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  >
                    {Object.entries(PAPER_PRESETS_MM).map(([key, item]) => (
                      <option key={key} value={key}>
                        {item.label}
                      </option>
                    ))}
                    <option value="custom">Personalizado (milímetros)</option>
                  </select>
                </div>

                {resizePreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Largura (mm)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={5000}
                        value={resizeCustomW}
                        onChange={(e) => setResizeCustomW(Math.max(10, Number(e.target.value) || 210))}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Altura (mm)
                      </label>
                      <input
                        type="number"
                        min={10}
                        max={5000}
                        value={resizeCustomH}
                        onChange={(e) => setResizeCustomH(Math.max(10, Number(e.target.value) || 297))}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Orientação
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'portrait', label: 'Retrato' },
                      { id: 'landscape', label: 'Paisagem' },
                      { id: 'auto', label: 'Automática' },
                    ].map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setResizeOrientation(o.id as any)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                          resizeOrientation === o.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Comportamento do conteúdo
                  </label>
                  <div className="space-y-1.5">
                    {[
                      {
                        id: 'proportional_fit',
                        label: 'Ajustar proporcionalmente (mantém proporção sem cortar)',
                      },
                      {
                        id: 'stretch_fill',
                        label: 'Ajustar conteúdo à página inteira (preenche X e Y)',
                      },
                      {
                        id: 'keep_original',
                        label: 'Manter tamanho original 1:1 do conteúdo',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setResizeFit(opt.id as PageContentFitMode)}
                        className={`w-full text-left px-3 py-2 rounded-xl text-xs border transition-colors cursor-pointer ${
                          resizeFit === opt.id
                            ? 'bg-blue-600/15 border-blue-500 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resizeCenter}
                    onChange={(e) => setResizeCenter(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Centralizar conteúdo na nova página</span>
                </label>

                {renderPageRangeSelector()}

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunRedimensionar}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Maximize2 className="w-4 h-4" />}
                  <span>Aplicar novo tamanho e exportar PDF</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 03: EXTRAIR IMAGENS                              */}
            {/* ===================================================== */}
            {mode === 'extrair_imagens' && (
              <div className="space-y-4">
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Localiza os objetos de imagem reais incorporados na árvore PDF (streams JPEG DCTDecode e raster FlateDecode) preservando a resolução original. Não tira captura de tela da página.
                </p>

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunExtrairImagens}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
                  <span>Analisar e extrair imagens embutidas</span>
                </button>

                {imgExtractResult && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                    <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
                      <span>Objetos de imagem localizados:</span>
                      <strong>{imgExtractResult.totalObjectsScanned}</strong>
                    </div>
                    <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Extraídas com resolução nativa:</span>
                      <strong>{imgExtractResult.images.length}</strong>
                    </div>
                    {imgExtractResult.unsupported.length > 0 && (
                      <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
                        <span>Com limitação técnica:</span>
                        <strong>{imgExtractResult.unsupported.length}</strong>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 04: EXTRAIR TEXTO                                */}
            {/* ===================================================== */}
            {mode === 'extrair_texto' && (
              <div className="space-y-4">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveParagraphs}
                    onChange={(e) => setPreserveParagraphs(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Preservar quebras de parágrafo automaticamente</span>
                </label>

                {renderPageRangeSelector()}

                <button
                  type="button"
                  disabled={processing || ocrRunning}
                  onClick={handleRunExtrairTexto}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
                  <span>Extrair texto nativo do PDF</span>
                </button>

                {textResult && (
                  <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Reconhecimento OCR opcional (para documentos digitalizados)
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {textResult.scannedPagesDetected.length > 0
                        ? `Detectadas ${textResult.scannedPagesDetected.length} página(s) aparentemente digitalizada(s): pág. ${textResult.scannedPagesDetected.join(', ')}.`
                        : 'Texto vetorial nativo encontrado em todas as páginas analisadas. Ainda assim você pode executar OCR complementar se houver imagens com texto.'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={ocrRunning || textResult.scannedPagesDetected.length === 0}
                        onClick={() => handleRunOcrExtraction('scanned_only')}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {ocrRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSearch className="w-3.5 h-3.5" />}
                        <span>OCR nas digitalizadas</span>
                      </button>
                      <button
                        type="button"
                        disabled={ocrRunning}
                        onClick={() => handleRunOcrExtraction('all_listed')}
                        className="px-3 py-2 rounded-xl border border-indigo-500/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>OCR em todas selecionadas</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 05: PDF EM PÔSTER                                */}
            {/* ===================================================== */}
            {mode === 'poster' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Página do PDF
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={primaryDoc.pageCount}
                      value={posterPageNum}
                      onChange={(e) =>
                        setPosterPageNum(Math.min(primaryDoc.pageCount, Math.max(1, Number(e.target.value) || 1)))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Folha de impressão
                    </label>
                    <select
                      value={posterSheetPreset}
                      onChange={(e) => setPosterSheetPreset(e.target.value as PaperPresetId)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="A4">A4 (210 × 297 mm)</option>
                      <option value="A3">A3 (297 × 420 mm)</option>
                      <option value="SRA3">SRA3 (320 × 450 mm)</option>
                      <option value="Carta">Carta (215,9 × 279,4 mm)</option>
                      <option value="custom">Personalizada (mm)</option>
                    </select>
                  </div>
                </div>

                {posterSheetPreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Largura folha (mm)
                      </label>
                      <input
                        type="number"
                        min={50}
                        value={posterSheetW}
                        onChange={(e) => setPosterSheetW(Math.max(50, Number(e.target.value) || 210))}
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Altura folha (mm)
                      </label>
                      <input
                        type="number"
                        min={50}
                        value={posterSheetH}
                        onChange={(e) => setPosterSheetH(Math.max(50, Number(e.target.value) || 297))}
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'portrait', label: 'Folha Retrato' },
                    { id: 'landscape', label: 'Folha Paisagem' },
                  ].map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setPosterSheetOrient(o.id as any)}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                        posterSheetOrient === o.id
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Modo de divisão
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPosterMode('grid')}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                        posterMode === 'grid'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Por grade (Col × Lin)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPosterMode('scale')}
                      className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                        posterMode === 'scale'
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      Por escala (%)
                    </button>
                  </div>

                  {posterMode === 'grid' ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Colunas horizontais
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={posterCols}
                          onChange={(e) => setPosterCols(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Linhas verticais
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={posterRows}
                          onChange={(e) => setPosterRows(Math.min(12, Math.max(1, Number(e.target.value) || 1)))}
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Escala de impressão (%)
                      </label>
                      <input
                        type="number"
                        min={50}
                        max={1000}
                        step={10}
                        value={posterScalePct}
                        onChange={(e) => setPosterScalePct(Math.min(1000, Math.max(50, Number(e.target.value) || 100)))}
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Sobreposição p/ colagem (mm)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      value={posterOverlapMm}
                      onChange={(e) => setPosterOverlapMm(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Margem de impressão (mm)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={posterMarginMm}
                      onChange={(e) => setPosterMarginMm(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={posterCropMarks}
                      onChange={(e) => setPosterCropMarks(e.target.checked)}
                      className="rounded accent-blue-600"
                    />
                    <span>Adicionar marcas de corte e guia de sobreposição</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={posterTileLabels}
                      onChange={(e) => setPosterTileLabels(e.target.checked)}
                      className="rounded accent-blue-600"
                    />
                    <span>Imprimir identificação das partes na margem (L1 C1...)</span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunPoster}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Grid3X3 className="w-4 h-4" />}
                  <span>Gerar PDF pôster pronto para impressão</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 06: CORTAR PÁGINAS DUPLAS AO MEIO                */}
            {/* ===================================================== */}
            {mode === 'dividir_paginas_duplas' && (
              <div className="space-y-4">
                {splitInspection && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Detecção automática de orientação
                    </p>
                    <p className="text-slate-600 dark:text-slate-400">
                      {splitInspection.landscapeCount} página(s) em paisagem · {splitInspection.portraitCount} em retrato
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Direção do corte
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'auto', label: 'Automática' },
                      { id: 'vertical', label: 'Vertical' },
                      { id: 'horizontal', label: 'Horizontal' },
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSplitDir(d.id as any)}
                        className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
                          splitDir === d.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Posição da linha de corte ({splitPosPct}%)
                  </label>
                  <input
                    type="range"
                    min={30}
                    max={70}
                    step={0.5}
                    value={splitPosPct}
                    onChange={(e) => setSplitPosPct(Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Margem de segurança no corte (mm)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={15}
                      step={0.5}
                      value={splitSafetyMm}
                      onChange={(e) => setSplitSafetyMm(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Ordem das metades (vertical)
                    </label>
                    <select
                      value={splitOrder}
                      onChange={(e) => setSplitOrder(e.target.value as 'ltr' | 'rtl')}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="ltr">Esquerda → Direita</option>
                      <option value="rtl">Direita → Esquerda</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={splitOnlyLandscape}
                    onChange={(e) => setSplitOnlyLandscape(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>Cortar somente páginas em paisagem (manter capas retrato intactas)</span>
                </label>

                {renderPageRangeSelector()}

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunSplitDouble}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Scissors className="w-4 h-4" />}
                  <span>Cortar páginas e exportar PDF</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 07: ACHATAR PDF                                  */}
            {/* ===================================================== */}
            {mode === 'achatar' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Modo de achatamento
                  </label>
                  <button
                    type="button"
                    onClick={() => setFlattenMode('structural')}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      flattenMode === 'structural'
                        ? 'bg-blue-600/15 border-blue-500 text-blue-700 dark:text-blue-200'
                        : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold">1. Achatamento Estrutural (Recomendado)</p>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Incorpora campos de formulário AcroForm e anotações/comentários na página estática preservando textos vetoriais pesquisáveis.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlattenMode('rasterize')}
                    className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                      flattenMode === 'rasterize'
                        ? 'bg-blue-600/15 border-blue-500 text-blue-700 dark:text-blue-200'
                        : 'bg-slate-50 dark:bg-[#0b1425] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold">2. Rasterização Completa da Página (Imagem fixa)</p>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      Converte páginas inteiras em bitmap de alta resolução. Torna textos, vetores e camadas totalmente não editáveis e não selecionáveis.
                    </p>
                  </button>
                </div>

                {flattenMode === 'structural' ? (
                  <div className="space-y-2 p-3 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800">
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={flattenForms}
                        onChange={(e) => setFlattenForms(e.target.checked)}
                        className="rounded accent-blue-600"
                      />
                      <span>Achatar campos de formulário (AcroForm) em texto fixo</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={flattenAnnots}
                        onChange={(e) => setFlattenAnnots(e.target.checked)}
                        className="rounded accent-blue-600"
                      />
                      <span>Incorporar anotações, destaques e carimbos (/Annots)</span>
                    </label>
                    {flattenAnnots && (
                      <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 pl-5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={keepLinkAnnots}
                          onChange={(e) => setKeepLinkAnnots(e.target.checked)}
                          className="rounded accent-blue-600"
                        />
                        <span>Manter hiperlinks clicáveis</span>
                      </label>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Resolução (DPI)
                      </label>
                      <select
                        value={flattenRasterDpi}
                        onChange={(e) => setFlattenRasterDpi(Number(e.target.value))}
                        className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      >
                        <option value={100}>100 DPI (leve)</option>
                        <option value={150}>150 DPI (padrão)</option>
                        <option value={200}>200 DPI (nítido)</option>
                        <option value={300}>300 DPI (impressão)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Formato interno
                      </label>
                      <select
                        value={flattenRasterFormat}
                        onChange={(e) => setFlattenRasterFormat(e.target.value as 'jpeg' | 'png')}
                        className="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      >
                        <option value="jpeg">JPEG (menor tamanho)</option>
                        <option value="png">PNG (sem compressão)</option>
                      </select>
                    </div>
                  </div>
                )}

                {renderPageRangeSelector()}

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunFlatten}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck className="w-4 h-4" />}
                  <span>Executar achatamento e gerar PDF</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 08: PDF EM TONS DE CINZA                         */}
            {/* ===================================================== */}
            {mode === 'tons_cinza' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Resolução de conversão (DPI)
                  </label>
                  <select
                    value={grayDpi}
                    onChange={(e) => setGrayDpi(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                  >
                    <option value={150}>150 DPI (rápido / menor arquivo)</option>
                    <option value={200}>200 DPI (equilibrado)</option>
                    <option value={300}>300 DPI (alta definição gráfica)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ajuste de contraste ({Math.round(grayContrast * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={80}
                    max={150}
                    step={5}
                    value={Math.round(grayContrast * 100)}
                    onChange={(e) => setGrayContrast(Number(e.target.value) / 100)}
                    className="w-full accent-blue-600"
                  />
                </div>

                {renderPageRangeSelector()}

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunGrayscale}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Contrast className="w-4 h-4" />}
                  <span>Converter para tons de cinza</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 09: EDITAR METADADOS                             */}
            {/* ===================================================== */}
            {mode === 'metadados' && (
              <div className="space-y-3">
                {[
                  { label: 'Título', val: metaTitle, set: setMetaTitle, ph: 'Ex: Manual Técnico 2026' },
                  { label: 'Autor', val: metaAuthor, set: setMetaAuthor, ph: 'Ex: Nome do autor ou empresa' },
                  { label: 'Assunto', val: metaSubject, set: setMetaSubject, ph: 'Ex: Especificação de impressão' },
                  {
                    label: 'Palavras-chave (separadas por vírgula)',
                    val: metaKeywords,
                    set: setMetaKeywords,
                    ph: 'Ex: catálogo, gráfica, PDF',
                  },
                  { label: 'Criador (Creator)', val: metaCreator, set: setMetaCreator, ph: 'Ex: Aplicativo de origem' },
                  { label: 'Produtor (Producer)', val: metaProducer, set: setMetaProducer, ph: 'Ex: Motor PDF' },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {f.label}
                    </label>
                    <input
                      type="text"
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      placeholder={f.ph}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunSaveMetadata}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Tag className="w-4 h-4" />}
                  <span>Salvar novos metadados no PDF</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 10: REMOVER METADADOS                            */}
            {/* ===================================================== */}
            {mode === 'remover_metadados' && (
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Selecione quais metadados remover:
                </p>
                <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {[
                    { key: 'removeTitle', label: 'Título (/Title)' },
                    { key: 'removeAuthor', label: 'Autor (/Author)' },
                    { key: 'removeSubject', label: 'Assunto (/Subject)' },
                    { key: 'removeKeywords', label: 'Palavras-chave (/Keywords)' },
                    { key: 'removeCreator', label: 'Criador (/Creator)' },
                    { key: 'removeProducer', label: 'Produtor (/Producer)' },
                    { key: 'removeDates', label: 'Datas de criação e modificação' },
                    { key: 'removeCustomKeys', label: 'Chaves personalizadas em /Info' },
                    { key: 'removeXmp', label: 'Pacote XML/XMP do catálogo' },
                    { key: 'removePieceInfo', label: 'Dados privados de edição (/PieceInfo)' },
                  ].map((item) => (
                    <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rmOpts[item.key as keyof RemoveMetadataOptions]}
                        onChange={(e) =>
                          setRmOpts((prev) => ({ ...prev, [item.key]: e.target.checked }))
                        }
                        className="rounded accent-blue-600"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunRemoveMetadata}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer mt-2"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldOff className="w-4 h-4" />}
                  <span>Remover metadados selecionados</span>
                </button>
              </div>
            )}

            {/* ===================================================== */}
            {/* MODE 11: OTIMIZAR PARA WEB                            */}
            {/* ===================================================== */}
            {mode === 'otimizar_web' && (
              <div className="space-y-4">
                <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={webUseObjStreams}
                      onChange={(e) => setWebUseObjStreams(e.target.checked)}
                      className="rounded accent-blue-600 mt-0.5"
                    />
                    <span>
                      <strong>Compactar Object Streams (PDF 1.5+)</strong>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Agrupa dicionários e tabela XRef em fluxos comprimidos sem alterar imagens ou vetores.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={webStripPieceInfo}
                      onChange={(e) => setWebStripPieceInfo(e.target.checked)}
                      className="rounded accent-blue-600 mt-0.5"
                    />
                    <span>
                      <strong>Remover dados privados de aplicativos (/PieceInfo)</strong>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Elimina metadados pesados gravados por editores gráficos sem uso na visualização web.
                      </span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={webStripXmp}
                      onChange={(e) => setWebStripXmp(e.target.checked)}
                      className="rounded accent-blue-600 mt-0.5"
                    />
                    <span>Remover XML/XMP redundante do catálogo</span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={webCleanRebuild}
                      onChange={(e) => setWebCleanRebuild(e.target.checked)}
                      className="rounded accent-blue-600 mt-0.5"
                    />
                    <span>
                      <strong>Reconstruir árvore limpa (descartar objetos órfãos)</strong>
                      {webInspection?.hasOutlines && (
                        <span className="block text-[11px] text-amber-600 dark:text-amber-400">
                          Atenção: este PDF possui marcadores (sumário), que são removidos ao reconstruir páginas.
                        </span>
                      )}
                    </span>
                  </label>
                </div>

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleRunOptimizeWeb}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                  <span>Analisar e otimizar estrutura</span>
                </button>
              </div>
            )}

            {/* Progress Bar with Cancel */}
            {(processing || ocrRunning) && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="truncate">{progressMsg}</span>
                  <span className="font-mono font-semibold">{progressPct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.max(4, progressPct))}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                >
                  Cancelar operação
                </button>
              </div>
            )}
          </div>

          {/* RIGHT PANEL: PREVIEW & RESULTS */}
          <div className="lg:col-span-7 space-y-4">
            {/* Output Ready Card */}
            {output && (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Arquivo pronto: {output.fileName}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        {output.summary} · Tamanho final: {formatBytes(output.bytes.byteLength)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerDownloadUrl(output.url, output.fileName)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Download className="w-4 h-4" />
                    <span>Baixar PDF</span>
                  </button>
                </div>
              </div>
            )}

            {/* MODE-SPECIFIC RIGHT WORKSPACE PANELS */}
            {mode === 'sobrepor' && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pré-visualização da sobreposição (Página 1)
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Escala {Math.round(ovScale * 100)}% · Opacidade {Math.round(ovOpacity * 100)}%
                  </span>
                </div>
                <div className="flex justify-center bg-slate-100 dark:bg-[#08101f] rounded-xl p-4 border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="relative inline-block shadow-lg bg-white max-h-[460px]">
                    {primaryDoc.previewUrl ? (
                      <img
                        src={primaryDoc.previewUrl}
                        alt="Prévia do PDF principal"
                        className="max-h-[440px] w-auto block select-none"
                      />
                    ) : (
                      <div className="w-64 h-80 flex items-center justify-center text-xs text-slate-400">
                        Carregando prévia...
                      </div>
                    )}
                    {overlayDoc?.previewUrl && overlayPreviewMetrics && (
                      <img
                        src={overlayDoc.previewUrl}
                        alt="Prévia da sobreposição"
                        style={{
                          position: 'absolute',
                          left: `${overlayPreviewMetrics.leftPct}%`,
                          top: `${overlayPreviewMetrics.topPct}%`,
                          width: `${overlayPreviewMetrics.wPct}%`,
                          height: `${overlayPreviewMetrics.hPct}%`,
                          opacity: ovOpacity,
                          mixBlendMode: 'multiply',
                          pointerEvents: 'none',
                          border: '1.5px dashed rgba(37, 99, 235, 0.85)',
                          zIndex: ovLayer === 'front' ? 10 : 1,
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            )}

            {mode === 'redimensionar_paginas' && resizePreviewMetrics && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pré-visualização antes / depois
                  </h3>
                  <span className="text-xs text-slate-600 dark:text-slate-300">
                    Original: {resizePreviewMetrics.srcW}×{resizePreviewMetrics.srcH} mm → Novo:{' '}
                    <strong>
                      {resizePreviewMetrics.targetW.toFixed(1)}×{resizePreviewMetrics.targetH.toFixed(1)} mm
                    </strong>
                  </span>
                </div>
                <div className="flex justify-center items-center bg-slate-100 dark:bg-[#08101f] rounded-xl p-6 border border-slate-200 dark:border-slate-800 min-h-[340px]">
                  <div
                    className="relative bg-white border-2 border-blue-500 shadow-md overflow-hidden flex items-center justify-center"
                    style={{
                      width:
                        resizePreviewMetrics.targetW >= resizePreviewMetrics.targetH
                          ? '320px'
                          : `${Math.max(120, (320 * resizePreviewMetrics.targetW) / resizePreviewMetrics.targetH)}px`,
                      height:
                        resizePreviewMetrics.targetH >= resizePreviewMetrics.targetW
                          ? '320px'
                          : `${Math.max(120, (320 * resizePreviewMetrics.targetH) / resizePreviewMetrics.targetW)}px`,
                    }}
                  >
                    <div
                      style={{
                        width: `${resizePreviewMetrics.contentWPct}%`,
                        height: `${resizePreviewMetrics.contentHPct}%`,
                        position: resizeCenter ? 'relative' : 'absolute',
                        left: resizeCenter ? undefined : 0,
                        top: resizeCenter ? undefined : 0,
                      }}
                      className="border border-dashed border-emerald-500/80 overflow-hidden bg-slate-50"
                    >
                      {primaryDoc.previewUrl && (
                        <img
                          src={primaryDoc.previewUrl}
                          alt="Conteúdo redimensionado"
                          className={`w-full h-full ${
                            resizeFit === 'stretch_fill' ? 'object-fill' : 'object-contain'
                          }`}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'extrair_imagens' && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                {!imgExtractResult ? (
                  <div className="text-center py-12 space-y-2">
                    <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Pronto para inspecionar objetos de imagem
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Clique em "Analisar e extrair imagens embutidas" para listar todas as imagens incorporadas no documento.
                    </p>
                  </div>
                ) : (
                  <>
                    {imgExtractResult.images.length > 0 && (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedImageIds(new Set(imgExtractResult.images.map((i) => i.id)))
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              Selecionar todas
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedImageIds(new Set())}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              Limpar seleção
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={zipBusy || selectedImageIds.size === 0}
                            onClick={handleDownloadSelectedImagesZip}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {zipBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Package className="w-3.5 h-3.5" />}
                            <span>Exportar {selectedImageIds.size} em ZIP</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
                          {imgExtractResult.images.map((img: ExtractedPdfImageItem) => {
                            const checked = selectedImageIds.has(img.id);
                            return (
                              <div
                                key={img.id}
                                className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                                  checked
                                    ? 'border-blue-500/60 bg-blue-500/5'
                                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b1425]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer truncate">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={(e) => {
                                        const next = new Set(selectedImageIds);
                                        if (e.target.checked) next.add(img.id);
                                        else next.delete(img.id);
                                        setSelectedImageIds(next);
                                      }}
                                      className="rounded accent-blue-600"
                                    />
                                    <span className="truncate">{img.fileName}</span>
                                  </label>
                                  <button
                                    type="button"
                                    onClick={() => triggerDownloadUrl(imgPreviewUrls[img.id], img.fileName)}
                                    className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>{img.extension.toUpperCase()}</span>
                                  </button>
                                </div>

                                <div className="h-36 rounded-lg bg-slate-200/70 dark:bg-[#060c18] flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-800">
                                  {imgPreviewUrls[img.id] && (
                                    <img
                                      src={imgPreviewUrls[img.id]}
                                      alt={img.fileName}
                                      className="max-h-full max-w-full object-contain"
                                    />
                                  )}
                                </div>

                                <div className="text-[11px] text-slate-600 dark:text-slate-400 space-y-0.5">
                                  <div>
                                    Dimensões: <strong>{img.width} × {img.height} px</strong> · {formatBytes(img.sizeBytes)}
                                  </div>
                                  <div>
                                    Formato: {img.formatLabel} · {img.colorSpaceLabel}
                                  </div>
                                  <div>Páginas: {img.pagesFound.join(', ')}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}

                    {imgExtractResult.images.length === 0 && imgExtractResult.unsupported.length === 0 && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                        Nenhuma imagem raster XObject incorporada foi encontrada neste PDF (o documento pode conter apenas texto ou gráficos vetoriais).
                      </p>
                    )}

                    {imgExtractResult.unsupported.length > 0 && (
                      <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 space-y-2">
                        <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Objetos de imagem não extraídos diretamente ({imgExtractResult.unsupported.length})</span>
                        </div>
                        <ul className="space-y-1 text-[11px] text-amber-800 dark:text-amber-200/90">
                          {imgExtractResult.unsupported.map((u) => (
                            <li key={u.id}>
                              • Pág. {u.pagesFound.join(', ')} ({u.width}×{u.height}px, {u.filterName} / {u.colorSpaceLabel}): {u.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {mode === 'extrair_texto' && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                {!textResult ? (
                  <div className="text-center py-12 space-y-2">
                    <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Extração de texto nativo e OCR
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Clique em "Extrair texto nativo do PDF" para visualizar, copiar e exportar em TXT ou Markdown.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0b1425]">
                        {[
                          { id: 'separated', label: 'Separado (Nativo + OCR)' },
                          { id: 'native', label: 'Somente Nativo' },
                          { id: 'ocr', label: 'Somente OCR' },
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setTextViewTab(tab.id as any)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                              textViewTab === tab.id
                                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const content =
                              textViewTab === 'native'
                                ? textResult.nativePlainText
                                : textViewTab === 'ocr'
                                ? composedTextExports.ocrOnlyTxt
                                : composedTextExports.txt;
                            await navigator.clipboard.writeText(content);
                            setCopiedText(true);
                            setTimeout(() => setCopiedText(false), 2000);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedText ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedText ? 'Copiado!' : 'Copiar'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const bytes = new TextEncoder().encode(composedTextExports.txt);
                            const url = bytesToBlobUrl(bytes, 'text/plain;charset=utf-8');
                            triggerDownloadUrl(url, `${baseName}_texto.txt`);
                            setTimeout(() => URL.revokeObjectURL(url), 10000);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Baixar TXT</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const bytes = new TextEncoder().encode(composedTextExports.md);
                            const url = bytesToBlobUrl(bytes, 'text/markdown;charset=utf-8');
                            triggerDownloadUrl(url, `${baseName}_texto.md`);
                            setTimeout(() => URL.revokeObjectURL(url), 10000);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileCode className="w-3.5 h-3.5" />
                          <span>Exportar Markdown</span>
                        </button>
                      </div>
                    </div>

                    {textViewTab === 'separated' ? (
                      <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                        {textResult.pages.map((p) => {
                          const ocrTxt = ocrMap[p.pageNumber];
                          return (
                            <div
                              key={p.pageNumber}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0b1425] p-3.5 space-y-2.5"
                            >
                              <div className="flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white">
                                <span>Página {p.pageNumber}</span>
                                <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                  {p.nativeCharCount} caracteres nativos
                                </span>
                              </div>
                              <div>
                                <p className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 mb-1">
                                  Texto nativo do PDF
                                </p>
                                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                                  {p.nativeText || '(Nenhum texto vetorial nativo encontrado nesta página.)'}
                                </pre>
                              </div>
                              {ocrTxt && (
                                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                                  <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 mb-1">
                                    Texto reconhecido por OCR
                                  </p>
                                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                                    {ocrTxt}
                                  </pre>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <textarea
                        readOnly
                        rows={18}
                        value={
                          textViewTab === 'native'
                            ? textResult.nativePlainText
                            : composedTextExports.ocrOnlyTxt ||
                              'Nenhum texto por OCR executado ainda. Use os botões de OCR à esquerda para reconhecer páginas digitalizadas.'
                        }
                        className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 font-mono leading-relaxed"
                      />
                    )}
                  </>
                )}
              </div>
            )}

            {mode === 'poster' && exactPosterPlan && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pré-visualização da montagem do pôster
                  </h3>
                  <span className="text-xs text-slate-700 dark:text-slate-300">
                    <strong>{exactPosterPlan.totalSheets} folha(s)</strong> ({exactPosterPlan.cols} col ×{' '}
                    {exactPosterPlan.rows} lin) · Escala {exactPosterPlan.effectiveScalePercent}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-slate-50 dark:bg-[#0b1425] rounded-xl p-3 border border-slate-200 dark:border-slate-800">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Original</span>
                    <strong className="text-slate-900 dark:text-white">
                      {exactPosterPlan.sourceWidthMm} × {exactPosterPlan.sourceHeightMm} mm
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Folha de impressão</span>
                    <strong className="text-slate-900 dark:text-white">
                      {exactPosterPlan.sheetWidthMm} × {exactPosterPlan.sheetHeightMm} mm
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Tamanho montado</span>
                    <strong className="text-blue-600 dark:text-blue-400">
                      {(exactPosterPlan.artworkWidthMm / 10).toFixed(1)} ×{' '}
                      {(exactPosterPlan.artworkHeightMm / 10).toFixed(1)} cm
                    </strong>
                  </div>
                </div>

                <div className="flex justify-center bg-slate-100 dark:bg-[#08101f] rounded-xl p-5 border border-slate-200 dark:border-slate-800">
                  <div className="relative inline-block max-w-[420px] w-full bg-white shadow-md overflow-hidden">
                    {posterPageThumb ? (
                      <img
                        src={posterPageThumb}
                        alt="Prévia do pôster"
                        className="w-full h-auto block opacity-85"
                      />
                    ) : (
                      <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                        Carregando página...
                      </div>
                    )}
                    <div
                      className="absolute inset-0 grid pointer-events-none"
                      style={{
                        gridTemplateColumns: `repeat(${exactPosterPlan.cols}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${exactPosterPlan.rows}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: exactPosterPlan.totalSheets }, (_, idx) => {
                        const r = Math.floor(idx / exactPosterPlan.cols) + 1;
                        const c = (idx % exactPosterPlan.cols) + 1;
                        return (
                          <div
                            key={idx}
                            className="border border-dashed border-blue-600/80 flex items-center justify-center bg-blue-500/5"
                          >
                            <span className="px-1.5 py-0.5 rounded bg-slate-900/75 text-white text-[10px] font-mono">
                              L{r}·C{c}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {mode === 'dividir_paginas_duplas' && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Pré-visualização do corte
                  </h3>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Visualizar página:</span>
                    <input
                      type="number"
                      min={1}
                      max={primaryDoc.pageCount}
                      value={splitPreviewPageIdx}
                      onChange={(e) =>
                        setSplitPreviewPageIdx(
                          Math.min(primaryDoc.pageCount, Math.max(1, Number(e.target.value) || 1))
                        )
                      }
                      className="w-16 px-2 py-1 rounded-lg bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                {(() => {
                  const metric = splitInspection?.pages[splitPreviewPageIdx - 1];
                  const isLand = metric ? metric.isLandscape : true;
                  const effectiveDir =
                    splitDir === 'auto' ? (isLand ? 'vertical' : 'horizontal') : splitDir;
                  const willSkip = splitOnlyLandscape && !isLand;

                  return (
                    <>
                      <div className="flex justify-center bg-slate-100 dark:bg-[#08101f] rounded-xl p-5 border border-slate-200 dark:border-slate-800">
                        <div className="relative inline-block bg-white shadow-md overflow-hidden">
                          {splitPreviewThumb ? (
                            <img
                              src={splitPreviewThumb}
                              alt="Prévia do corte duplo"
                              className="max-h-[400px] w-auto block"
                            />
                          ) : (
                            <div className="w-72 h-52 flex items-center justify-center text-xs text-slate-400">
                              Carregando miniatura...
                            </div>
                          )}

                          {!willSkip && effectiveDir === 'vertical' && (
                            <div
                              style={{ left: `${splitPosPct}%` }}
                              className="absolute inset-y-0 -translate-x-1/2 w-0.5 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)] pointer-events-none"
                            />
                          )}
                          {!willSkip && effectiveDir === 'horizontal' && (
                            <div
                              style={{ top: `${splitPosPct}%` }}
                              className="absolute inset-x-0 -translate-y-1/2 h-0.5 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.8)] pointer-events-none"
                            />
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 text-center">
                        {willSkip
                          ? `Página ${splitPreviewPageIdx} está em retrato (${metric?.widthMm}×${metric?.heightMm} mm) e será mantida inteira.`
                          : `Corte ${effectiveDir === 'vertical' ? 'vertical' : 'horizontal'} em ${splitPosPct}% — esta folha gerará 2 páginas sequenciais.`}
                      </p>
                    </>
                  );
                })()}
              </div>
            )}

            {mode === 'achatar' && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Prévia do documento e relatório de achatamento
                </h3>
                <div className="flex justify-center bg-slate-100 dark:bg-[#08101f] rounded-xl p-4 border border-slate-200 dark:border-slate-800">
                  {primaryDoc.previewUrl && (
                    <img
                      src={primaryDoc.previewUrl}
                      alt="Prévia do PDF"
                      className="max-h-[340px] w-auto shadow-md bg-white"
                    />
                  )}
                </div>
                {flattenReport && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-1.5">
                    <p className="font-bold text-slate-900 dark:text-white">
                      Resumo do que deixou de ser editável:
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{flattenReport.note}</p>
                  </div>
                )}
              </div>
            )}

            {mode === 'tons_cinza' && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Simulação em escala de cinza (Página 1)
                  </h3>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Contraste {Math.round(grayContrast * 100)}% · {grayDpi} DPI
                  </span>
                </div>
                <div className="flex justify-center bg-slate-100 dark:bg-[#08101f] rounded-xl p-5 border border-slate-200 dark:border-slate-800">
                  {primaryDoc.previewUrl && (
                    <img
                      src={primaryDoc.previewUrl}
                      alt="Prévia tons de cinza"
                      style={{ filter: `grayscale(100%) contrast(${grayContrast})` }}
                      className="max-h-[420px] w-auto shadow-md bg-white"
                    />
                  )}
                </div>
              </div>
            )}

            {(mode === 'metadados' || mode === 'remover_metadados') && metaInspection && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Metadados detectados no documento
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    ['Título', metaInspection.title || '(vazio)'],
                    ['Autor', metaInspection.author || '(vazio)'],
                    ['Assunto', metaInspection.subject || '(vazio)'],
                    ['Palavras-chave', metaInspection.keywords || '(vazio)'],
                    ['Criador', metaInspection.creator || '(vazio)'],
                    ['Produtor', metaInspection.producer || '(vazio)'],
                    ['Criação', metaInspection.creationDate || '(vazio)'],
                    ['Modificação', metaInspection.modificationDate || '(vazio)'],
                    [
                      'Pacote XMP (/Metadata)',
                      metaInspection.hasXmpMetadata
                        ? `Presente (${formatBytes(metaInspection.xmpByteLength)})`
                        : 'Ausente',
                    ],
                    ['PieceInfo / Dados app', metaInspection.hasPieceInfo ? 'Presente' : 'Ausente'],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800"
                    >
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{k}</span>
                      <span className="font-medium text-slate-900 dark:text-white break-words">{v}</span>
                    </div>
                  ))}
                </div>

                {metaInspection.customInfoKeys.length > 0 && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Chaves personalizadas em /Info: {metaInspection.customInfoKeys.join(', ')}
                  </p>
                )}

                {rmResult && (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                    <p className="font-bold text-slate-900 dark:text-white">
                      Relatório de limpeza aplicado
                    </p>
                    <p className="text-emerald-600 dark:text-emerald-400">
                      Removidos ({rmResult.removedItems.length}):{' '}
                      {rmResult.removedItems.length > 0
                        ? rmResult.removedItems.join(' · ')
                        : 'Nenhum metadado correspondente encontrado.'}
                    </p>
                    {rmResult.remainingItems.length > 0 && (
                      <p className="text-slate-600 dark:text-slate-300">
                        Mantidos por seleção: {rmResult.remainingItems.join(' · ')}
                      </p>
                    )}
                    <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
                      {rmResult.limitationsNote}
                    </p>
                  </div>
                )}
              </div>
            )}

            {mode === 'otimizar_web' && webInspection && (
              <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Inspeção estrutural do PDF
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {[
                    ['Tamanho original', formatBytes(webInspection.originalBytes)],
                    ['Objetos indiretos', String(webInspection.indirectObjectsCount)],
                    ['Objetos de imagem', String(webInspection.imageObjectsCount)],
                    ['Fontes registradas', String(webInspection.fontObjectsCount)],
                    [
                      'XMP do catálogo',
                      webInspection.hasXmpMetadata ? formatBytes(webInspection.xmpBytes) : 'Ausente',
                    ],
                    ['Linearização prévia', webInspection.wasAlreadyLinearized ? 'Sim' : 'Não'],
                  ].map(([k, v]) => (
                    <div
                      key={k}
                      className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800"
                    >
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block">{k}</span>
                      <strong className="text-slate-900 dark:text-white">{v}</strong>
                    </div>
                  ))}
                </div>

                {webResult && (
                  <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <div className="grid grid-cols-3 gap-2.5 text-center text-xs bg-blue-500/10 border border-blue-500/25 rounded-xl p-3">
                      <div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Antes</span>
                        <strong className="text-slate-900 dark:text-white">
                          {formatBytes(webResult.originalBytes)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Depois</span>
                        <strong className="text-emerald-600 dark:text-emerald-400">
                          {formatBytes(webResult.optimizedBytes)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block">Diferença</span>
                        <strong className="text-blue-600 dark:text-blue-400">
                          {webResult.savedBytes >= 0
                            ? `-${formatBytes(webResult.savedBytes)} (${webResult.savedPercent}%)`
                            : `+${formatBytes(Math.abs(webResult.savedBytes))}`}
                        </strong>
                      </div>
                    </div>

                    <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1">
                      {webResult.appliedActions.map((act) => (
                        <li key={act}>• {act}</li>
                      ))}
                    </ul>

                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1425] border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2 leading-relaxed">
                      <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <span>{webResult.honestyNotice}</span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
