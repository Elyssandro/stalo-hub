import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileImage,
  Pipette,
  Search,
  Trash2,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import {
  analyzePrintCompatibility,
  cmykToRgb,
  findNearestPantone,
  findNearestPantones,
  hexToRgb,
  PANTONE_REFERENCE_LIBRARY,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  simulateCmykPrintRgb,
} from '../../lib/utilitiesEngine';
import { ColorSpectrumPicker } from './ColorSpectrumPicker';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

interface SavedColorSwatch {
  id: string;
  r: number;
  g: number;
  b: number;
  hex: string;
  cmyk: { c: number; m: number; y: number; k: number };
  cmykProofHex: string;
  pantoneCode: string;
  pantoneHex: string;
}

interface ExtractedColorItem {
  r: number;
  g: number;
  b: number;
  hex: string;
  cmyk: { c: number; m: number; y: number; k: number };
  pantoneCode: string;
}

interface ColorConverterSamplerPanelProps {
  onRecordActivity?: (summary: string) => void;
}

function getContrastTextColor(r: number, g: number, b: number): string {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.58 ? '#0F172A' : '#FFFFFF';
}

function extractDistinctPaletteFromCanvas(sourceCanvas: HTMLCanvasElement): ExtractedColorItem[] {
  const sampleW = 80;
  const sampleH = 80;
  const mini = document.createElement('canvas');
  mini.width = sampleW;
  mini.height = sampleH;
  const ctx = mini.getContext('2d');
  if (!ctx) return [];

  ctx.drawImage(sourceCanvas, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;

  // Quantize into 24-step buckets and count frequency
  const buckets = new Map<string, { rSum: number; gSum: number; bSum: number; count: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 180) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const qr = Math.round(r / 24) * 24;
    const qg = Math.round(g / 24) * 24;
    const qb = Math.round(b / 24) * 24;
    const key = `${qr},${qg},${qb}`;
    const prev = buckets.get(key);
    if (prev) {
      prev.rSum += r;
      prev.gSum += g;
      prev.bSum += b;
      prev.count += 1;
    } else {
      buckets.set(key, { rSum: r, gSum: g, bSum: b, count: 1 });
    }
  }

  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const picked: ExtractedColorItem[] = [];

  for (const item of sorted) {
    if (picked.length >= 10) break;
    const r = Math.round(item.rSum / item.count);
    const g = Math.round(item.gSum / item.count);
    const b = Math.round(item.bSum / item.count);

    // Ensure visual separation between picked swatches
    const tooClose = picked.some((p) => {
      const dist = Math.sqrt((p.r - r) ** 2 + (p.g - g) ** 2 + (p.b - b) ** 2);
      return dist < 42;
    });
    if (tooClose) continue;

    const hex = rgbToHex(r, g, b);
    const cmyk = rgbToCmyk(r, g, b);
    const pantone = findNearestPantone(r, g, b);
    picked.push({
      r,
      g,
      b,
      hex,
      cmyk,
      pantoneCode: pantone.code,
    });
  }

  return picked;
}

export const ColorConverterSamplerPanel: React.FC<ColorConverterSamplerPanelProps> = ({
  onRecordActivity,
}) => {
  const [colorR, setColorR] = useState<number>(0);
  const [colorG, setColorG] = useState<number>(133);
  const [colorB, setColorB] = useState<number>(202);
  const [hexDraft, setHexDraft] = useState<string>('#0085CA');

  const [sliderTab, setSliderTab] = useState<'cmyk' | 'rgb'>('cmyk');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pantoneSearch, setPantoneSearch] = useState<string>('');
  const [showPantoneCatalog, setShowPantoneCatalog] = useState<boolean>(false);

  // Image / PDF sampling state
  const [sampledImageSrc, setSampledImageSrc] = useState<string | null>(null);
  const [sampledFileName, setSampledFileName] = useState<string | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [isAnalyzingFile, setIsAnalyzingFile] = useState<boolean>(false);
  const [extractedPalette, setExtractedPalette] = useState<ExtractedColorItem[]>([]);
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null);
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [pdfTotalPages, setPdfTotalPages] = useState<number>(0);

  // Live hover eyedropper preview over uploaded file
  const [hoverSample, setHoverSample] = useState<{
    r: number;
    g: number;
    b: number;
    hex: string;
    cmyk: { c: number; m: number; y: number; k: number };
    pantoneCode: string;
  } | null>(null);
  const isSamplingDragRef = useRef<boolean>(false);
  const samplerOffscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Saved project swatches
  const [savedSwatches, setSavedSwatches] = useState<SavedColorSwatch[]>([]);

  const currentHex = useMemo(() => rgbToHex(colorR, colorG, colorB), [colorR, colorG, colorB]);
  const currentCmyk = useMemo(() => rgbToCmyk(colorR, colorG, colorB), [colorR, colorG, colorB]);
  const currentHsl = useMemo(() => rgbToHsl(colorR, colorG, colorB), [colorR, colorG, colorB]);
  const cmykProof = useMemo(
    () => simulateCmykPrintRgb(currentCmyk.c, currentCmyk.m, currentCmyk.y, currentCmyk.k),
    [currentCmyk]
  );
  const topPantones = useMemo(
    () => findNearestPantones(colorR, colorG, colorB, 4),
    [colorR, colorG, colorB]
  );
  const nearestPantone = topPantones[0];
  const printAnalysis = useMemo(
    () =>
      analyzePrintCompatibility(
        colorR,
        colorG,
        colorB,
        currentCmyk.c,
        currentCmyk.m,
        currentCmyk.y,
        currentCmyk.k
      ),
    [colorR, colorG, colorB, currentCmyk]
  );

  // Keep HEX text input synchronized when color updates from sliders/canvas/eyedropper
  useEffect(() => {
    setHexDraft(currentHex);
  }, [currentHex]);

  const setRgb = useCallback((r: number, g: number, b: number) => {
    setColorR(Math.max(0, Math.min(255, Math.round(r))));
    setColorG(Math.max(0, Math.min(255, Math.round(g))));
    setColorB(Math.max(0, Math.min(255, Math.round(b))));
  }, []);

  const updateCmykChannel = (channel: 'c' | 'm' | 'y' | 'k', value: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    const next = { ...currentCmyk, [channel]: clamped };
    const rgb = cmykToRgb(next.c, next.m, next.y, next.k);
    setRgb(rgb.r, rgb.g, rgb.b);
  };

  const handleHexChange = (val: string) => {
    setHexDraft(val.toUpperCase());
    const parsed = hexToRgb(val);
    if (parsed) {
      setRgb(parsed.r, parsed.g, parsed.b);
    }
  };

  const copyText = async (id: string, val: string) => {
    try {
      await navigator.clipboard?.writeText(val);
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  // Load image into offscreen canvas for instantaneous sampling without re-decoding
  const prepareSamplerCanvasFromDataUrl = useCallback((dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      const offscreen = document.createElement('canvas');
      offscreen.width = img.naturalWidth || img.width;
      offscreen.height = img.naturalHeight || img.height;
      const ctx = offscreen.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        samplerOffscreenCanvasRef.current = offscreen;
        setExtractedPalette(extractDistinctPaletteFromCanvas(offscreen));
      }
    };
    img.src = dataUrl;
  }, []);

  const renderPdfPageToSampler = useCallback(
    async (buffer: ArrayBuffer, pageNumber: number) => {
      setIsAnalyzingFile(true);
      setSampleError(null);
      try {
        const safeData = new Uint8Array(buffer.slice(0));
        const loadingTask = pdfjsLib.getDocument({
          data: safeData,
          cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
          cMapPacked: true,
        });
        const pdfDoc = await loadingTask.promise;
        setPdfTotalPages(pdfDoc.numPages);
        const clampedPage = Math.max(1, Math.min(pdfDoc.numPages, pageNumber));
        setPdfPage(clampedPage);

        const page = await pdfDoc.getPage(clampedPage);
        const baseViewport = page.getViewport({ scale: 1 });
        const targetScale = Math.min(2, Math.max(1.2, 1200 / Math.max(baseViewport.width, 1)));
        const viewport = page.getViewport({ scale: targetScale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('Falha ao inicializar canvas.');

        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        samplerOffscreenCanvasRef.current = canvas;
        const dataUrl = canvas.toDataURL('image/png');
        setSampledImageSrc(dataUrl);
        setExtractedPalette(extractDistinctPaletteFromCanvas(canvas));
      } catch (err) {
        setSampleError(
          err instanceof Error
            ? `Não foi possível renderizar o PDF: ${err.message}`
            : 'Não foi possível renderizar o arquivo PDF.'
        );
      } finally {
        setIsAnalyzingFile(false);
      }
    },
    []
  );

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setSampledFileName(file.name);
    setSampleError(null);
    setHoverSample(null);

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const buffer = await file.arrayBuffer();
      setPdfBuffer(buffer);
      await renderPdfPageToSampler(buffer, 1);
      onRecordActivity?.(`Amostragem de cores em PDF: ${file.name}`);
      return;
    }

    if (!file.type.startsWith('image/')) {
      setSampleError('Formato não suportado. Envie PNG, JPG, WebP ou PDF.');
      return;
    }

    setPdfBuffer(null);
    setPdfTotalPages(0);
    setPdfPage(1);
    setIsAnalyzingFile(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const dataUrl = evt.target?.result as string;
      setSampledImageSrc(dataUrl);
      prepareSamplerCanvasFromDataUrl(dataUrl);
      setIsAnalyzingFile(false);
      onRecordActivity?.(`Amostragem de cores em imagem: ${file.name}`);
    };
    reader.onerror = () => {
      setSampleError('Erro ao ler a imagem selecionada.');
      setIsAnalyzingFile(false);
    };
    reader.readAsDataURL(file);
  };

  const samplePixelFromImageEvent = (
    e: React.PointerEvent<HTMLImageElement>,
    commitColor: boolean
  ) => {
    const canvas = samplerOffscreenCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(0.9999, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(0.9999, (e.clientY - rect.top) / rect.height));
    const px = Math.floor(nx * canvas.width);
    const py = Math.floor(ny * canvas.height);

    const pixel = ctx.getImageData(px, py, 1, 1).data;
    const r = pixel[0];
    const g = pixel[1];
    const b = pixel[2];
    const hex = rgbToHex(r, g, b);
    const cmyk = rgbToCmyk(r, g, b);
    const pantone = findNearestPantone(r, g, b);

    setHoverSample({ r, g, b, hex, cmyk, pantoneCode: pantone.code });
    if (commitColor) {
      setRgb(r, g, b);
    }
  };

  const handleSaveCurrentSwatch = () => {
    if (savedSwatches.some((s) => s.hex === currentHex)) return;
    const swatch: SavedColorSwatch = {
      id: `${currentHex}-${Date.now()}`,
      r: colorR,
      g: colorG,
      b: colorB,
      hex: currentHex,
      cmyk: { ...currentCmyk },
      cmykProofHex: cmykProof.hex,
      pantoneCode: nearestPantone.code,
      pantoneHex: nearestPantone.hex,
    };
    setSavedSwatches((prev) => [swatch, ...prev]);
    onRecordActivity?.(`Amostra salva: ${currentHex} / ${nearestPantone.code}`);
  };

  const handleDownloadPaletteSvg = () => {
    if (savedSwatches.length === 0) return;
    const itemWidth = 140;
    const itemHeight = 180;
    const cols = Math.min(4, savedSwatches.length);
    const rows = Math.ceil(savedSwatches.length / cols);
    const totalW = cols * itemWidth + 60;
    const totalH = rows * itemHeight + 140;

    let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
  <style>
    .title { font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 20px; font-weight: 800; fill: #0F172A; }
    .subtitle { font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 12px; fill: #64748B; }
    .card-bg { fill: #FFFFFF; stroke: #E2E8F0; stroke-width: 1.5; rx: 12px; }
    .label-hex { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; fill: #0F172A; }
    .label-meta { font-family: 'JetBrains Mono', monospace; font-size: 10px; fill: #475569; }
    .label-pantone { font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 11px; font-weight: 600; fill: #2563EB; }
  </style>
  <rect width="100%" height="100%" fill="#F8FAFC" rx="16"/>
  <text x="30" y="45" class="title">STALO HUB — Paleta de Cores Gráficas</text>
  <text x="30" y="65" class="subtitle">Ficha técnica gerada 100% local (RGB / CMYK / Pantone Coated)</text>
`;

    savedSwatches.forEach((s, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 30 + col * itemWidth;
      const y = 95 + row * itemHeight;

      svgContent += `  <g transform="translate(${x}, ${y})">
    <rect width="${itemWidth - 12}" height="${itemHeight - 12}" class="card-bg" />
    <rect x="12" y="12" width="${itemWidth - 36}" height="64" fill="${s.hex}" rx="8" stroke="rgba(0,0,0,0.08)" stroke-width="1"/>
    <text x="14" y="96" class="label-hex">${s.hex}</text>
    <text x="14" y="112" class="label-pantone">${s.pantoneCode}</text>
    <text x="14" y="130" class="label-meta">RGB: ${s.r}, ${s.g}, ${s.b}</text>
    <text x="14" y="145" class="label-meta">C${s.cmyk.c} M${s.cmyk.m} Y${s.cmyk.y} K${s.cmyk.k}</text>
  </g>\n`;
    });

    svgContent += `</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stalo_paleta_cores_${Date.now()}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    onRecordActivity?.(`Paleta exportada em SVG (${savedSwatches.length} cores)`);
  };

  const filteredPantoneCatalog = useMemo(() => {
    const q = pantoneSearch.trim().toLowerCase();
    if (!q) return PANTONE_REFERENCE_LIBRARY;
    return PANTONE_REFERENCE_LIBRARY.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.hex.toLowerCase().includes(q)
    );
  }, [pantoneSearch]);

  const cardCls =
    'p-5 rounded-2xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 shadow-sm';

  const rgbTextColor = getContrastTextColor(colorR, colorG, colorB);
  const cmykTextColor = getContrastTextColor(cmykProof.r, cmykProof.g, cmykProof.b);
  const pantoneTextColor = getContrastTextColor(
    nearestPantone.rgb.r,
    nearestPantone.rgb.g,
    nearestPantone.rgb.b
  );

  return (
    <div className="space-y-6">
      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): Interactive Spectrum Canvas + Visual RGB/CMYK/Pantone Proofing + Sliders */}
        <div className="lg:col-span-7 space-y-5">
          <div className={`space-y-5 ${cardCls}`}>
            {/* Header row */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Espectro de Cores e Prova Visual (RGB · CMYK · Pantone)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Arraste no espectro abaixo para amostrar e comparar a cor em tela, impressão CMYK e Pantone Coated.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveCurrentSwatch}
                className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Salvar amostra</span>
              </button>
            </div>

            {/* Interactive Spectrum Canvas Picker */}
            <ColorSpectrumPicker r={colorR} g={colorG} b={colorB} onChange={setRgb} />

            {/* 3-WAY VISUAL COLOR PROOFING STRIP: RGB vs CMYK vs PANTONE */}
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  Comparação Visual Lado a Lado
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Desvio RGB → CMYK: ΔE {printAnalysis.proofDeltaE}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* 1. RGB / Monitor Swatch */}
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 flex flex-col">
                  <div
                    style={{ backgroundColor: currentHex, color: rgbTextColor }}
                    className="h-24 p-3 flex flex-col justify-between transition-colors duration-100"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-tight opacity-90">
                        RGB / Tela
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('hex', currentHex)}
                        className="p-1 rounded-md bg-black/15 hover:bg-black/25 cursor-pointer transition-colors"
                        title="Copiar HEX"
                      >
                        {copiedId === 'hex' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <div>
                      <div className="text-sm font-mono font-bold tabular-nums">{currentHex}</div>
                      <div className="text-[10px] font-mono opacity-85 tabular-nums">
                        rgb({colorR}, {colorG}, {colorB})
                      </div>
                    </div>
                  </div>
                  <div className="px-3 py-2 bg-slate-50 dark:bg-[#091224] text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between font-mono tabular-nums">
                    <span>HSL {currentHsl.h}° {currentHsl.s}% {currentHsl.l}%</span>
                  </div>
                </div>

                {/* 2. CMYK Offset Print Proof Swatch */}
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 flex flex-col">
                  <div
                    style={{ backgroundColor: cmykProof.hex, color: cmykTextColor }}
                    className="h-24 p-3 flex flex-col justify-between transition-colors duration-100"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-tight opacity-90">
                        CMYK / Offset
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            'cmyk',
                            `C:${currentCmyk.c}% M:${currentCmyk.m}% Y:${currentCmyk.y}% K:${currentCmyk.k}%`
                          )
                        }
                        className="p-1 rounded-md bg-black/15 hover:bg-black/25 cursor-pointer transition-colors"
                        title="Copiar CMYK"
                      >
                        {copiedId === 'cmyk' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <div>
                      <div className="text-sm font-mono font-bold tabular-nums">
                        {currentCmyk.c} · {currentCmyk.m} · {currentCmyk.y} · {currentCmyk.k}
                      </div>
                      <div className="text-[10px] font-mono opacity-85 tabular-nums">
                        Simulação papel couchê
                      </div>
                    </div>
                  </div>
                  <div className="px-3 py-2 bg-slate-50 dark:bg-[#091224] text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between font-mono tabular-nums">
                    <span>TAC {printAnalysis.tac}%</span>
                    <span>{printAnalysis.isGamutSafe ? 'Dentro da gama' : 'Atenção à gama'}</span>
                  </div>
                </div>

                {/* 3. Nearest Pantone Coated Swatch */}
                <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 flex flex-col">
                  <div
                    style={{ backgroundColor: nearestPantone.hex, color: pantoneTextColor }}
                    className="h-24 p-3 flex flex-col justify-between transition-colors duration-100"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold tracking-tight opacity-90">
                        Pantone Coated
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('pantone', nearestPantone.name)}
                        className="p-1 rounded-md bg-black/15 hover:bg-black/25 cursor-pointer transition-colors"
                        title="Copiar nome Pantone"
                      >
                        {copiedId === 'pantone' ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <div>
                      <div className="text-sm font-bold leading-tight truncate">
                        {nearestPantone.code}
                      </div>
                      <div className="text-[10px] font-mono opacity-85 tabular-nums">
                        {nearestPantone.similarity}% aprox. · ΔE {nearestPantone.deltaE}
                      </div>
                    </div>
                  </div>
                  <div className="px-3 py-2 bg-slate-50 dark:bg-[#091224] text-[11px] flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 truncate">
                      C{nearestPantone.cmyk.c} M{nearestPantone.cmyk.m} Y{nearestPantone.cmyk.y} K{nearestPantone.cmyk.k}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRgb(nearestPantone.rgb.r, nearestPantone.rgb.g, nearestPantone.rgb.b)
                      }
                      className="text-blue-600 dark:text-blue-400 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Aplicar
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive Channels (CMYK / RGB toggle + HEX direct input) */}
            <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setSliderTab('cmyk')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      sliderTab === 'cmyk'
                        ? 'bg-white dark:bg-[#142544] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Ajuste CMYK (Impressão)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSliderTab('rgb')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      sliderTab === 'rgb'
                        ? 'bg-white dark:bg-[#142544] text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Ajuste RGB (Tela)
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    HEX
                  </label>
                  <input
                    type="text"
                    value={hexDraft}
                    onChange={(e) => handleHexChange(e.target.value)}
                    maxLength={7}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-slate-900 dark:text-white tabular-nums"
                  />
                </div>
              </div>

              {sliderTab === 'cmyk' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {[
                    {
                      key: 'c' as const,
                      label: 'Ciano (C)',
                      val: currentCmyk.c,
                      accent: 'accent-cyan-500',
                      text: 'text-cyan-600 dark:text-cyan-400',
                    },
                    {
                      key: 'm' as const,
                      label: 'Magenta (M)',
                      val: currentCmyk.m,
                      accent: 'accent-pink-500',
                      text: 'text-pink-600 dark:text-pink-400',
                    },
                    {
                      key: 'y' as const,
                      label: 'Amarelo (Y)',
                      val: currentCmyk.y,
                      accent: 'accent-amber-500',
                      text: 'text-amber-600 dark:text-amber-400',
                    },
                    {
                      key: 'k' as const,
                      label: 'Preto (K)',
                      val: currentCmyk.k,
                      accent: 'accent-slate-600',
                      text: 'text-slate-700 dark:text-slate-300',
                    },
                  ].map((ch) => (
                    <div
                      key={ch.key}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-semibold ${ch.text}`}>{ch.label}</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={ch.val}
                            onChange={(e) => updateCmykChannel(ch.key, Number(e.target.value))}
                            className="w-14 px-1.5 py-0.5 text-right rounded bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-700 font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums"
                          />
                          <span className="text-[11px] font-mono text-slate-500">%</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={ch.val}
                        onChange={(e) => updateCmykChannel(ch.key, Number(e.target.value))}
                        className={`w-full cursor-pointer ${ch.accent}`}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  {[
                    {
                      label: 'Vermelho (R)',
                      val: colorR,
                      set: (v: number) => setRgb(v, colorG, colorB),
                      accent: 'accent-red-500',
                      text: 'text-red-600 dark:text-red-400',
                    },
                    {
                      label: 'Verde (G)',
                      val: colorG,
                      set: (v: number) => setRgb(colorR, v, colorB),
                      accent: 'accent-emerald-500',
                      text: 'text-emerald-600 dark:text-emerald-400',
                    },
                    {
                      label: 'Azul (B)',
                      val: colorB,
                      set: (v: number) => setRgb(colorR, colorG, v),
                      accent: 'accent-blue-500',
                      text: 'text-blue-600 dark:text-blue-400',
                    },
                  ].map((ch) => (
                    <div
                      key={ch.label}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200/80 dark:border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-semibold ${ch.text}`}>{ch.label}</span>
                        <input
                          type="number"
                          min={0}
                          max={255}
                          value={ch.val}
                          onChange={(e) => ch.set(Number(e.target.value))}
                          className="w-14 px-1.5 py-0.5 text-right rounded bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-700 font-mono text-xs font-bold text-slate-900 dark:text-white tabular-nums"
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        value={ch.val}
                        onChange={(e) => ch.set(Number(e.target.value))}
                        className={`w-full cursor-pointer ${ch.accent}`}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top 4 Closest Pantone Matches */}
            <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Aproximações Pantone Solid Coated (CIE Lab ΔE)
                </span>
                <button
                  type="button"
                  onClick={() => setShowPantoneCatalog((v) => !v)}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {showPantoneCatalog ? 'Ocultar catálogo' : `Explorar ${PANTONE_REFERENCE_LIBRARY.length} cores Pantone`}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {topPantones.map((p, idx) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => setRgb(p.rgb.r, p.rgb.g, p.rgb.b)}
                    className={`rounded-xl overflow-hidden border text-left transition-all cursor-pointer ${
                      idx === 0
                        ? 'border-blue-500 ring-1 ring-blue-500/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <div
                      style={{ backgroundColor: p.hex }}
                      className="h-11 w-full border-b border-black/10"
                    />
                    <div className="p-2 bg-slate-50 dark:bg-[#091224]">
                      <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                        {p.code}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {p.similarity}% · ΔE {p.deltaE}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums truncate">
                        C{p.cmyk.c} M{p.cmyk.m} Y{p.cmyk.y} K{p.cmyk.k}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Optional Searchable Pantone Catalog */}
              {showPantoneCatalog && (
                <div className="mt-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={pantoneSearch}
                      onChange={(e) => setPantoneSearch(e.target.value)}
                      placeholder="Buscar código Pantone (ex: 186, Reflex Blue, 347, Gold)..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-1">
                    {filteredPantoneCatalog.map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => setRgb(p.rgb.r, p.rgb.g, p.rgb.b)}
                        className="flex items-center gap-2 p-1.5 rounded-lg bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left cursor-pointer"
                      >
                        <span
                          style={{ backgroundColor: p.hex }}
                          className="w-7 h-7 rounded-md shrink-0 border border-black/10"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                            {p.code}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 truncate">
                            {p.hex}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Prepress Print Compatibility & TAC Alert */}
            <div
              className={`p-4 rounded-xl border ${
                printAnalysis.isGamutSafe
                  ? 'bg-emerald-500/5 border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
                  : 'bg-amber-500/10 border-amber-500/35 text-amber-900 dark:text-amber-200'
              } space-y-1.5`}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Compatibilidade Offset e Digital</span>
                </div>
                <span className="font-mono tabular-nums">TAC {printAnalysis.tac}%</span>
              </div>
              <p className="text-xs leading-relaxed opacity-95">{printAnalysis.recommendation}</p>
              {printAnalysis.warnings.map((w, idx) => (
                <p key={idx} className="text-[11px] leading-relaxed opacity-90">
                  • {w}
                </p>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): Image / PDF Eyedropper Sampler + Saved Project Swatches */}
        <div className="lg:col-span-5 space-y-5">
          {/* File Sampler Card */}
          <div className={`space-y-4 ${cardCls}`}>
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Amostrador em Imagem ou PDF
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Envie sua arte (PNG, JPG, WebP ou PDF) e clique ou arraste para extrair cores em RGB, CMYK e Pantone.
              </p>
            </div>

            <label className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-xl p-4 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/60 dark:bg-[#091224]/60 transition-colors">
              <input
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => handleFileUpload(e.target.files?.[0])}
                className="hidden"
              />
              <FileImage className="w-7 h-7 text-blue-500 mb-1.5" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate max-w-full">
                {sampledFileName ? sampledFileName : 'Selecionar Imagem ou PDF'}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Processamento 100% local · Suporta PDF multipáginas
              </span>
            </label>

            {sampleError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
                {sampleError}
              </div>
            )}

            {isAnalyzingFile && (
              <div className="py-8 text-center">
                <span className="inline-block w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Renderizando arquivo e extraindo paleta...
                </p>
              </div>
            )}

            {sampledImageSrc && !isAnalyzingFile && (
              <div className="space-y-3">
                {/* PDF Page Switcher if multi-page */}
                {pdfBuffer && pdfTotalPages > 1 && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs">
                    <span className="text-slate-600 dark:text-slate-300 font-medium font-mono tabular-nums">
                      Página {pdfPage} de {pdfTotalPages}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={pdfPage <= 1}
                        onClick={() => renderPdfPageToSampler(pdfBuffer, pdfPage - 1)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        title="Página anterior"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={pdfPage >= pdfTotalPages}
                        onClick={() => renderPdfPageToSampler(pdfBuffer, pdfPage + 1)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                        title="Próxima página"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Live Hover Readout Bar */}
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-[11px]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      style={{ backgroundColor: hoverSample ? hoverSample.hex : currentHex }}
                      className="w-4 h-4 rounded border border-black/20 shrink-0"
                    />
                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 truncate">
                      {hoverSample
                        ? `${hoverSample.hex} · C${hoverSample.cmyk.c} M${hoverSample.cmyk.m} Y${hoverSample.cmyk.y} K${hoverSample.cmyk.k} · ${hoverSample.pantoneCode}`
                        : 'Passe ou arraste na arte para capturar'}
                    </span>
                  </div>
                  <Pipette className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                </div>

                {/* Interactive Image Eyedropper Surface */}
                <div className="max-h-[320px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950/90 flex items-center justify-center p-2 touch-none">
                  <img
                    src={sampledImageSrc}
                    alt="Pré-visualização para amostragem de cor"
                    draggable={false}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      isSamplingDragRef.current = true;
                      samplePixelFromImageEvent(e, true);
                    }}
                    onPointerMove={(e) => {
                      samplePixelFromImageEvent(e, isSamplingDragRef.current);
                    }}
                    onPointerUp={(e) => {
                      if (isSamplingDragRef.current) {
                        isSamplingDragRef.current = false;
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                    }}
                    onPointerLeave={() => {
                      if (!isSamplingDragRef.current) setHoverSample(null);
                    }}
                    className="max-w-full h-auto cursor-crosshair rounded shadow-md select-none"
                  />
                </div>

                {/* Auto-Extracted Dominant Palette */}
                {extractedPalette.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Cores Dominantes Detectadas
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Clique para converter
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {extractedPalette.map((col, idx) => (
                        <button
                          key={`${col.hex}-${idx}`}
                          type="button"
                          onClick={() => setRgb(col.r, col.g, col.b)}
                          className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-slate-50 dark:bg-[#091224] text-left cursor-pointer transition-colors"
                        >
                          <div
                            style={{ backgroundColor: col.hex }}
                            className="w-full h-7 rounded-lg mb-1.5 border border-black/10"
                          />
                          <div className="text-[11px] font-mono font-bold text-slate-900 dark:text-white tabular-nums truncate">
                            {col.hex}
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            C{col.cmyk.c} M{col.cmyk.m} Y{col.cmyk.y} K{col.cmyk.k}
                          </div>
                          <div className="text-[10px] text-blue-600 dark:text-blue-400 font-medium truncate">
                            {col.pantoneCode}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Saved Project Swatches Card */}
          <div className={`space-y-3 ${cardCls}`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Amostras Salvas do Projeto
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Monte sua ficha técnica de cores RGB, CMYK e Pantone.
                </p>
              </div>
              {savedSwatches.length > 0 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownloadPaletteSvg}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    title="Baixar paleta em arquivo vetorial SVG"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar SVG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const spec = savedSwatches
                        .map(
                          (s, i) =>
                            `${i + 1}. HEX ${s.hex} | RGB(${s.r},${s.g},${s.b}) | CMYK(${s.cmyk.c}%,${s.cmyk.m}%,${s.cmyk.y}%,${s.cmyk.k}%) | Pantone ${s.pantoneCode}`
                        )
                        .join('\n');
                      copyText('ficha', spec);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    {copiedId === 'ficha' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar ficha</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {savedSwatches.length === 0 ? (
              <div className="py-5 px-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200/70 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                Clique em <strong>Salvar amostra</strong> para guardar cores e comparar RGB, CMYK e Pantone na mesma lista.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {savedSwatches.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800"
                  >
                    <button
                      type="button"
                      onClick={() => setRgb(s.r, s.g, s.b)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {/* Mini 3-part swatch: RGB / CMYK / Pantone */}
                      <div className="flex rounded-lg overflow-hidden border border-black/15 shrink-0">
                        <span
                          style={{ backgroundColor: s.hex }}
                          title="RGB"
                          className="w-3.5 h-9"
                        />
                        <span
                          style={{ backgroundColor: s.cmykProofHex }}
                          title="CMYK Offset"
                          className="w-3.5 h-9"
                        />
                        <span
                          style={{ backgroundColor: s.pantoneHex }}
                          title={`Pantone ${s.pantoneCode}`}
                          className="w-3.5 h-9"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums truncate">
                          {s.hex} · {s.pantoneCode}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums truncate">
                          CMYK {s.cmyk.c}% / {s.cmyk.m}% / {s.cmyk.y}% / {s.cmyk.k}%
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSavedSwatches((prev) => prev.filter((item) => item.id !== s.id))
                      }
                      title="Remover amostra"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
