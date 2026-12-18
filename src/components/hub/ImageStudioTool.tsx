import React, { useState, useRef, useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Link2,
  Link2Off,
  Loader2,
  Maximize2,
  Package,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  computeTargetDimensions,
  ImageOutputFormat,
  ProcessedImageResult,
  processImageWithCanvas,
  readImageDimensionsFromFile,
} from '../../lib/imageToolsEngine';
import { createZipFromEntries } from '../../lib/pdfOfficeConverters';
import { useHub } from '../../context/HubContext';
import { AnimatedFileUpload } from '../ui/AnimatedFileUpload';
import { BeforeAfterCompare } from '../ui/BeforeAfterCompare';
import { ZoomablePreview } from '../ui/ZoomablePreview';

interface LoadedImageItem {
  id: string;
  file: File;
  width: number;
  height: number;
  previewUrl: string;
}

export type ImageStudioMode = 'resize' | 'png' | 'jpg' | 'webp';

interface ImageStudioToolProps {
  mode: ImageStudioMode;
  toolId: string;
}

const MODE_COPY: Record<
  ImageStudioMode,
  { title: string; subtitle: string; defaultFormat: ImageOutputFormat; ctaLabel: string }
> = {
  resize: {
    title: 'Redimensionar imagens',
    subtitle:
      'Altere dimensões em pixels ou por escala percentual via Canvas API preservando a proporção original quando solicitado.',
    defaultFormat: 'original',
    ctaLabel: 'Redimensionar imagens',
  },
  png: {
    title: 'Converter para PNG',
    subtitle:
      'Converta imagens JPG, WebP, BMP, GIF ou SVG para PNG sem perdas e mantendo canal alfa de transparência.',
    defaultFormat: 'png',
    ctaLabel: 'Converter para PNG',
  },
  jpg: {
    title: 'Converter para JPG',
    subtitle:
      'Exporte em JPG com controle fino de qualidade e preenchimento de fundo sólido para imagens transparentes.',
    defaultFormat: 'jpg',
    ctaLabel: 'Converter para JPG',
  },
  webp: {
    title: 'Converter para WebP',
    subtitle:
      'Gere imagens WebP leves mantendo transparência e nitidez para sites, catálogos digitais e lojas virtuais.',
    defaultFormat: 'webp',
    ctaLabel: 'Converter para WebP',
  },
};

function formatFileBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ImageStudioTool: React.FC<ImageStudioToolProps> = ({ mode, toolId }) => {
  const { recordToolActivity, registerSessionArtifact } = useHub();

  const copy = MODE_COPY[mode];

  const [items, setItems] = useState<LoadedImageItem[]>([]);
  const [results, setResults] = useState<ProcessedImageResult[]>([]);
  const [compareIdx, setCompareIdx] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'compare' | 'zoom'>('compare');
  const [zipDownloadUrl, setZipDownloadUrl] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Resize options
  const [resizeMethod, setResizeMethod] = useState<'pixels' | 'percent'>('pixels');
  const [targetWidth, setTargetWidth] = useState<string>('');
  const [targetHeight, setTargetHeight] = useState<string>('');
  const [scalePercent, setScalePercent] = useState<number>(50);
  const [keepAspectRatio, setKeepAspectRatio] = useState<boolean>(true);
  const [optionalResizeOnConvert, setOptionalResizeOnConvert] = useState<boolean>(false);

  // Format & quality options
  const [outputFormat, setOutputFormat] = useState<ImageOutputFormat>(copy.defaultFormat);
  const [quality, setQuality] = useState<number>(mode === 'webp' ? 85 : 90);
  const [jpgBackground, setJpgBackground] = useState<string>('#ffffff');

  // Reset options cleanly when switching between resize / png / jpg / webp
  useEffect(() => {
    setOutputFormat(MODE_COPY[mode].defaultFormat);
    setQuality(mode === 'webp' ? 85 : 90);
    setOptionalResizeOnConvert(false);
    setErrorMsg(null);
    setResults((prev) => {
      prev.forEach((r) => URL.revokeObjectURL(r.previewUrl));
      return [];
    });
    if (zipDownloadUrl) {
      URL.revokeObjectURL(zipDownloadUrl);
      setZipDownloadUrl(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      items.forEach((it) => URL.revokeObjectURL(it.previewUrl));
      results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
      if (zipDownloadUrl) URL.revokeObjectURL(zipDownloadUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const primaryItem = items[0] || null;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const newItems: LoadedImageItem[] = [];
    const skipped: string[] = [];

    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|gif|bmp|svg)$/i.test(file.name)) {
        skipped.push(file.name);
        continue;
      }
      try {
        const meta = await readImageDimensionsFromFile(file);
        newItems.push({
          id: `src_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          file,
          width: meta.width,
          height: meta.height,
          previewUrl: meta.objectUrl,
        });
      } catch {
        skipped.push(file.name);
      }
    }

    if (skipped.length > 0) {
      setErrorMsg(`Arquivo(s) não suportado(s): ${skipped.join(', ')}`);
    }

    if (newItems.length > 0) {
      setItems((prev) => {
        const merged = [...prev, ...newItems];
        if (!targetWidth && !targetHeight && merged[0]) {
          setTargetWidth(String(merged[0].width));
          setTargetHeight(String(merged[0].height));
        }
        return merged;
      });
      setResults([]);
    }
  };

  const handleWidthChange = (raw: string) => {
    setTargetWidth(raw);
    if (!keepAspectRatio || !primaryItem) return;
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num > 0) {
      const dims = computeTargetDimensions(primaryItem.width, primaryItem.height, {
        targetWidth: num,
        keepAspectRatio: true,
      });
      setTargetHeight(String(dims.height));
    }
  };

  const handleHeightChange = (raw: string) => {
    setTargetHeight(raw);
    if (!keepAspectRatio || !primaryItem) return;
    const num = parseInt(raw, 10);
    if (!isNaN(num) && num > 0) {
      const dims = computeTargetDimensions(primaryItem.width, primaryItem.height, {
        targetHeight: num,
        keepAspectRatio: true,
      });
      setTargetWidth(String(dims.width));
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleClearAll = () => {
    items.forEach((i) => URL.revokeObjectURL(i.previewUrl));
    results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
    if (zipDownloadUrl) URL.revokeObjectURL(zipDownloadUrl);
    setItems([]);
    setResults([]);
    setZipDownloadUrl(null);
    setTargetWidth('');
    setTargetHeight('');
    setErrorMsg(null);
  };

  const handleProcess = async () => {
    if (items.length === 0) {
      setErrorMsg('Importe pelo menos uma imagem compatível para continuar.');
      return;
    }

    const shouldResize = mode === 'resize' || optionalResizeOnConvert;
    const parsedW = parseInt(targetWidth, 10);
    const parsedH = parseInt(targetHeight, 10);

    if (shouldResize && resizeMethod === 'pixels') {
      if ((isNaN(parsedW) || parsedW <= 0) && (isNaN(parsedH) || parsedH <= 0)) {
        setErrorMsg('Informe uma largura ou altura válida em pixels maior que zero.');
        return;
      }
    }

    setProcessing(true);
    setErrorMsg(null);
    results.forEach((r) => URL.revokeObjectURL(r.previewUrl));
    if (zipDownloadUrl) {
      URL.revokeObjectURL(zipDownloadUrl);
      setZipDownloadUrl(null);
    }

    try {
      const processedList: ProcessedImageResult[] = [];
      const effFormat: ImageOutputFormat = mode === 'resize' ? outputFormat : mode;
      const suffix = mode === 'resize' ? '_redim' : '';

      for (const item of items) {
        const res = await processImageWithCanvas(
          item.file,
          {
            targetWidth: shouldResize && resizeMethod === 'pixels' && parsedW > 0 ? parsedW : undefined,
            targetHeight: shouldResize && resizeMethod === 'pixels' && parsedH > 0 ? parsedH : undefined,
            scalePercent: shouldResize && resizeMethod === 'percent' ? scalePercent : undefined,
            keepAspectRatio: keepAspectRatio,
            outputFormat: effFormat,
            quality: quality / 100,
            backgroundColor: jpgBackground,
          },
          suffix
        );
        processedList.push(res);
        registerSessionArtifact({
          fileName: res.outputName,
          mimeType: res.blob.type || 'image/png',
          sizeBytes: res.newSizeBytes,
          toolId,
          blob: res.blob,
        });
      }

      setResults(processedList);
      setCompareIdx(0);

      if (processedList.length > 1) {
        const zipBytes = await createZipFromEntries(
          processedList.map((r) => ({ name: r.outputName, data: r.blob }))
        );
        const zipBlob = new Blob([zipBytes as unknown as BlobPart], { type: 'application/zip' });
        setZipDownloadUrl(URL.createObjectURL(zipBlob));
      }

      recordToolActivity(
        toolId,
        processedList.length,
        'sucesso',
        processedList.length === 1
          ? `${processedList[0].outputName} (${processedList[0].width}×${processedList[0].height})`
          : `${processedList.length} imagens processadas`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao processar imagem no Canvas.');
      recordToolActivity(toolId, items.length, 'erro', err?.message);
    } finally {
      setProcessing(false);
    }
  };

  const effOutputFormat = mode === 'resize' ? outputFormat : mode;
  const showsQualitySlider = effOutputFormat === 'jpg' || effOutputFormat === 'webp' || effOutputFormat === 'original';
  const showsJpgBackground = effOutputFormat === 'jpg';
  const showResizeControls = mode === 'resize' || optionalResizeOnConvert;

  return (
    <div className="space-y-6">
      {/* Intro */}
      <div className="flex items-start gap-3.5">
        <div className="w-11 h-11 rounded-2xl bg-violet-500/10 border border-violet-500/25 flex items-center justify-center text-violet-600 dark:text-violet-400 shrink-0">
          {mode === 'resize' ? <Maximize2 className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {copy.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-0.5 max-w-2xl">
            {copy.subtitle}
          </p>
        </div>
      </div>

      {/* Main Panel */}
      <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 sm:p-6 space-y-6">
        {/* Animated Upload Dropzone */}
        <AnimatedFileUpload
          multiple
          accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,.png,.jpg,.jpeg,.webp,.bmp,.gif,.svg"
          onFilesSelected={(files) => handleFilesSelected(files)}
          title="Toque ou arraste uma ou mais imagens aqui"
          subtitle="Compatível com PNG, JPG, WebP, GIF, BMP e SVG · Processamento 100% local via Canvas"
          hint="Exportação em lote (.ZIP) + comparador antes e depois"
        />

        {/* Loaded Images List */}
        {items.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                {items.length} imagem(ns) carregada(s)
              </span>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Limpar lista</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#15243f]/70 border border-slate-200 dark:border-slate-800 flex items-center gap-3"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-11 h-11 rounded-lg object-cover bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                      {item.file.name}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {item.width}×{item.height} px · {formatFileBytes(item.file.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(item.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                    aria-label="Remover imagem"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Controls Section */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-5">
          {mode !== 'resize' && (
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={optionalResizeOnConvert}
                onChange={(e) => setOptionalResizeOnConvert(e.target.checked)}
              />
              <span>Redimensionar dimensões também durante a conversão</span>
            </label>
          )}

          {showResizeControls && (
            <div className="space-y-4 p-4 rounded-xl bg-slate-50 dark:bg-[#111e36]/80 border border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-xl p-1 bg-white dark:bg-[#0e192d] border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setResizeMethod('pixels')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      resizeMethod === 'pixels'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Por pixels (Largura × Altura)
                  </button>
                  <button
                    type="button"
                    onClick={() => setResizeMethod('percent')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      resizeMethod === 'percent'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Por porcentagem (%)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setKeepAspectRatio((k) => !k)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    keepAspectRatio
                      ? 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0e192d] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {keepAspectRatio ? <Link2 className="w-3.5 h-3.5" /> : <Link2Off className="w-3.5 h-3.5" />}
                  <span>
                    {keepAspectRatio ? 'Proporção travada (original)' : 'Proporção livre'}
                  </span>
                </button>
              </div>

              {resizeMethod === 'pixels' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md">
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                        Largura (px)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12000}
                        value={targetWidth}
                        onChange={(e) => handleWidthChange(e.target.value)}
                        placeholder={primaryItem ? String(primaryItem.width) : 'Ex: 1920'}
                        className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0e192d] border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-200">
                        Altura (px)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={12000}
                        value={targetHeight}
                        onChange={(e) => handleHeightChange(e.target.value)}
                        placeholder={primaryItem ? String(primaryItem.height) : 'Ex: 1080'}
                        className="w-full h-10 px-3 rounded-xl bg-white dark:bg-[#0e192d] border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                      Atalhos:
                    </span>
                    {[
                      { label: 'Full HD 1920×1080', w: 1920, h: 1080 },
                      { label: 'Quadrado 1080×1080', w: 1080, h: 1080 },
                      { label: 'Web 1280px largura', w: 1280, h: undefined },
                      { label: 'Miniatura 640px', w: 640, h: undefined },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          if (preset.w && preset.h && !keepAspectRatio) {
                            setTargetWidth(String(preset.w));
                            setTargetHeight(String(preset.h));
                          } else {
                            handleWidthChange(String(preset.w));
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#0e192d] border border-slate-200 dark:border-slate-800 hover:border-blue-500/50 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between max-w-md text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Escala percentual (proporcional)
                    </span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                      {scalePercent}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {[25, 50, 75, 100, 150, 200].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setScalePercent(pct)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-mono tabular-nums cursor-pointer ${
                          scalePercent === pct
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white dark:bg-[#0e192d] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Output Format & Quality / Background */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {mode === 'resize' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Formato de saída
                </label>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as ImageOutputFormat)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#111e36] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white"
                >
                  <option value="original">Manter formato original</option>
                  <option value="png">PNG (sem perdas / transparência)</option>
                  <option value="jpg">JPG (compacto)</option>
                  <option value="webp">WebP (moderno / leve)</option>
                </select>
              </div>
            )}

            {showsQualitySlider && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-semibold text-slate-800 dark:text-slate-100">
                    Qualidade de compressão
                  </label>
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                    {quality}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={5}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full mt-2"
                />
              </div>
            )}

            {showsJpgBackground && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Cor de fundo (para áreas transparentes)
                </label>
                <div className="flex items-center gap-2">
                  {[
                    { hex: '#ffffff', label: 'Branco' },
                    { hex: '#000000', label: 'Preto' },
                    { hex: '#0f172a', label: 'Azul escuro' },
                  ].map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      onClick={() => setJpgBackground(sw.hex)}
                      title={sw.label}
                      className={`w-8 h-8 rounded-lg border cursor-pointer ${
                        jpgBackground.toLowerCase() === sw.hex
                          ? 'ring-2 ring-blue-500 border-blue-500'
                          : 'border-slate-300 dark:border-slate-700'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={jpgBackground}
                    onChange={(e) => setJpgBackground(e.target.value)}
                    aria-label="Cor de fundo personalizada"
                    className="h-8 w-10 rounded border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer"
                  />
                </div>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <button
              type="button"
              disabled={processing || items.length === 0}
              onClick={handleProcess}
              className="w-full sm:w-auto justify-center min-h-[46px] px-6 py-2.5 rounded-xl bg-gradient-to-r from-[var(--ac,#9270E8)] to-blue-600 hover:brightness-110 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer shadow-md"
            >
              {processing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processando via Canvas...</span>
                </>
              ) : (
                <>
                  <ImageIcon className="w-4 h-4" />
                  <span>{copy.ctaLabel}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Results Panel with Interactive Before/After Comparator & Pinch Zoom */}
      {results.length > 0 && (
        <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-emerald-500/35 p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-sm font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>{results.length} imagem(ns) pronta(s) para download</span>
            </div>

            {zipDownloadUrl && (
              <a
                href={zipDownloadUrl}
                download={`stalo_hub_imagens_${mode}.zip`}
                className="w-full sm:w-auto justify-center min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Package className="w-4 h-4" />
                <span>Baixar todas (.ZIP)</span>
              </a>
            )}
          </div>

          {/* Interactive Before & After / Fullscreen Zoom Inspection */}
          {(() => {
            const safeIdx = Math.min(compareIdx, results.length - 1);
            const activeRes = results[safeIdx];
            const matchingOrig = items[safeIdx];
            if (!activeRes || !matchingOrig) return null;

            return (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-xl p-1 bg-slate-100 dark:bg-[#111e36] border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setViewMode('compare')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        viewMode === 'compare'
                          ? 'bg-[var(--ac,#9270E8)] text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Antes e Depois
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('zoom')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        viewMode === 'zoom'
                          ? 'bg-[var(--ac,#9270E8)] text-white shadow-sm'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Zoom / Tela Cheia
                    </button>
                  </div>

                  {results.length > 1 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
                      {results.map((r, i) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setCompareIdx(i)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 border transition-colors ${
                            i === safeIdx
                              ? 'border-[var(--ac,#9270E8)] bg-[var(--ac-soft)] text-[var(--ac,#9270E8)]'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          #{i + 1}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {viewMode === 'compare' ? (
                  <BeforeAfterCompare
                    beforeSrc={matchingOrig.previewUrl}
                    afterSrc={activeRes.previewUrl}
                    beforeLabel="Original"
                    afterLabel="Processada"
                    beforeMeta={`${matchingOrig.width}×${matchingOrig.height} · ${formatFileBytes(activeRes.origSizeBytes)}`}
                    afterMeta={`${activeRes.width}×${activeRes.height} · ${formatFileBytes(activeRes.newSizeBytes)}`}
                  />
                ) : (
                  <ZoomablePreview
                    title={activeRes.outputName}
                    subtitle={`${activeRes.width}×${activeRes.height} px · ${formatFileBytes(activeRes.newSizeBytes)}`}
                  >
                    <img
                      src={activeRes.previewUrl}
                      alt={activeRes.outputName}
                      className="max-h-[420px] max-w-full object-contain rounded-lg shadow-md bg-white"
                    />
                  </ZoomablePreview>
                )}
              </div>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {results.map((res, idx) => {
              const diffPct =
                res.origSizeBytes > 0
                  ? Math.round(((res.newSizeBytes - res.origSizeBytes) / res.origSizeBytes) * 100)
                  : 0;

              return (
                <div
                  key={res.id}
                  onClick={() => setCompareIdx(idx)}
                  className={`p-3.5 rounded-xl bg-slate-50 dark:bg-[#111e36] border flex items-center gap-3.5 cursor-pointer transition-colors ${
                    idx === compareIdx
                      ? 'border-[var(--ac,#9270E8)]'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <img
                    src={res.previewUrl}
                    alt={res.outputName}
                    className="w-16 h-16 rounded-lg object-contain bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {res.outputName}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {res.origWidth}×{res.origHeight} → {res.width}×{res.height} px
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {formatFileBytes(res.origSizeBytes)} → {formatFileBytes(res.newSizeBytes)}{' '}
                      <span
                        className={
                          diffPct <= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        ({diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`})
                      </span>
                    </p>
                  </div>

                  <a
                    href={res.previewUrl}
                    download={res.outputName}
                    onClick={(e) => e.stopPropagation()}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar</span>
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
