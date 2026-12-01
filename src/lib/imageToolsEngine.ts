export type ImageOutputFormat = 'png' | 'jpg' | 'webp' | 'original';

export interface ImageDimensionOptions {
  targetWidth?: number;
  targetHeight?: number;
  scalePercent?: number;
  keepAspectRatio: boolean;
}

export interface ImageProcessOptions extends ImageDimensionOptions {
  outputFormat: ImageOutputFormat;
  quality: number; // 0.1 to 1.0 (for jpg/webp)
  backgroundColor?: string; // used for formats without alpha channel (jpg)
}

export interface ProcessedImageResult {
  id: string;
  originalName: string;
  outputName: string;
  origWidth: number;
  origHeight: number;
  width: number;
  height: number;
  origSizeBytes: number;
  newSizeBytes: number;
  mimeType: string;
  blob: Blob;
  previewUrl: string;
}

const MAX_CANVAS_EDGE = 12000;

export function computeTargetDimensions(
  origW: number,
  origH: number,
  opts: ImageDimensionOptions
): { width: number; height: number } {
  const safeOrigW = Math.max(1, Math.round(origW));
  const safeOrigH = Math.max(1, Math.round(origH));

  if (opts.scalePercent && opts.scalePercent > 0) {
    const ratio = opts.scalePercent / 100;
    return {
      width: Math.min(MAX_CANVAS_EDGE, Math.max(1, Math.round(safeOrigW * ratio))),
      height: Math.min(MAX_CANVAS_EDGE, Math.max(1, Math.round(safeOrigH * ratio))),
    };
  }

  const reqW = opts.targetWidth && opts.targetWidth > 0 ? Math.round(opts.targetWidth) : undefined;
  const reqH = opts.targetHeight && opts.targetHeight > 0 ? Math.round(opts.targetHeight) : undefined;

  if (!reqW && !reqH) {
    return { width: safeOrigW, height: safeOrigH };
  }

  if (opts.keepAspectRatio) {
    const aspect = safeOrigW / safeOrigH;
    if (reqW && !reqH) {
      return {
        width: Math.min(MAX_CANVAS_EDGE, reqW),
        height: Math.min(MAX_CANVAS_EDGE, Math.max(1, Math.round(reqW / aspect))),
      };
    }
    if (reqH && !reqW) {
      return {
        width: Math.min(MAX_CANVAS_EDGE, Math.max(1, Math.round(reqH * aspect))),
        height: Math.min(MAX_CANVAS_EDGE, reqH),
      };
    }
    if (reqW && reqH) {
      // Fit inside requested bounding box while preserving original aspect ratio
      const scale = Math.min(reqW / safeOrigW, reqH / safeOrigH);
      return {
        width: Math.min(MAX_CANVAS_EDGE, Math.max(1, Math.round(safeOrigW * scale))),
        height: Math.min(MAX_CANVAS_EDGE, Math.max(1, Math.round(safeOrigH * scale))),
      };
    }
  }

  return {
    width: Math.min(MAX_CANVAS_EDGE, Math.max(1, reqW || safeOrigW)),
    height: Math.min(MAX_CANVAS_EDGE, Math.max(1, reqH || safeOrigH)),
  };
}

export function resolveOutputFormatFromFile(
  fileType: string,
  fileName: string,
  requested: ImageOutputFormat
): 'png' | 'jpg' | 'webp' {
  if (requested !== 'original') return requested;
  const lower = (fileType + ' ' + fileName).toLowerCase();
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('jpeg') || lower.includes('jpg')) return 'jpg';
  return 'png';
}

export function getMimeTypeForFormat(fmt: 'png' | 'jpg' | 'webp'): string {
  if (fmt === 'jpg') return 'image/jpeg';
  if (fmt === 'webp') return 'image/webp';
  return 'image/png';
}

export function buildOutputFileName(origName: string, fmt: 'png' | 'jpg' | 'webp', suffix = ''): string {
  const base = origName.replace(/\.[^.]+$/, '');
  return `${base}${suffix}.${fmt}`;
}

export async function readImageDimensionsFromFile(
  file: File
): Promise<{ width: number; height: number; objectUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const dims = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        resolve({
          width: img.naturalWidth || img.width || 1,
          height: img.naturalHeight || img.height || 1,
        });
      };
      img.onerror = () => reject(new Error(`Não foi possível decodificar a imagem "${file.name}".`));
      img.src = objectUrl;
    });
    return { ...dims, objectUrl };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function processImageWithCanvas(
  file: File,
  options: ImageProcessOptions,
  suffix = ''
): Promise<ProcessedImageResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error(`Formato incompatível ou imagem corrompida: ${file.name}`));
      el.src = objectUrl;
    });

    const origWidth = Math.max(1, img.naturalWidth || img.width);
    const origHeight = Math.max(1, img.naturalHeight || img.height);
    const { width, height } = computeTargetDimensions(origWidth, origHeight, options);

    const fmt = resolveOutputFormatFromFile(file.type, file.name, options.outputFormat);
    const mimeType = getMimeTypeForFormat(fmt);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d', { alpha: fmt !== 'jpg' });
    if (!ctx) {
      throw new Error('Não foi possível inicializar o contexto Canvas 2D do navegador.');
    }

    if (fmt === 'jpg') {
      ctx.fillStyle = options.backgroundColor || '#ffffff';
      ctx.fillRect(0, 0, width, height);
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const clampedQuality = Math.min(1, Math.max(0.1, options.quality));
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (!b) reject(new Error('Falha ao codificar a imagem no formato selecionado.'));
          else resolve(b);
        },
        mimeType,
        fmt === 'png' ? undefined : clampedQuality
      );
    });

    const previewUrl = URL.createObjectURL(blob);
    return {
      id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      originalName: file.name,
      outputName: buildOutputFileName(file.name, fmt, suffix),
      origWidth,
      origHeight,
      width,
      height,
      origSizeBytes: file.size,
      newSizeBytes: blob.size,
      mimeType,
      blob,
      previewUrl,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
