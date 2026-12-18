import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Crop,
  Download,
  FlipHorizontal,
  FlipVertical,
  Image as ImageIcon,
  LayoutGrid,
  Loader2,
  Minimize2,
  Palette,
  Pipette,
  Plus,
  PlusSquare,
  RotateCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  buildCssGradient,
  ColorSwatch,
  generateColorHarmony,
  GradientStop,
  HarmonyType,
  IMAGE_PROPORTION_PRESETS,
  quantizePixelsToPalette,
  renderGradientToPngBlob,
} from '../../lib/imageDesignEngine';
import { createZipFromEntries } from '../../lib/pdfOfficeConverters';
import { ImageDesignToolMode } from '../../types/hub';
import { useHub } from '../../context/HubContext';
import { BeforeAfterCompare } from '../ui/BeforeAfterCompare';

interface ImageDesignSuiteToolProps {
  mode: ImageDesignToolMode;
  toolId: string;
}

interface LoadedImg {
  id: string;
  file: File;
  width: number;
  height: number;
  previewUrl: string;
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Falha ao carregar imagem no Canvas.'));
    img.src = src;
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ImageDesignSuiteTool: React.FC<ImageDesignSuiteToolProps> = ({
  mode,
  toolId,
}) => {
  const { recordToolActivity, registerSessionArtifact } = useHub();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [images, setImages] = useState<LoadedImg[]>([]);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Outputs for image-based tools
  const [outputs, setOutputs] = useState<
    Array<{
      name: string;
      mimeType: string;
      blob: Blob;
      previewUrl: string;
      width: number;
      height: number;
      originalBytes?: number;
      newBytes: number;
    }>
  >([]);
  const [zipUrl, setZipUrl] = useState<string | null>(null);

  // Compress state
  const [compressFormat, setCompressFormat] = useState<'image/jpeg' | 'image/webp'>('image/webp');
  const [compressQuality, setCompressQuality] = useState<number>(75);

  // Crop state (on first image)
  const [cropRatio, setCropRatio] = useState<'free' | '1:1' | '4:3' | '16:9' | '4:5'>('1:1');
  const [cropX, setCropX] = useState<number>(0);
  const [cropY, setCropY] = useState<number>(0);
  const [cropW, setCropW] = useState<number>(400);
  const [cropH, setCropH] = useState<number>(400);
  const [cropOutputFmt, setCropOutputFmt] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');

  // Rotate / Flip state
  const [rotateDeg, setRotateDeg] = useState<number>(90);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Custom Canvas / Presets state
  const [canvasW, setCanvasW] = useState<number>(1080);
  const [canvasH, setCanvasH] = useState<number>(1080);
  const [canvasBgType, setCanvasBgType] = useState<'solid' | 'transparent' | 'grid'>('solid');
  const [canvasColor, setCanvasColor] = useState<string>('#1e3a8a');
  const [canvasLabel, setCanvasLabel] = useState<string>('');
  const [canvasExportFmt, setCanvasExportFmt] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('1_1');
  const [presetFitMode, setPresetFitMode] = useState<'cover' | 'contain'>('cover');

  // Palette state
  const [baseHex, setBaseHex] = useState<string>('#2563EB');
  const [harmonyType, setHarmonyType] = useState<HarmonyType>('complementar');

  // Gradient state
  const [gradType, setGradType] = useState<'linear' | 'radial'>('linear');
  const [gradAngle, setGradAngle] = useState<number>(135);
  const [gradStops, setGradStops] = useState<GradientStop[]>([
    { color: '#1d4ed8', position: 0 },
    { color: '#7c3aed', position: 100 },
  ]);
  const [gradExportW, setGradExportW] = useState<number>(1920);
  const [gradExportH, setGradExportH] = useState<number>(1080);

  // Color extraction state
  const [extractedSwatches, setExtractedSwatches] = useState<ColorSwatch[]>([]);

  useEffect(() => {
    setErrorMsg(null);
    setOutputs((prev) => {
      prev.forEach((o) => URL.revokeObjectURL(o.previewUrl));
      return [];
    });
    if (zipUrl) {
      URL.revokeObjectURL(zipUrl);
      setZipUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (images[0]) {
      const w = images[0].width;
      const h = images[0].height;
      const sq = Math.min(w, h);
      setCropX(Math.floor((w - sq) / 2));
      setCropY(Math.floor((h - sq) / 2));
      setCropW(sq);
      setCropH(sq);
    }
  }, [images]);

  const copyValue = async (key: string, text: string) => {
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Fallback ignored
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    const loaded: LoadedImg[] = [];

    for (const f of Array.from(fileList)) {
      if (!f.type.startsWith('image/')) continue;
      const previewUrl = URL.createObjectURL(f);
      try {
        const img = await loadHtmlImage(previewUrl);
        loaded.push({
          id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          file: f,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          previewUrl,
        });
      } catch {
        URL.revokeObjectURL(previewUrl);
      }
    }

    if (loaded.length === 0) {
      setErrorMsg('Nenhuma imagem válida encontrada (JPG, PNG, WebP, GIF, BMP ou SVG).');
      return;
    }

    if (mode === 'crop' || mode === 'extract_colors' || mode === 'presets') {
      setImages((prev) => {
        prev.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        return [loaded[0]];
      });
      if (mode === 'extract_colors') {
        await runExtractColors(loaded[0]);
      }
    } else {
      setImages((prev) => [...prev, ...loaded]);
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const clearOutputs = () => {
    setOutputs((prev) => {
      prev.forEach((o) => URL.revokeObjectURL(o.previewUrl));
      return [];
    });
    if (zipUrl) {
      URL.revokeObjectURL(zipUrl);
      setZipUrl(null);
    }
  };

  const runCompress = async () => {
    if (images.length === 0) return;
    setProcessing(true);
    setErrorMsg(null);
    clearOutputs();
    try {
      const newOuts = [];
      for (const item of images) {
        const img = await loadHtmlImage(item.previewUrl);
        const canvas = document.createElement('canvas');
        canvas.width = item.width;
        canvas.height = item.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas indisponível.');
        if (compressFormat === 'image/jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
        ctx.drawImage(img, 0, 0);
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Falha ao comprimir imagem.'))),
            compressFormat,
            compressQuality / 100
          );
        });
        const ext = compressFormat === 'image/webp' ? 'webp' : 'jpg';
        const outName = item.file.name.replace(/\.[^.]+$/, '') + `_comprimida.${ext}`;
        const url = URL.createObjectURL(blob);
        newOuts.push({
          name: outName,
          mimeType: compressFormat,
          blob,
          previewUrl: url,
          width: canvas.width,
          height: canvas.height,
          originalBytes: item.file.size,
          newBytes: blob.size,
        });
        registerSessionArtifact({
          fileName: outName,
          mimeType: compressFormat,
          sizeBytes: blob.size,
          toolId,
          blob,
        });
      }
      setOutputs(newOuts);

      if (newOuts.length > 1) {
        const zipEntries = newOuts.map((o) => ({
          name: o.name,
          data: o.blob,
        }));
        const zipBytes = await createZipFromEntries(zipEntries);
        setZipUrl(URL.createObjectURL(new Blob([zipBytes.slice()], { type: 'application/zip' })));
      }
      recordToolActivity(toolId, newOuts.length, 'sucesso', `Qualidade ${compressQuality}%`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao comprimir.');
    } finally {
      setProcessing(false);
    }
  };

  const applyAspectPreset = (ratio: typeof cropRatio) => {
    setCropRatio(ratio);
    const img = images[0];
    if (!img || ratio === 'free') return;
    const [rw, rh] = ratio.split(':').map(Number);
    const targetRatio = rw / rh;
    let w = img.width - cropX;
    let h = Math.round(w / targetRatio);
    if (cropY + h > img.height) {
      h = img.height - cropY;
      w = Math.round(h * targetRatio);
    }
    setCropW(Math.max(10, w));
    setCropH(Math.max(10, h));
  };

  const runCrop = async () => {
    const src = images[0];
    if (!src) return;
    setProcessing(true);
    setErrorMsg(null);
    clearOutputs();
    try {
      const img = await loadHtmlImage(src.previewUrl);
      const safeX = Math.max(0, Math.min(src.width - 1, cropX));
      const safeY = Math.max(0, Math.min(src.height - 1, cropY));
      const safeW = Math.max(1, Math.min(src.width - safeX, cropW));
      const safeH = Math.max(1, Math.min(src.height - safeY, cropH));

      const canvas = document.createElement('canvas');
      canvas.width = safeW;
      canvas.height = safeH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponível.');
      if (cropOutputFmt === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, safeW, safeH);
      }
      ctx.drawImage(img, safeX, safeY, safeW, safeH, 0, 0, safeW, safeH);

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Falha ao recortar.'))),
          cropOutputFmt,
          0.92
        );
      });
      const ext = cropOutputFmt === 'image/png' ? 'png' : cropOutputFmt === 'image/webp' ? 'webp' : 'jpg';
      const outName = src.file.name.replace(/\.[^.]+$/, '') + `_recorte.${ext}`;
      setOutputs([
        {
          name: outName,
          mimeType: cropOutputFmt,
          blob,
          previewUrl: URL.createObjectURL(blob),
          width: safeW,
          height: safeH,
          originalBytes: src.file.size,
          newBytes: blob.size,
        },
      ]);
      registerSessionArtifact({
        fileName: outName,
        mimeType: cropOutputFmt,
        sizeBytes: blob.size,
        toolId,
        blob,
      });
      recordToolActivity(toolId, 1, 'sucesso', `${safeW}×${safeH} px`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao cortar imagem.');
    } finally {
      setProcessing(false);
    }
  };

  const runRotateFlip = async () => {
    if (images.length === 0) return;
    setProcessing(true);
    setErrorMsg(null);
    clearOutputs();
    try {
      const rad = (rotateDeg * Math.PI) / 180;
      const newOuts = [];
      for (const item of images) {
        const img = await loadHtmlImage(item.previewUrl);
        const absCos = Math.abs(Math.cos(rad));
        const absSin = Math.abs(Math.sin(rad));
        const outW = Math.max(1, Math.round(item.width * absCos + item.height * absSin));
        const outH = Math.max(1, Math.round(item.width * absSin + item.height * absCos));

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas indisponível.');
        ctx.translate(outW / 2, outH / 2);
        ctx.rotate(rad);
        ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
        ctx.drawImage(img, -item.width / 2, -item.height / 2);

        const mime =
          item.file.type === 'image/jpeg'
            ? 'image/jpeg'
            : item.file.type === 'image/webp'
            ? 'image/webp'
            : 'image/png';
        const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('Falha ao girar imagem.'))),
            mime,
            0.94
          );
        });
        const outName = item.file.name.replace(/\.[^.]+$/, '') + `_rotacionada.${ext}`;
        newOuts.push({
          name: outName,
          mimeType: mime,
          blob,
          previewUrl: URL.createObjectURL(blob),
          width: outW,
          height: outH,
          originalBytes: item.file.size,
          newBytes: blob.size,
        });
        registerSessionArtifact({
          fileName: outName,
          mimeType: mime,
          sizeBytes: blob.size,
          toolId,
          blob,
        });
      }
      setOutputs(newOuts);
      recordToolActivity(toolId, newOuts.length, 'sucesso', `${rotateDeg}°`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao girar imagem.');
    } finally {
      setProcessing(false);
    }
  };

  const runCreateCanvas = async (width: number, height: number, useUploadedPhoto = false) => {
    setProcessing(true);
    setErrorMsg(null);
    clearOutputs();
    try {
      const w = Math.max(16, Math.min(6000, Math.round(width)));
      const h = Math.max(16, Math.min(6000, Math.round(height)));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponível.');

      const mime = canvasExportFmt;
      if (canvasBgType === 'solid' || mime === 'image/jpeg') {
        ctx.fillStyle = canvasBgType === 'transparent' ? '#ffffff' : canvasColor;
        ctx.fillRect(0, 0, w, h);
      } else if (canvasBgType === 'grid') {
        ctx.fillStyle = canvasColor;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1;
        const step = Math.max(24, Math.round(Math.min(w, h) / 12));
        for (let x = step; x < w; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = step; y < h; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
      }

      if (useUploadedPhoto && images[0]) {
        const img = await loadHtmlImage(images[0].previewUrl);
        const scale =
          presetFitMode === 'cover'
            ? Math.max(w / img.width, h / img.height)
            : Math.min(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }

      if (canvasLabel.trim()) {
        const fontSize = Math.max(18, Math.round(Math.min(w, h) * 0.045));
        ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(canvasLabel.trim(), w / 2, h / 2);
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Falha ao gerar imagem.'))),
          mime,
          0.94
        );
      });
      const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
      const outName = `arte_${w}x${h}.${ext}`;
      setOutputs([
        {
          name: outName,
          mimeType: mime,
          blob,
          previewUrl: URL.createObjectURL(blob),
          width: w,
          height: h,
          newBytes: blob.size,
        },
      ]);
      registerSessionArtifact({
        fileName: outName,
        mimeType: mime,
        sizeBytes: blob.size,
        toolId,
        blob,
      });
      recordToolActivity(toolId, 1, 'sucesso', `${w}×${h} px`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao criar imagem.');
    } finally {
      setProcessing(false);
    }
  };

  const runExtractColors = async (targetImg?: LoadedImg) => {
    const src = targetImg || images[0];
    if (!src) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const img = await loadHtmlImage(src.previewUrl);
      const sampleW = Math.min(200, img.width);
      const sampleH = Math.max(1, Math.round((img.height / img.width) * sampleW));
      const canvas = document.createElement('canvas');
      canvas.width = sampleW;
      canvas.height = sampleH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponível.');
      ctx.drawImage(img, 0, 0, sampleW, sampleH);
      const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
      const swatches = quantizePixelsToPalette(data, 6);
      setExtractedSwatches(swatches);
      recordToolActivity(toolId, 1, 'sucesso', `${swatches.length} cores extraídas`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao analisar pixels.');
    } finally {
      setProcessing(false);
    }
  };

  const exportPalettePng = async (swatches: ColorSwatch[], title: string) => {
    const w = 1000;
    const h = 360;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(title, 30, 44);

    const colW = (w - 60) / Math.max(1, swatches.length);
    swatches.forEach((s, i) => {
      const x = 30 + i * colW;
      ctx.fillStyle = s.hex;
      ctx.fillRect(x, 72, colW - 12, 180);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(s.hex, x, 280);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '13px monospace';
      ctx.fillText(`CMYK ${s.cmyk.c}/${s.cmyk.m}/${s.cmyk.y}/${s.cmyk.k}`, x, 308);
    });

    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Erro'))), 'image/png')
    );
    const outName = `paleta_${Date.now()}.png`;
    registerSessionArtifact({
      fileName: outName,
      mimeType: 'image/png',
      sizeBytes: blob.size,
      toolId,
      blob,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    URL.revokeObjectURL(url);
    recordToolActivity(toolId, 1, 'sucesso', `Paleta exportada (${swatches.length} cores)`);
  };

  const exportPaletteSvg = (swatches: ColorSwatch[], title: string) => {
    const itemWidth = 140;
    const itemHeight = 220;
    const totalW = swatches.length * itemWidth + 60;
    const totalH = 340;

    let svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}">
  <style>
    .title { font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 22px; font-weight: 800; fill: #0F172A; }
    .subtitle { font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 13px; fill: #64748B; }
    .card-bg { fill: #FFFFFF; stroke: #E2E8F0; stroke-width: 1.5; rx: 14px; }
    .label-hex { font-family: 'JetBrains Mono', monospace; font-size: 14px; font-weight: 700; fill: #2563EB; }
    .label-meta { font-family: 'JetBrains Mono', monospace; font-size: 11px; fill: #475569; }
    .label-name { font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 12px; font-weight: 600; fill: #0F172A; }
  </style>
  <rect width="100%" height="100%" fill="#F8FAFC" rx="16"/>
  <text x="30" y="45" class="title">${title}</text>
  <text x="30" y="68" class="subtitle">Harmonia cromática gerada no STALO HUB (RGB / CMYK / HEX)</text>
`;

    swatches.forEach((s, idx) => {
      const x = 30 + idx * itemWidth;
      const y = 95;

      svgContent += `  <g transform="translate(${x}, ${y})">
    <rect width="${itemWidth - 12}" height="${itemHeight - 12}" class="card-bg" />
    <rect x="12" y="12" width="${itemWidth - 36}" height="100" fill="${s.hex}" rx="10" stroke="rgba(0,0,0,0.08)" stroke-width="1"/>
    <text x="16" y="132" class="label-name">${s.label}</text>
    <text x="16" y="154" class="label-hex">${s.hex}</text>
    <text x="16" y="174" class="label-meta">RGB: ${s.rgb.r}, ${s.rgb.g}, ${s.rgb.b}</text>
    <text x="16" y="192" class="label-meta">CMYK: ${s.cmyk.c}/${s.cmyk.m}/${s.cmyk.y}/${s.cmyk.k}</text>
  </g>\n`;
    });

    svgContent += `</svg>`;

    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const outName = `paleta_${Date.now()}.svg`;
    registerSessionArtifact({
      fileName: outName,
      mimeType: 'image/svg+xml',
      sizeBytes: blob.size,
      toolId,
      blob,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    URL.revokeObjectURL(url);
    recordToolActivity(toolId, 1, 'sucesso', `Paleta exportada em SVG (${swatches.length} cores)`);
  };

  const paletteSwatches = useMemo(
    () => generateColorHarmony(baseHex, harmonyType),
    [baseHex, harmonyType]
  );

  const cssGradientValue = useMemo(
    () => buildCssGradient(gradType, gradAngle, gradStops),
    [gradType, gradAngle, gradStops]
  );

  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';
  const cardCls =
    'rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5';

  // =========================================================
  // RENDER BY MODE
  // =========================================================

  if (mode === 'palette') {
    return (
      <div className="space-y-5">
        <div className={`grid grid-cols-1 lg:grid-cols-12 gap-5 ${cardCls}`}>
          <div className="lg:col-span-4 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Gerador de Harmonia Cromática
            </h3>
            <div>
              <label className={labelCls}>Cor base (HEX)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={baseHex}
                  onChange={(e) => setBaseHex(e.target.value.toUpperCase())}
                  className="w-11 h-10 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={baseHex}
                  onChange={(e) => setBaseHex(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Regra de harmonia</label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['complementar', 'Complementar'],
                    ['analoga', 'Análoga'],
                    ['triade', 'Tríade'],
                    ['monocromatica', 'Monocromática'],
                    ['tetrade', 'Tétrade'],
                  ] as Array<[HarmonyType, string]>
                ).map(([hId, label]) => (
                  <button
                    key={hId}
                    type="button"
                    onClick={() => setHarmonyType(hId)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer text-left ${
                      harmonyType === hId
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => exportPalettePng(paletteSwatches, `STALO Paleta · ${harmonyType}`)}
                className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar PNG</span>
              </button>
              <button
                type="button"
                onClick={() => exportPaletteSvg(paletteSwatches, `STALO Paleta · ${harmonyType}`)}
                className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar SVG</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-5 gap-3">
            {paletteSwatches.map((sw, idx) => (
              <div
                key={idx}
                className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091224] flex flex-col"
              >
                <div style={{ backgroundColor: sw.hex }} className="h-28 w-full" />
                <div className="p-3 space-y-1.5 flex-1">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {sw.label}
                  </p>
                  <button
                    type="button"
                    onClick={() => copyValue(`hex-${idx}`, sw.hex)}
                    className="w-full flex items-center justify-between text-xs font-mono font-bold text-blue-600 dark:text-blue-400 cursor-pointer"
                  >
                    <span>{sw.hex}</span>
                    {copiedKey === `hex-${idx}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    RGB({sw.rgb.r}, {sw.rgb.g}, {sw.rgb.b})
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    CMYK {sw.cmyk.c}/{sw.cmyk.m}/{sw.cmyk.y}/{sw.cmyk.k}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'gradient') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Estúdio de Gradientes CSS e PNG
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {(['linear', 'radial'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setGradType(t)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                  gradType === t
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {t === 'linear' ? 'Linear' : 'Radial'}
              </button>
            ))}
          </div>

          {gradType === 'linear' && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">Ângulo</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{gradAngle}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={gradAngle}
                onChange={(e) => setGradAngle(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className={labelCls}>Pontos de cor (Stops)</span>
              {gradStops.length < 5 && (
                <button
                  type="button"
                  onClick={() =>
                    setGradStops((prev) => [...prev, { color: '#06b6d4', position: 50 }])
                  }
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Adicionar cor
                </button>
              )}
            </div>

            {gradStops.map((stop, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="color"
                  value={stop.color}
                  onChange={(e) =>
                    setGradStops((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, color: e.target.value } : s))
                    )
                  }
                  className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  value={stop.color}
                  onChange={(e) =>
                    setGradStops((prev) =>
                      prev.map((s, i) => (i === idx ? { ...s, color: e.target.value } : s))
                    )
                  }
                  className={inputCls}
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={stop.position}
                  onChange={(e) =>
                    setGradStops((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, position: Number(e.target.value) || 0 } : s
                      )
                    )
                  }
                  className={`${inputCls} w-20`}
                />
                {gradStops.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setGradStops((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <div>
              <label className={labelCls}>Largura PNG (px)</label>
              <input
                type="number"
                min={64}
                max={4096}
                value={gradExportW}
                onChange={(e) => setGradExportW(Number(e.target.value) || 1920)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Altura PNG (px)</label>
              <input
                type="number"
                min={64}
                max={4096}
                value={gradExportH}
                onChange={(e) => setGradExportH(Number(e.target.value) || 1080)}
                className={inputCls}
              />
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={async () => {
              setProcessing(true);
              try {
                const blob = await renderGradientToPngBlob({
                  width: gradExportW,
                  height: gradExportH,
                  type: gradType,
                  angleDeg: gradAngle,
                  stops: gradStops,
                });
                const outName = `gradiente_${gradExportW}x${gradExportH}.png`;
                registerSessionArtifact({
                  fileName: outName,
                  mimeType: 'image/png',
                  sizeBytes: blob.size,
                  toolId,
                  blob,
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = outName;
                a.click();
                URL.revokeObjectURL(url);
                recordToolActivity(toolId, 1, 'sucesso', `${gradExportW}×${gradExportH} px`);
              } finally {
                setProcessing(false);
              }
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Baixar gradiente em PNG ({gradExportW}×{gradExportH})</span>
          </button>
        </div>

        <div className={`lg:col-span-7 space-y-4 ${cardCls}`}>
          <div
            style={{ background: cssGradientValue }}
            className="w-full h-72 rounded-xl border border-slate-200 dark:border-slate-800"
          />
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Código CSS gerado
              </span>
              <button
                type="button"
                onClick={() => copyValue('css-grad', `background: ${cssGradientValue};`)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
              >
                {copiedKey === 'css-grad' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'css-grad' ? 'Copiado' : 'Copiar CSS'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
              {`background: ${cssGradientValue};`}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  // Remaining image & canvas tools share clean upload / controls / preview layout
  const needsFileUpload =
    mode === 'compress' ||
    mode === 'crop' ||
    mode === 'rotate' ||
    mode === 'extract_colors';

  const activePreset =
    IMAGE_PROPORTION_PRESETS.find((p) => p.id === selectedPresetId) || IMAGE_PROPORTION_PRESETS[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
        {(needsFileUpload || mode === 'presets') && (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFilesSelected(e.dataTransfer.files);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500/60 bg-slate-50/70 dark:bg-[#091224]/70 p-5 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple={mode === 'compress' || mode === 'rotate'}
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <Upload className="w-6 h-6 text-blue-500 mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              {mode === 'presets'
                ? 'Opcional: envie uma foto para enquadrar na proporção'
                : 'Selecione ou arraste imagens aqui'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              PNG, JPG, WebP, GIF, BMP ou SVG · Processamento local
            </p>
          </div>
        )}

        {images.length > 0 && (
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {images.map((im) => (
              <div
                key={im.id}
                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={im.previewUrl}
                    alt={im.file.name}
                    className="w-8 h-8 rounded object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white truncate">
                      {im.file.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {im.width}×{im.height} px · {formatBytes(im.file.size)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeImage(im.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Mode-specific controls */}
        {mode === 'compress' && (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Formato de compressão</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCompressFormat('image/webp')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                    compressFormat === 'image/webp'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  WebP (Menor peso)
                </button>
                <button
                  type="button"
                  onClick={() => setCompressFormat('image/jpeg')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                    compressFormat === 'image/jpeg'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  JPG (Universal)
                </button>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">Qualidade</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {compressQuality}%
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={95}
                value={compressQuality}
                onChange={(e) => setCompressQuality(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <button
              type="button"
              disabled={images.length === 0 || processing}
              onClick={runCompress}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Minimize2 className="w-4 h-4" />}
              <span>Comprimir imagens</span>
            </button>
          </div>
        )}

        {mode === 'crop' && (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Proporção de corte</label>
              <div className="flex flex-wrap gap-1.5">
                {(['free', '1:1', '4:3', '16:9', '4:5'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => applyAspectPreset(r)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                      cropRatio === r
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {r === 'free' ? 'Livre' : r}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>X inicial (px)</label>
                <input type="number" min={0} value={cropX} onChange={(e) => setCropX(Number(e.target.value) || 0)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Y inicial (px)</label>
                <input type="number" min={0} value={cropY} onChange={(e) => setCropY(Number(e.target.value) || 0)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Largura corte (px)</label>
                <input type="number" min={10} value={cropW} onChange={(e) => setCropW(Number(e.target.value) || 10)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Altura corte (px)</label>
                <input type="number" min={10} value={cropH} onChange={(e) => setCropH(Number(e.target.value) || 10)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Formato de saída</label>
              <select
                value={cropOutputFmt}
                onChange={(e) => setCropOutputFmt(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')}
                className={inputCls}
              >
                <option value="image/png">PNG</option>
                <option value="image/jpeg">JPG</option>
                <option value="image/webp">WebP</option>
              </select>
            </div>
            <button
              type="button"
              disabled={!images[0] || processing}
              onClick={runCrop}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Crop className="w-4 h-4" />}
              <span>Aplicar recorte</span>
            </button>
          </div>
        )}

        {mode === 'rotate' && (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Ângulo de rotação</label>
              <div className="grid grid-cols-4 gap-1.5 mb-2">
                {[90, 180, 270, 0].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setRotateDeg(deg)}
                    className={`py-1.5 rounded-lg text-xs font-mono font-semibold border cursor-pointer ${
                      rotateDeg === deg
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
              <input
                type="number"
                value={rotateDeg}
                onChange={(e) => setRotateDeg(Number(e.target.value) || 0)}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFlipH((v) => !v)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  flipH
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
                <span>Espelhar Horiz.</span>
              </button>
              <button
                type="button"
                onClick={() => setFlipV((v) => !v)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  flipV
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <FlipVertical className="w-3.5 h-3.5" />
                <span>Espelhar Vert.</span>
              </button>
            </div>

            <button
              type="button"
              disabled={images.length === 0 || processing}
              onClick={runRotateFlip}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCw className="w-4 h-4" />}
              <span>Girar / espelhar imagens</span>
            </button>
          </div>
        )}

        {mode === 'custom_canvas' && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Criar Tela / Arte em Dimensões Exatas
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Largura (px)</label>
                <input type="number" min={16} max={6000} value={canvasW} onChange={(e) => setCanvasW(Number(e.target.value) || 100)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Altura (px)</label>
                <input type="number" min={16} max={6000} value={canvasH} onChange={(e) => setCanvasH(Number(e.target.value) || 100)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Preenchimento</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['solid', 'Cor Sólida'],
                    ['grid', 'Grade Técnica'],
                    ['transparent', 'Transparente'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setCanvasBgType(id)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                      canvasBgType === id
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {canvasBgType !== 'transparent' && (
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={canvasColor}
                  onChange={(e) => setCanvasColor(e.target.value)}
                  className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer"
                />
                <input type="text" value={canvasColor} onChange={(e) => setCanvasColor(e.target.value)} className={inputCls} />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Texto central (opcional)</label>
                <input type="text" value={canvasLabel} onChange={(e) => setCanvasLabel(e.target.value)} placeholder="Ex: 1080×1080" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Formato</label>
                <select
                  value={canvasExportFmt}
                  onChange={(e) => setCanvasExportFmt(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')}
                  className={inputCls}
                >
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </div>
            </div>
            <button
              type="button"
              disabled={processing}
              onClick={() => runCreateCanvas(canvasW, canvasH, false)}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <PlusSquare className="w-4 h-4" />
              <span>Gerar imagem {canvasW}×{canvasH}</span>
            </button>
          </div>
        )}

        {mode === 'presets' && (
          <div className="space-y-3">
            <label className={labelCls}>Proporções e formatos prontos</label>
            <div className="grid grid-cols-1 gap-1.5">
              {IMAGE_PROPORTION_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPresetId(p.id)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs border cursor-pointer ${
                    selectedPresetId === p.id
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="font-semibold">{p.name}</span>
                  <span className="font-mono text-[11px] opacity-85">
                    {p.widthPx}×{p.heightPx} px
                  </span>
                </button>
              ))}
            </div>

            {images[0] && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPresetFitMode('cover')}
                  className={`py-1.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                    presetFitMode === 'cover'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Preencher (Cover)
                </button>
                <button
                  type="button"
                  onClick={() => setPresetFitMode('contain')}
                  className={`py-1.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                    presetFitMode === 'contain'
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Conter (Margem)
                </button>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="color"
                value={canvasColor}
                onChange={(e) => setCanvasColor(e.target.value)}
                className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Cor de fundo ({canvasColor})
              </span>
            </div>

            <button
              type="button"
              disabled={processing}
              onClick={() => runCreateCanvas(activePreset.widthPx, activePreset.heightPx, true)}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
              <span>Exportar {activePreset.name}</span>
            </button>
          </div>
        )}

        {mode === 'extract_colors' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              A análise é executada pixel a pixel no Canvas local identificando até 6 tons predominantes.
            </p>
            <button
              type="button"
              disabled={!images[0] || processing}
              onClick={() => runExtractColors()}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Pipette className="w-4 h-4" />
              <span>Extrair paleta dominante</span>
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Right Column: Results & Previews */}
      <div className={`lg:col-span-7 space-y-4 ${cardCls}`}>
        {mode === 'extract_colors' ? (
          extractedSwatches.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Paleta extraída da imagem
                </h4>
                <button
                  type="button"
                  onClick={() =>
                    exportPalettePng(extractedSwatches, 'STALO · Cores Extraídas')
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar cartela PNG</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {extractedSwatches.map((sw, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800"
                  >
                    <div
                      style={{ backgroundColor: sw.hex }}
                      className="w-14 h-14 rounded-xl border border-black/10 shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => copyValue(`ext-${i}`, sw.hex)}
                          className="font-mono text-sm font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>{sw.hex}</span>
                          {copiedKey === `ext-${i}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-blue-500" />
                          )}
                        </button>
                        {typeof sw.sharePercent === 'number' && (
                          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            {sw.sharePercent}%
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        RGB({sw.rgb.r}, {sw.rgb.g}, {sw.rgb.b})
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        CMYK {sw.cmyk.c}/{sw.cmyk.m}/{sw.cmyk.y}/{sw.cmyk.k}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
              <Palette className="w-8 h-8 mb-2 opacity-60" />
              <p className="text-xs">Envie uma imagem à esquerda para extrair suas cores dominantes.</p>
            </div>
          )
        ) : outputs.length > 0 ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                <span>{outputs.length} arquivo(s) processado(s)</span>
              </div>
              {zipUrl && (
                <a
                  href={zipUrl}
                  download={`imagens_stalo_${Date.now()}.zip`}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar tudo (.ZIP)</span>
                </a>
              )}
            </div>

            {/* Interactive Before/After Comparator when original & processed image exist */}
            {images[0] && outputs[0] && (mode === 'compress' || mode === 'crop' || mode === 'rotate' || mode === 'presets') && (
              <BeforeAfterCompare
                beforeSrc={images[0].previewUrl}
                afterSrc={outputs[0].previewUrl}
                beforeLabel="Original"
                afterLabel="Resultado"
                beforeMeta={`${images[0].width}×${images[0].height} · ${formatBytes(images[0].file.size)}`}
                afterMeta={`${outputs[0].width}×${outputs[0].height} · ${formatBytes(outputs[0].newBytes)}`}
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {outputs.map((out, i) => {
                const savingPct =
                  out.originalBytes && out.originalBytes > 0
                    ? Math.round((1 - out.newBytes / out.originalBytes) * 100)
                    : null;
                return (
                  <div
                    key={i}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#091224] overflow-hidden flex flex-col"
                  >
                    <div className="h-44 bg-slate-100 dark:bg-[#060d1b] flex items-center justify-center p-2">
                      <img
                        src={out.previewUrl}
                        alt={out.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="p-3 space-y-2">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {out.name}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {out.width}×{out.height} px · {formatBytes(out.newBytes)}
                        {savingPct !== null && (
                          <span
                            className={
                              savingPct >= 0
                                ? ' text-emerald-600 dark:text-emerald-400 font-semibold'
                                : ' text-amber-600 dark:text-amber-400'
                            }
                          >
                            {' '}
                            ({savingPct >= 0 ? `−${savingPct}%` : `+${Math.abs(savingPct)}%`})
                          </span>
                        )}
                      </p>
                      <a
                        href={out.previewUrl}
                        download={out.name}
                        className="w-full min-h-[42px] py-2 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar imagem</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : images[0] && mode === 'crop' ? (
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Área de recorte ({cropW}×{cropH} px em {images[0].width}×{images[0].height} px)
            </span>
            <div className="relative rounded-xl bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-center min-h-[260px]">
              <img
                src={images[0].previewUrl}
                alt={images[0].file.name}
                className="max-h-72 object-contain"
              />
            </div>
          </div>
        ) : (
          <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
            <ImageIcon className="w-8 h-8 mb-2 opacity-60" />
            <p className="text-xs">
              Configure os parâmetros à esquerda e clique no botão principal para gerar a saída.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
