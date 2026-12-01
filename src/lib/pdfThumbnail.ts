import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

// Initialize worker in browser environment
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

// In-memory cache for rendered thumbnails to avoid redundant re-renders
const thumbnailCache = new Map<string, { dataUrl: string; width: number; height: number }>();

export interface PdfPagePreview {
  pageNumber: number;
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Render a single PDF page (1-indexed) from an ArrayBuffer to a data URL (JPEG).
 * Uses a cloned buffer slice to prevent ArrayBuffer detachment in Web Workers.
 */
export async function renderPdfPageThumbnail(
  buffer: ArrayBuffer,
  pageNum: number,
  maxWidth = 500
): Promise<string | null> {
  const cacheKey = `${buffer.byteLength}_p${pageNum}_w${maxWidth}`;
  if (thumbnailCache.has(cacheKey)) {
    return thumbnailCache.get(cacheKey)!.dataUrl;
  }

  try {
    // Clone buffer slice so Worker never detaches original ArrayBuffer
    const safeData = new Uint8Array(buffer.slice(0));

    const loadingTask = pdfjsLib.getDocument({
      data: safeData,
      cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
      cMapPacked: true,
    });

    const pdf = await loadingTask.promise;
    if (pageNum < 1 || pageNum > pdf.numPages) {
      return null;
    }

    const page = await pdf.getPage(pageNum);
    const unscaledViewport = page.getViewport({ scale: 1.0 });

    const scale = Math.min(maxWidth / unscaledViewport.width, 2.5);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;

    // Fill white background before rendering
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    thumbnailCache.set(cacheKey, {
      dataUrl,
      width: Math.floor(unscaledViewport.width),
      height: Math.floor(unscaledViewport.height),
    });
    return dataUrl;
  } catch (err) {
    console.warn(`[STALO] Erro ao renderizar miniatura da página ${pageNum}:`, err);
    return null;
  }
}

/**
 * Render ALL pages of a PDF in a single pass (loads PDF once, super fast).
 * Reports progress for each page rendered.
 */
export async function renderAllPdfPagesThumbnails(
  buffer: ArrayBuffer,
  maxWidth = 400,
  onProgress?: (current: number, total: number) => void
): Promise<PdfPagePreview[]> {
  const previews: PdfPagePreview[] = [];

  try {
    // Clone buffer slice to protect original data
    const safeData = new Uint8Array(buffer.slice(0));

    const loadingTask = pdfjsLib.getDocument({
      data: safeData,
      cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
      cMapPacked: true,
    });

    const pdf = await loadingTask.promise;
    const totalPages = pdf.numPages;

    for (let p = 1; p <= totalPages; p++) {
      onProgress?.(p, totalPages);

      const cacheKey = `${buffer.byteLength}_p${p}_w${maxWidth}`;
      if (thumbnailCache.has(cacheKey)) {
        const cached = thumbnailCache.get(cacheKey)!;
        previews.push({
          pageNumber: p,
          dataUrl: cached.dataUrl,
          width: cached.width,
          height: cached.height,
        });
        continue;
      }

      try {
        const page = await pdf.getPage(p);
        const unscaledViewport = page.getViewport({ scale: 1.0 });

        const scale = Math.min(maxWidth / unscaledViewport.width, 2.5);
        const viewport = page.getViewport({ scale });

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);

        const ctx = canvas.getContext('2d', { alpha: false });
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          await page.render({
            canvasContext: ctx,
            viewport,
            canvas,
          }).promise;

          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          const width = Math.floor(unscaledViewport.width);
          const height = Math.floor(unscaledViewport.height);
          thumbnailCache.set(cacheKey, { dataUrl, width, height });

          previews.push({
            pageNumber: p,
            dataUrl,
            width,
            height,
          });
        }
      } catch (pageErr) {
        console.warn(`[STALO] Erro ao renderizar página ${p}:`, pageErr);
      }
    }
  } catch (err) {
    console.error('[STALO] Erro ao carregar PDF para renderizar miniaturas:', err);
  }

  return previews;
}
