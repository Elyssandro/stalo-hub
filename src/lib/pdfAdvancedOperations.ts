import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  PDFHexString,
  clip,
  degrees,
  endPath,
  popGraphicsState,
  pushGraphicsState,
  rectangle,
  rgb,
  StandardFonts,
} from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import JSZip from 'jszip';
import Tesseract from 'tesseract.js';
import { parsePageNumberList, MM_TO_PT, mmToPt, ptToMm } from './pdfSuiteOperations';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

if (typeof (Promise as unknown as { try?: unknown }).try !== 'function') {
  (Promise as unknown as { try: (fn: (...a: unknown[]) => unknown, ...args: unknown[]) => Promise<unknown> }).try =
    function (fn: (...a: unknown[]) => unknown, ...args: unknown[]) {
      return new Promise((resolve) => resolve(fn(...args)));
    };
}

if (typeof (Uint8Array.prototype as unknown as { toHex?: unknown }).toHex !== 'function') {
  Object.defineProperty(Uint8Array.prototype, 'toHex', {
    value: function toHex(this: Uint8Array) {
      let s = '';
      for (let i = 0; i < this.length; i++) {
        s += this[i].toString(16).padStart(2, '0');
      }
      return s;
    },
    configurable: true,
    writable: true,
  });
}

if (typeof (Map.prototype as unknown as { getOrInsertComputed?: unknown }).getOrInsertComputed !== 'function') {
  Object.defineProperty(Map.prototype, 'getOrInsertComputed', {
    value: function getOrInsertComputed<K, V>(this: Map<K, V>, key: K, callbackfn: (key: K) => V): V {
      if (this.has(key)) return this.get(key) as V;
      const val = callbackfn(key);
      this.set(key, val);
      return val;
    },
    configurable: true,
    writable: true,
  });
}

if (typeof (WeakMap.prototype as unknown as { getOrInsertComputed?: unknown }).getOrInsertComputed !== 'function') {
  Object.defineProperty(WeakMap.prototype, 'getOrInsertComputed', {
    value: function getOrInsertComputed<K extends object, V>(
      this: WeakMap<K, V>,
      key: K,
      callbackfn: (key: K) => V
    ): V {
      if (this.has(key)) return this.get(key) as V;
      const val = callbackfn(key);
      this.set(key, val);
      return val;
    },
    configurable: true,
    writable: true,
  });
}

const PDFJS_CMAP_URL = 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/';

export type PaperPresetId =
  | 'A4'
  | 'A3'
  | 'A5'
  | 'Carta'
  | 'Oficio'
  | 'Oficio2'
  | 'SRA3'
  | 'custom';

export const PAPER_PRESETS_MM: Record<Exclude<PaperPresetId, 'custom'>, { label: string; w: number; h: number }> = {
  A4: { label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
  A3: { label: 'A3 (297 × 420 mm)', w: 297, h: 420 },
  A5: { label: 'A5 (148 × 210 mm)', w: 148, h: 210 },
  Carta: { label: 'Carta / Letter (215,9 × 279,4 mm)', w: 215.9, h: 279.4 },
  Oficio: { label: 'Ofício / Legal (215,9 × 355,6 mm)', w: 215.9, h: 355.6 },
  Oficio2: { label: 'Ofício II Brasil (216 × 330 mm)', w: 216, h: 330 },
  SRA3: { label: 'SRA3 Gráfica (320 × 450 mm)', w: 320, h: 450 },
};

export interface ProgressCallback {
  (percent: number, message: string): void;
}

function checkAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error('Operação cancelada pelo usuário.');
  }
}

export function assertValidPdfBuffer(buffer: ArrayBuffer, label = 'PDF'): void {
  if (!buffer || buffer.byteLength < 8) {
    throw new Error(`O arquivo ${label} está vazio ou é pequeno demais para ser um PDF válido.`);
  }
  const headBytes = new Uint8Array(buffer.slice(0, Math.min(1024, buffer.byteLength)));
  const headText = new TextDecoder('latin1').decode(headBytes);
  if (!headText.includes('%PDF-')) {
    throw new Error(`O arquivo ${label} não possui assinatura válida %PDF-. Verifique se não está corrompido.`);
  }
}

async function loadPdfDocumentChecked(
  buffer: ArrayBuffer,
  label = 'PDF',
  updateMetadata = true
): Promise<PDFDocument> {
  assertValidPdfBuffer(buffer, label);
  try {
    return await PDFDocument.load(buffer, { ignoreEncryption: true, updateMetadata });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`Não foi possível abrir o ${label}: ${detail}`);
  }
}

async function loadPdfJsChecked(buffer: ArrayBuffer, label = 'PDF') {
  assertValidPdfBuffer(buffer, label);
  const safeData = new Uint8Array(buffer.slice(0));
  const loadingTask = pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: PDFJS_CMAP_URL,
    cMapPacked: true,
    standardFontDataUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/standard_fonts/',
    verbosity: 0,
  });
  return await loadingTask.promise;
}

export async function getPdfPageCountQuick(buffer: ArrayBuffer): Promise<number> {
  const doc = await loadPdfDocumentChecked(buffer);
  return doc.getPageCount();
}

function resolveTargetPages(
  totalPages: number,
  applyTo: 'all' | 'selected',
  selectedPagesInput: string
): number[] {
  if (applyTo === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const parsed = parsePageNumberList(selectedPagesInput, totalPages);
  if (parsed.length === 0) {
    throw new Error(`Nenhuma página válida selecionada. Este documento possui ${totalPages} página(s).`);
  }
  return parsed;
}

function resolvePaperMm(
  preset: PaperPresetId,
  customW: number,
  customH: number,
  orientation: 'portrait' | 'landscape' | 'auto',
  srcVisW?: number,
  srcVisH?: number
): { widthMm: number; heightMm: number } {
  const base =
    preset === 'custom'
      ? { w: Math.max(10, Number(customW) || 210), h: Math.max(10, Number(customH) || 297) }
      : PAPER_PRESETS_MM[preset];

  let w = base.w;
  let h = base.h;

  if (orientation === 'portrait' && w > h) {
    [w, h] = [h, w];
  } else if (orientation === 'landscape' && h > w) {
    [w, h] = [h, w];
  } else if (orientation === 'auto' && srcVisW && srcVisH) {
    const srcIsLandscape = srcVisW > srcVisH;
    if (srcIsLandscape && h > w) {
      [w, h] = [h, w];
    } else if (!srcIsLandscape && w > h) {
      [w, h] = [h, w];
    }
  }

  return { widthMm: w, heightMm: h };
}

function getPageVisualMetrics(page: ReturnType<PDFDocument['getPage']>) {
  const { width, height } = page.getSize();
  const rotRaw = ((page.getRotation().angle % 360) + 360) % 360;
  const swap = rotRaw === 90 || rotRaw === 270;
  return {
    rawWidth: width,
    rawHeight: height,
    rotation: rotRaw,
    visualWidth: swap ? height : width,
    visualHeight: swap ? width : height,
  };
}

/**
 * Draws an embedded PDFPage inside target rectangle (x, y, targetW, targetH)
 * compensating cleanly for source page /Rotate angles (0, 90, 180, 270).
 */
function drawEmbeddedPageInVisualBox(
  targetPage: ReturnType<PDFDocument['addPage']>,
  embedded: Awaited<ReturnType<PDFDocument['embedPage']>>,
  sourceRotation: number,
  x: number,
  y: number,
  targetW: number,
  targetH: number
) {
  const rot = ((sourceRotation % 360) + 360) % 360;
  if (rot === 0) {
    targetPage.drawPage(embedded, { x, y, width: targetW, height: targetH });
    return;
  }
  if (rot === 90) {
    // Visual width corresponds to raw height; visual height corresponds to raw width
    targetPage.drawPage(embedded, {
      x,
      y: y + targetH,
      width: targetH,
      height: targetW,
      rotate: degrees(-90),
    });
    return;
  }
  if (rot === 180) {
    targetPage.drawPage(embedded, {
      x: x + targetW,
      y: y + targetH,
      width: targetW,
      height: targetH,
      rotate: degrees(180),
    });
    return;
  }
  if (rot === 270) {
    targetPage.drawPage(embedded, {
      x: x + targetW,
      y,
      width: targetH,
      height: targetW,
      rotate: degrees(90),
    });
    return;
  }
  targetPage.drawPage(embedded, { x, y, width: targetW, height: targetH });
}

// =====================================================================
// 01. SOBREPOR PDF (pdf_sobrepor)
// =====================================================================
export type OverlayPositionPreset =
  | 'center'
  | 'top_left'
  | 'top_center'
  | 'top_right'
  | 'center_left'
  | 'center_right'
  | 'bottom_left'
  | 'bottom_center'
  | 'bottom_right'
  | 'custom';

export interface OverlayPdfOptions {
  position: OverlayPositionPreset;
  offsetXMm: number;
  offsetYMm: number;
  scale: number; // 0.05 .. 3.0
  opacity: number; // 0.05 .. 1.0
  overlayPageMode: 'single' | 'cycle' | 'match_or_last';
  overlayPageNumber: number; // 1-indexed when 'single'
  applyTo: 'all' | 'selected';
  selectedPages: string;
  layer: 'front' | 'back';
  marginMm?: number;
}

export async function overlayPdfPages(
  baseBuffer: ArrayBuffer,
  overlayBuffer: ArrayBuffer,
  options: OverlayPdfOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<{ bytes: Uint8Array; appliedPages: number[]; totalPages: number }> {
  onProgress?.(5, 'Carregando documentos PDF...');
  const baseDoc = await loadPdfDocumentChecked(baseBuffer, 'PDF principal');
  const overlayDoc = await loadPdfDocumentChecked(overlayBuffer, 'PDF de sobreposição');

  const totalBase = baseDoc.getPageCount();
  const totalOverlay = overlayDoc.getPageCount();
  if (totalBase === 0 || totalOverlay === 0) {
    throw new Error('Ambos os PDFs devem conter pelo menos 1 página.');
  }

  const targetPagesSet = new Set(
    resolveTargetPages(totalBase, options.applyTo, options.selectedPages)
  );
  const scale = Math.max(0.05, Math.min(4.0, options.scale || 1));
  const opacity = Math.max(0.05, Math.min(1.0, options.opacity ?? 1));
  const marginPt = mmToPt(options.marginMm ?? 10);
  const offsetXPt = mmToPt(options.offsetXMm || 0);
  const offsetYPt = mmToPt(options.offsetYMm || 0);

  const outDoc = await PDFDocument.create();
  const appliedPages: number[] = [];
  const overlayEmbedCache = new Map<number, Awaited<ReturnType<PDFDocument['embedPage']>>>();

  const getEmbeddedOverlay = async (ovIdx0: number) => {
    if (!overlayEmbedCache.has(ovIdx0)) {
      const ovPage = overlayDoc.getPage(ovIdx0);
      overlayEmbedCache.set(ovIdx0, await outDoc.embedPage(ovPage));
    }
    return overlayEmbedCache.get(ovIdx0)!;
  };

  for (let i = 0; i < totalBase; i++) {
    checkAborted(signal);
    const pageNum = i + 1;
    onProgress?.(10 + Math.round((pageNum / totalBase) * 80), `Processando página ${pageNum} de ${totalBase}...`);

    if (!targetPagesSet.has(pageNum)) {
      const [copied] = await outDoc.copyPages(baseDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    appliedPages.push(pageNum);
    const basePage = baseDoc.getPage(i);
    const baseMetrics = getPageVisualMetrics(basePage);

    let ovIdx0 = 0;
    if (options.overlayPageMode === 'single') {
      ovIdx0 = Math.max(0, Math.min(totalOverlay - 1, (options.overlayPageNumber || 1) - 1));
    } else if (options.overlayPageMode === 'cycle') {
      ovIdx0 = i % totalOverlay;
    } else {
      ovIdx0 = Math.min(i, totalOverlay - 1);
    }

    const ovSrcPage = overlayDoc.getPage(ovIdx0);
    const ovMetrics = getPageVisualMetrics(ovSrcPage);
    const embeddedOv = await getEmbeddedOverlay(ovIdx0);

    const drawW = ovMetrics.visualWidth * scale;
    const drawH = ovMetrics.visualHeight * scale;
    const pageW = baseMetrics.visualWidth;
    const pageH = baseMetrics.visualHeight;

    let posX = (pageW - drawW) / 2;
    let posY = (pageH - drawH) / 2;

    switch (options.position) {
      case 'top_left':
        posX = marginPt;
        posY = pageH - drawH - marginPt;
        break;
      case 'top_center':
        posX = (pageW - drawW) / 2;
        posY = pageH - drawH - marginPt;
        break;
      case 'top_right':
        posX = pageW - drawW - marginPt;
        posY = pageH - drawH - marginPt;
        break;
      case 'center_left':
        posX = marginPt;
        posY = (pageH - drawH) / 2;
        break;
      case 'center':
        posX = (pageW - drawW) / 2;
        posY = (pageH - drawH) / 2;
        break;
      case 'center_right':
        posX = pageW - drawW - marginPt;
        posY = (pageH - drawH) / 2;
        break;
      case 'bottom_left':
        posX = marginPt;
        posY = marginPt;
        break;
      case 'bottom_center':
        posX = (pageW - drawW) / 2;
        posY = marginPt;
        break;
      case 'bottom_right':
        posX = pageW - drawW - marginPt;
        posY = marginPt;
        break;
      case 'custom':
        posX = 0;
        posY = pageH - drawH; // Start from top-left for intuitive X right, Y down in mm
        break;
    }

    // Apply offset: X moves right (+), Y moves down (-) in visual coordinate space
    const finalX = posX + offsetXPt;
    const finalY = options.position === 'custom' ? posY - offsetYPt : posY + offsetYPt;

    const drawOverlayOn = (targetPage: ReturnType<PDFDocument['addPage']>) => {
      const rot = ovMetrics.rotation;
      if (rot === 0) {
        targetPage.drawPage(embeddedOv, {
          x: finalX,
          y: finalY,
          width: drawW,
          height: drawH,
          opacity,
        });
      } else if (rot === 90) {
        targetPage.drawPage(embeddedOv, {
          x: finalX,
          y: finalY + drawH,
          width: drawH,
          height: drawW,
          opacity,
          rotate: degrees(-90),
        });
      } else if (rot === 180) {
        targetPage.drawPage(embeddedOv, {
          x: finalX + drawW,
          y: finalY + drawH,
          width: drawW,
          height: drawH,
          opacity,
          rotate: degrees(180),
        });
      } else {
        targetPage.drawPage(embeddedOv, {
          x: finalX + drawW,
          y: finalY,
          width: drawH,
          height: drawW,
          opacity,
          rotate: degrees(90),
        });
      }
    };

    if (options.layer === 'back' || baseMetrics.rotation !== 0) {
      const outPage = outDoc.addPage([pageW, pageH]);
      const embeddedBase = await outDoc.embedPage(basePage);
      if (options.layer === 'back') {
        drawOverlayOn(outPage);
        drawEmbeddedPageInVisualBox(outPage, embeddedBase, baseMetrics.rotation, 0, 0, pageW, pageH);
      } else {
        drawEmbeddedPageInVisualBox(outPage, embeddedBase, baseMetrics.rotation, 0, 0, pageW, pageH);
        drawOverlayOn(outPage);
      }
    } else {
      const [copied] = await outDoc.copyPages(baseDoc, [i]);
      outDoc.addPage(copied);
      drawOverlayOn(copied);
    }
  }

  onProgress?.(95, 'Salvando PDF sobreposto...');
  const bytes = await outDoc.save();
  onProgress?.(100, 'Sobreposição concluída.');
  return { bytes, appliedPages, totalPages: totalBase };
}

// =====================================================================
// 02. ALTERAR TAMANHO DAS PÁGINAS PDF (pdf_redimensionar_paginas)
// =====================================================================
export type PageContentFitMode = 'proportional_fit' | 'stretch_fill' | 'keep_original';

export interface ResizePdfPagesOptions {
  preset: PaperPresetId;
  customWidthMm: number;
  customHeightMm: number;
  orientation: 'portrait' | 'landscape' | 'auto';
  contentFit: PageContentFitMode;
  centerContent: boolean;
  applyTo: 'all' | 'selected';
  selectedPages: string;
}

export async function resizePdfPages(
  buffer: ArrayBuffer,
  options: ResizePdfPagesOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<{
  bytes: Uint8Array;
  resizedPages: number[];
  totalPages: number;
  targetWidthMm: number;
  targetHeightMm: number;
}> {
  onProgress?.(5, 'Lendo dimensões físicas do documento...');
  const srcDoc = await loadPdfDocumentChecked(buffer);
  const totalPages = srcDoc.getPageCount();
  const targetPagesSet = new Set(
    resolveTargetPages(totalPages, options.applyTo, options.selectedPages)
  );

  const outDoc = await PDFDocument.create();
  const resizedPages: number[] = [];
  let lastWidthMm = 210;
  let lastHeightMm = 297;

  for (let i = 0; i < totalPages; i++) {
    checkAborted(signal);
    const pageNum = i + 1;
    onProgress?.(
      10 + Math.round((pageNum / totalPages) * 80),
      `Redimensionando página ${pageNum} de ${totalPages}...`
    );

    if (!targetPagesSet.has(pageNum)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    resizedPages.push(pageNum);
    const srcPage = srcDoc.getPage(i);
    const metrics = getPageVisualMetrics(srcPage);
    const { widthMm, heightMm } = resolvePaperMm(
      options.preset,
      options.customWidthMm,
      options.customHeightMm,
      options.orientation,
      metrics.visualWidth,
      metrics.visualHeight
    );

    lastWidthMm = widthMm;
    lastHeightMm = heightMm;
    const targetW = mmToPt(widthMm);
    const targetH = mmToPt(heightMm);

    const newPage = outDoc.addPage([targetW, targetH]);
    const embedded = await outDoc.embedPage(srcPage);

    let drawW = metrics.visualWidth;
    let drawH = metrics.visualHeight;

    if (options.contentFit === 'proportional_fit') {
      const factor = Math.min(targetW / metrics.visualWidth, targetH / metrics.visualHeight);
      drawW = metrics.visualWidth * factor;
      drawH = metrics.visualHeight * factor;
    } else if (options.contentFit === 'stretch_fill') {
      drawW = targetW;
      drawH = targetH;
    }

    const x = options.centerContent ? (targetW - drawW) / 2 : 0;
    const y = options.centerContent ? (targetH - drawH) / 2 : targetH - drawH;

    drawEmbeddedPageInVisualBox(newPage, embedded, metrics.rotation, x, y, drawW, drawH);
  }

  onProgress?.(95, 'Finalizando arquivo com novas dimensões...');
  const bytes = await outDoc.save();
  onProgress?.(100, 'Redimensionamento concluído.');

  return {
    bytes,
    resizedPages,
    totalPages,
    targetWidthMm: Number(lastWidthMm.toFixed(1)),
    targetHeightMm: Number(lastHeightMm.toFixed(1)),
  };
}

// =====================================================================
// 03. EXTRAIR IMAGENS DO PDF (pdf_extrair_imagens)
// =====================================================================
export interface ExtractedPdfImageItem {
  id: string;
  fileName: string;
  width: number;
  height: number;
  formatLabel: string;
  filterName: string;
  colorSpaceLabel: string;
  bitsPerComponent: number;
  mimeType: string;
  extension: string;
  pagesFound: number[];
  bytes: Uint8Array;
  sizeBytes: number;
  hasSoftMask: boolean;
}

export interface UnsupportedPdfImageNotice {
  id: string;
  width: number;
  height: number;
  filterName: string;
  colorSpaceLabel: string;
  pagesFound: number[];
  reason: string;
}

export interface ExtractPdfImagesResult {
  images: ExtractedPdfImageItem[];
  unsupported: UnsupportedPdfImageNotice[];
  totalObjectsScanned: number;
}

async function inflateBytes(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('DecompressionStream indisponível neste ambiente.');
  }
  const copy = new Uint8Array(raw);
  try {
    const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    const streamRaw = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(streamRaw).arrayBuffer());
  }
}

async function deflateBytesZlib(raw: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream !== 'undefined') {
    const copy = new Uint8Array(raw);
    const stream = new Blob([copy]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  // Fallback stored zlib block (uncompressed DEFLATE blocks inside zlib wrapper)
  const chunks: number[] = [0x78, 0x01];
  let offset = 0;
  while (offset < raw.length || offset === 0) {
    const len = Math.min(65535, raw.length - offset);
    const isFinal = offset + len >= raw.length ? 1 : 0;
    chunks.push(isFinal);
    chunks.push(len & 0xff, (len >> 8) & 0xff);
    const nlen = (~len) & 0xffff;
    chunks.push(nlen & 0xff, (nlen >> 8) & 0xff);
    for (let i = 0; i < len; i++) chunks.push(raw[offset + i]);
    offset += len;
    if (raw.length === 0) break;
  }
  // Adler-32
  let s1 = 1;
  let s2 = 0;
  for (let i = 0; i < raw.length; i++) {
    s1 = (s1 + raw[i]) % 65521;
    s2 = (s2 + s1) % 65521;
  }
  const adler = ((s2 << 16) | s1) >>> 0;
  chunks.push((adler >>> 24) & 0xff, (adler >>> 16) & 0xff, (adler >>> 8) & 0xff, adler & 0xff);
  return new Uint8Array(chunks);
}

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false);
  return out;
}

export async function encodeRgbaToPng(
  rgba: Uint8Array,
  width: number,
  height: number
): Promise<Uint8Array> {
  const stride = width * 4;
  const rawScanlines = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    rawScanlines[y * (stride + 1)] = 0; // PNG filter type 0 (None)
    rawScanlines.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }

  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const compressedIdat = await deflateBytesZlib(rawScanlines);
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdrChunk = makePngChunk('IHDR', ihdr);
  const idatChunk = makePngChunk('IDAT', compressedIdat);
  const iendChunk = makePngChunk('IEND', new Uint8Array(0));

  const out = new Uint8Array(sig.length + ihdrChunk.length + idatChunk.length + iendChunk.length);
  let pos = 0;
  for (const part of [sig, ihdrChunk, idatChunk, iendChunk]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

function unfilterPngPredictor(
  data: Uint8Array,
  width: number,
  height: number,
  colors: number,
  bpc: number
): Uint8Array {
  const bpp = Math.max(1, Math.ceil((colors * bpc) / 8));
  const rowBytes = Math.ceil((width * colors * bpc) / 8);
  const expected = (rowBytes + 1) * height;
  if (data.length < expected) {
    return data;
  }
  const out = new Uint8Array(rowBytes * height);
  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) return a;
    if (pb <= pc) return b;
    return c;
  };

  for (let y = 0; y < height; y++) {
    const srcStart = y * (rowBytes + 1);
    const filter = data[srcStart];
    const dstStart = y * rowBytes;
    const prevStart = (y - 1) * rowBytes;
    for (let x = 0; x < rowBytes; x++) {
      const raw = data[srcStart + 1 + x];
      const left = x >= bpp ? out[dstStart + x - bpp] : 0;
      const up = y > 0 ? out[prevStart + x] : 0;
      const upLeft = y > 0 && x >= bpp ? out[prevStart + x - bpp] : 0;
      let val = raw;
      if (filter === 1) val = (raw + left) & 0xff;
      else if (filter === 2) val = (raw + up) & 0xff;
      else if (filter === 3) val = (raw + Math.floor((left + up) / 2)) & 0xff;
      else if (filter === 4) val = (raw + paeth(left, up, upLeft)) & 0xff;
      out[dstStart + x] = val;
    }
  }
  return out;
}

function getFilterNames(doc: PDFDocument, dict: PDFDict): string[] {
  const rawFilter = dict.get(PDFName.of('Filter'));
  if (!rawFilter) return [];
  const resolved = doc.context.lookup(rawFilter);
  if (resolved instanceof PDFName) {
    return [resolved.decodeText()];
  }
  if (resolved instanceof PDFArray) {
    const out: string[] = [];
    for (let i = 0; i < resolved.size(); i++) {
      const item = doc.context.lookup(resolved.get(i));
      if (item instanceof PDFName) out.push(item.decodeText());
    }
    return out;
  }
  return [];
}

function resolveColorSpaceInfo(
  doc: PDFDocument,
  dict: PDFDict
): { label: string; channels: number; indexedPalette?: { baseChannels: number; lookup: Uint8Array } } {
  const rawCs = dict.get(PDFName.of('ColorSpace'));
  if (!rawCs) return { label: 'DeviceRGB', channels: 3 };
  const resolved = doc.context.lookup(rawCs);

  if (resolved instanceof PDFName) {
    const name = resolved.decodeText();
    if (name === 'DeviceGray' || name === 'CalGray') return { label: name, channels: 1 };
    if (name === 'DeviceRGB' || name === 'CalRGB') return { label: name, channels: 3 };
    if (name === 'DeviceCMYK') return { label: name, channels: 4 };
    return { label: name, channels: 3 };
  }

  if (resolved instanceof PDFArray && resolved.size() >= 1) {
    const head = doc.context.lookup(resolved.get(0));
    const headName = head instanceof PDFName ? head.decodeText() : 'Unknown';
    if (headName === 'ICCBased' && resolved.size() >= 2) {
      const profile = doc.context.lookup(resolved.get(1));
      if (profile instanceof PDFRawStream || profile instanceof PDFStream) {
        const nVal = profile.dict.get(PDFName.of('N'));
        const n = nVal instanceof PDFNumber ? nVal.asNumber() : 3;
        return { label: `ICCBased (${n}ch)`, channels: n };
      }
      return { label: 'ICCBased', channels: 3 };
    }
    if (headName === 'CalGray') return { label: 'CalGray', channels: 1 };
    if (headName === 'CalRGB' || headName === 'Lab') return { label: headName, channels: 3 };
    if (headName === 'Indexed' && resolved.size() >= 4) {
      const baseCsObj = doc.context.lookup(resolved.get(1));
      let baseChannels = 3;
      if (baseCsObj instanceof PDFName) {
        const bn = baseCsObj.decodeText();
        baseChannels = bn === 'DeviceGray' ? 1 : bn === 'DeviceCMYK' ? 4 : 3;
      } else if (baseCsObj instanceof PDFArray && baseCsObj.size() >= 2) {
        const prof = doc.context.lookup(baseCsObj.get(1));
        if (prof instanceof PDFStream) {
          const nVal = prof.dict.get(PDFName.of('N'));
          if (nVal instanceof PDFNumber) baseChannels = nVal.asNumber();
        }
      }
      const lookupObj = doc.context.lookup(resolved.get(3));
      let lookupBytes: Uint8Array | undefined;
      if (lookupObj instanceof PDFString) {
        lookupBytes = lookupObj.asBytes();
      } else if (lookupObj instanceof PDFHexString) {
        lookupBytes = lookupObj.asBytes();
      } else if (lookupObj instanceof PDFRawStream) {
        // Defer stream decompression handling separately if needed
        lookupBytes = lookupObj.getContents();
      }
      return {
        label: 'Indexed',
        channels: 1,
        indexedPalette: lookupBytes ? { baseChannels, lookup: lookupBytes } : undefined,
      };
    }
    return { label: headName, channels: 3 };
  }

  return { label: 'Desconhecido', channels: 3 };
}

function getDictNumber(doc: PDFDocument, dict: PDFDict, key: string): number | null {
  const val = dict.get(PDFName.of(key));
  const resolved = val ? doc.context.lookup(val) : undefined;
  return resolved instanceof PDFNumber ? resolved.asNumber() : null;
}

async function decodeAlphaSoftMask(
  doc: PDFDocument,
  smaskRef: unknown,
  expectedW: number,
  expectedH: number
): Promise<Uint8Array | null> {
  if (!smaskRef) return null;
  const smaskObj = doc.context.lookup(smaskRef as any);
  if (!(smaskObj instanceof PDFRawStream)) return null;
  const w = getDictNumber(doc, smaskObj.dict, 'Width') ?? expectedW;
  const h = getDictNumber(doc, smaskObj.dict, 'Height') ?? expectedH;
  if (w !== expectedW || h !== expectedH) return null;

  const filters = getFilterNames(doc, smaskObj.dict);
  let bytes: Uint8Array;
  if (filters.length === 0) {
    bytes = smaskObj.getContents();
  } else if (filters.length === 1 && filters[0] === 'FlateDecode') {
    bytes = await inflateBytes(smaskObj.getContents());
  } else {
    return null;
  }

  const dpObj = smaskObj.dict.get(PDFName.of('DecodeParms'));
  const dp = dpObj ? doc.context.lookup(dpObj) : undefined;
  if (dp instanceof PDFDict) {
    const predictor = getDictNumber(doc, dp, 'Predictor') ?? 1;
    if (predictor >= 10) {
      const cols = getDictNumber(doc, dp, 'Columns') ?? w;
      const colors = getDictNumber(doc, dp, 'Colors') ?? 1;
      const bpc = getDictNumber(doc, dp, 'BitsPerComponent') ?? 8;
      bytes = unfilterPngPredictor(bytes, cols, h, colors, bpc);
    }
  }

  return bytes.length >= expectedW * expectedH ? bytes : null;
}

export async function extractEmbeddedPdfImages(
  buffer: ArrayBuffer,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<ExtractPdfImagesResult> {
  onProgress?.(5, 'Analisando objetos XObject internos do PDF...');
  const doc = await loadPdfDocumentChecked(buffer);
  const totalPages = doc.getPageCount();

  // Map refKey -> { stream, pages: Set<number> }
  const foundMap = new Map<string, { stream: PDFRawStream; pages: Set<number> }>();
  const visitedForms = new Set<string>();

  const scanXObjectDict = (xobjDict: PDFDict, pageNum: number) => {
    for (const [, val] of xobjDict.entries()) {
      const refKey = val instanceof PDFRef ? val.toString() : undefined;
      const resolved = doc.context.lookup(val);
      if (!(resolved instanceof PDFRawStream)) continue;

      const subtypeObj = resolved.dict.get(PDFName.of('Subtype'));
      const subtype = subtypeObj instanceof PDFName ? subtypeObj.decodeText() : '';

      if (subtype === 'Image') {
        const key = refKey || `inline_p${pageNum}_${foundMap.size}`;
        const existing = foundMap.get(key);
        if (existing) {
          existing.pages.add(pageNum);
        } else {
          foundMap.set(key, { stream: resolved, pages: new Set([pageNum]) });
        }
      } else if (subtype === 'Form') {
        const formKey = refKey ? `${refKey}` : '';
        if (formKey && visitedForms.has(formKey)) continue;
        if (formKey) visitedForms.add(formKey);
        const subRes = resolved.dict.get(PDFName.of('Resources'));
        const resDict = subRes ? doc.context.lookup(subRes) : undefined;
        if (resDict instanceof PDFDict) {
          const subXObj = resDict.get(PDFName.of('XObject'));
          const subXObjDict = subXObj ? doc.context.lookup(subXObj) : undefined;
          if (subXObjDict instanceof PDFDict) {
            scanXObjectDict(subXObjDict, pageNum);
          }
        }
      }
    }
  };

  for (let i = 0; i < totalPages; i++) {
    checkAborted(signal);
    const pageNum = i + 1;
    const page = doc.getPage(i);
    const res = page.node.Resources();
    if (res) {
      const xobj = res.get(PDFName.of('XObject'));
      const xobjDict = xobj ? doc.context.lookup(xobj) : undefined;
      if (xobjDict instanceof PDFDict) {
        scanXObjectDict(xobjDict, pageNum);
      }
    }
  }

  const entries = Array.from(foundMap.entries());
  const images: ExtractedPdfImageItem[] = [];
  const unsupported: UnsupportedPdfImageNotice[] = [];

  for (let idx = 0; idx < entries.length; idx++) {
    checkAborted(signal);
    const [key, { stream, pages }] = entries[idx];
    onProgress?.(
      15 + Math.round(((idx + 1) / Math.max(1, entries.length)) * 80),
      `Decodificando imagem incorporada ${idx + 1} de ${entries.length}...`
    );

    const dict = stream.dict;
    const width = getDictNumber(doc, dict, 'Width') ?? 0;
    const height = getDictNumber(doc, dict, 'Height') ?? 0;
    const bpc = getDictNumber(doc, dict, 'BitsPerComponent') ?? 8;
    const isImageMask = dict.get(PDFName.of('ImageMask'))?.toString() === 'true';
    const filters = getFilterNames(doc, dict);
    const filterLabel = filters.length > 0 ? filters.join(' + ') : 'Raw (Sem compressão)';
    const csInfo = resolveColorSpaceInfo(doc, dict);
    const pagesFound = Array.from(pages).sort((a, b) => a - b);

    if (width <= 0 || height <= 0) {
      unsupported.push({
        id: `unsup_${idx}`,
        width,
        height,
        filterName: filterLabel,
        colorSpaceLabel: csInfo.label,
        pagesFound,
        reason: 'Dimensões de pixel ausentes no dicionário da imagem.',
      });
      continue;
    }

    if (isImageMask) {
      unsupported.push({
        id: `unsup_${idx}`,
        width,
        height,
        filterName: filterLabel,
        colorSpaceLabel: 'ImageMask (1-bit stencil)',
        pagesFound,
        reason: 'Máscara vetorial stencil de 1 bit (usada para recorte/pintura de texto ou transparência, não uma foto independente).',
      });
      continue;
    }

    const rawContents = stream.getContents();

    // Case 1: Native JPEG (DCTDecode)
    if (filters.length === 1 && filters[0] === 'DCTDecode') {
      const hasSmask = Boolean(dict.get(PDFName.of('SMask')));
      images.push({
        id: `img_${idx}_${key.replace(/[^a-zA-Z0-9]/g, '')}`,
        fileName: `imagem_${String(images.length + 1).padStart(2, '0')}_p${pagesFound[0]}_${width}x${height}.jpg`,
        width,
        height,
        formatLabel: 'JPEG (Stream original DCTDecode)',
        filterName: filterLabel,
        colorSpaceLabel: csInfo.label,
        bitsPerComponent: bpc,
        mimeType: 'image/jpeg',
        extension: 'jpg',
        pagesFound,
        bytes: rawContents,
        sizeBytes: rawContents.byteLength,
        hasSoftMask: hasSmask,
      });
      continue;
    }

    // Case 2: Flate + DCTDecode wrapped
    if (filters.length === 2 && filters[0] === 'FlateDecode' && filters[1] === 'DCTDecode') {
      try {
        const jpegBytes = await inflateBytes(rawContents);
        images.push({
          id: `img_${idx}_${key.replace(/[^a-zA-Z0-9]/g, '')}`,
          fileName: `imagem_${String(images.length + 1).padStart(2, '0')}_p${pagesFound[0]}_${width}x${height}.jpg`,
          width,
          height,
          formatLabel: 'JPEG (Flate + DCTDecode original)',
          filterName: filterLabel,
          colorSpaceLabel: csInfo.label,
          bitsPerComponent: bpc,
          mimeType: 'image/jpeg',
          extension: 'jpg',
          pagesFound,
          bytes: jpegBytes,
          sizeBytes: jpegBytes.byteLength,
          hasSoftMask: Boolean(dict.get(PDFName.of('SMask'))),
        });
        continue;
      } catch (err) {
        unsupported.push({
          id: `unsup_${idx}`,
          width,
          height,
          filterName: filterLabel,
          colorSpaceLabel: csInfo.label,
          pagesFound,
          reason: `Falha ao descomprimir stream Flate+DCT: ${err instanceof Error ? err.message : String(err)}`,
        });
        continue;
      }
    }

    // Case 3: FlateDecode or Raw uncompressed raster -> decode to lossless PNG
    const isFlateOrRaw =
      filters.length === 0 || (filters.length === 1 && filters[0] === 'FlateDecode');

    if (!isFlateOrRaw) {
      unsupported.push({
        id: `unsup_${idx}`,
        width,
        height,
        filterName: filterLabel,
        colorSpaceLabel: csInfo.label,
        pagesFound,
        reason: `Filtro ${filterLabel} não decodificável diretamente no navegador sem perda (ex.: JPEG2000/CCITT/JBIG2).`,
      });
      continue;
    }

    if (bpc !== 8 && !(bpc === 1 && csInfo.channels === 1)) {
      unsupported.push({
        id: `unsup_${idx}`,
        width,
        height,
        filterName: filterLabel,
        colorSpaceLabel: csInfo.label,
        pagesFound,
        reason: `Profundidade de ${bpc} bits por canal ainda não suportada para reconstrução direta.`,
      });
      continue;
    }

    try {
      let decoded = filters[0] === 'FlateDecode' ? await inflateBytes(rawContents) : rawContents;

      const dpObj = dict.get(PDFName.of('DecodeParms'));
      const dpResolved = dpObj ? doc.context.lookup(dpObj) : undefined;
      const dpDict =
        dpResolved instanceof PDFDict
          ? dpResolved
          : dpResolved instanceof PDFArray && dpResolved.size() > 0
          ? (doc.context.lookup(dpResolved.get(0)) as PDFDict | undefined)
          : undefined;

      if (dpDict instanceof PDFDict) {
        const predictor = getDictNumber(doc, dpDict, 'Predictor') ?? 1;
        if (predictor >= 10) {
          const cols = getDictNumber(doc, dpDict, 'Columns') ?? width;
          const colors = getDictNumber(doc, dpDict, 'Colors') ?? csInfo.channels;
          const dpBpc = getDictNumber(doc, dpDict, 'BitsPerComponent') ?? bpc;
          decoded = unfilterPngPredictor(decoded, cols, height, colors, dpBpc);
        } else if (predictor === 2) {
          unsupported.push({
            id: `unsup_${idx}`,
            width,
            height,
            filterName: filterLabel,
            colorSpaceLabel: csInfo.label,
            pagesFound,
            reason: 'TIFF Predictor 2 ainda não suportado para reconstrução direta.',
          });
          continue;
        }
      }

      // If Indexed palette came as compressed PDFRawStream, inflate it cleanly
      let paletteLookup = csInfo.indexedPalette?.lookup;
      if (csInfo.label === 'Indexed') {
        const csArr = doc.context.lookup(dict.get(PDFName.of('ColorSpace'))!);
        if (csArr instanceof PDFArray && csArr.size() >= 4) {
          const lkp = doc.context.lookup(csArr.get(3));
          if (lkp instanceof PDFRawStream) {
            const lf = getFilterNames(doc, lkp.dict);
            paletteLookup = lf.includes('FlateDecode')
              ? await inflateBytes(lkp.getContents())
              : lkp.getContents();
          }
        }
      }

      const smaskAlpha = await decodeAlphaSoftMask(doc, dict.get(PDFName.of('SMask')), width, height);
      const pixelCount = width * height;
      const rgba = new Uint8Array(pixelCount * 4);

      if (bpc === 1 && csInfo.channels === 1) {
        const rowBytes = Math.ceil(width / 8);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const byteVal = decoded[y * rowBytes + (x >> 3)] ?? 0;
            const bit = (byteVal >> (7 - (x & 7))) & 1;
            const v = bit ? 255 : 0;
            const p = (y * width + x) * 4;
            rgba[p] = v;
            rgba[p + 1] = v;
            rgba[p + 2] = v;
            rgba[p + 3] = smaskAlpha ? smaskAlpha[y * width + x] : 255;
          }
        }
      } else if (csInfo.label === 'Indexed' && paletteLookup) {
        const baseCh = csInfo.indexedPalette?.baseChannels ?? 3;
        for (let i = 0; i < pixelCount; i++) {
          const idxVal = decoded[i] ?? 0;
          const basePos = idxVal * baseCh;
          let r = 0;
          let g = 0;
          let b = 0;
          if (baseCh === 1) {
            r = g = b = paletteLookup[basePos] ?? 0;
          } else {
            r = paletteLookup[basePos] ?? 0;
            g = paletteLookup[basePos + 1] ?? 0;
            b = paletteLookup[basePos + 2] ?? 0;
          }
          const p = i * 4;
          rgba[p] = r;
          rgba[p + 1] = g;
          rgba[p + 2] = b;
          rgba[p + 3] = smaskAlpha ? smaskAlpha[i] : 255;
        }
      } else if (csInfo.channels === 1) {
        for (let i = 0; i < pixelCount; i++) {
          const g = decoded[i] ?? 0;
          const p = i * 4;
          rgba[p] = g;
          rgba[p + 1] = g;
          rgba[p + 2] = g;
          rgba[p + 3] = smaskAlpha ? smaskAlpha[i] : 255;
        }
      } else if (csInfo.channels === 3) {
        for (let i = 0; i < pixelCount; i++) {
          const s = i * 3;
          const p = i * 4;
          rgba[p] = decoded[s] ?? 0;
          rgba[p + 1] = decoded[s + 1] ?? 0;
          rgba[p + 2] = decoded[s + 2] ?? 0;
          rgba[p + 3] = smaskAlpha ? smaskAlpha[i] : 255;
        }
      } else if (csInfo.channels === 4) {
        for (let i = 0; i < pixelCount; i++) {
          const s = i * 4;
          const c = (decoded[s] ?? 0) / 255;
          const m = (decoded[s + 1] ?? 0) / 255;
          const yk = (decoded[s + 2] ?? 0) / 255;
          const k = (decoded[s + 3] ?? 0) / 255;
          const p = i * 4;
          rgba[p] = Math.round(255 * (1 - c) * (1 - k));
          rgba[p + 1] = Math.round(255 * (1 - m) * (1 - k));
          rgba[p + 2] = Math.round(255 * (1 - yk) * (1 - k));
          rgba[p + 3] = smaskAlpha ? smaskAlpha[i] : 255;
        }
      } else {
        unsupported.push({
          id: `unsup_${idx}`,
          width,
          height,
          filterName: filterLabel,
          colorSpaceLabel: csInfo.label,
          pagesFound,
          reason: `Espaço de cor ${csInfo.label} (${csInfo.channels} canais) não suportado diretamente.`,
        });
        continue;
      }

      const pngBytes = await encodeRgbaToPng(rgba, width, height);
      images.push({
        id: `img_${idx}_${key.replace(/[^a-zA-Z0-9]/g, '')}`,
        fileName: `imagem_${String(images.length + 1).padStart(2, '0')}_p${pagesFound[0]}_${width}x${height}.png`,
        width,
        height,
        formatLabel: smaskAlpha ? 'PNG Lossless (Flate + Máscara Alfa)' : 'PNG Lossless (Stream raster original)',
        filterName: filterLabel,
        colorSpaceLabel: csInfo.label,
        bitsPerComponent: bpc,
        mimeType: 'image/png',
        extension: 'png',
        pagesFound,
        bytes: pngBytes,
        sizeBytes: pngBytes.byteLength,
        hasSoftMask: Boolean(smaskAlpha),
      });
    } catch (err) {
      unsupported.push({
        id: `unsup_${idx}`,
        width,
        height,
        filterName: filterLabel,
        colorSpaceLabel: csInfo.label,
        pagesFound,
        reason: `Não foi possível reconstruir stream: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  onProgress?.(100, 'Varredura de imagens concluída.');
  return {
    images,
    unsupported,
    totalObjectsScanned: entries.length,
  };
}

export async function createExtractedImagesZip(images: ExtractedPdfImageItem[]): Promise<Uint8Array> {
  const zip = new JSZip();
  const usedNames = new Set<string>();
  for (const img of images) {
    let name = img.fileName;
    let counter = 2;
    while (usedNames.has(name)) {
      const dot = img.fileName.lastIndexOf('.');
      name = dot >= 0
        ? `${img.fileName.slice(0, dot)}_${counter}${img.fileName.slice(dot)}`
        : `${img.fileName}_${counter}`;
      counter++;
    }
    usedNames.add(name);
    zip.file(name, img.bytes);
  }
  return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

// =====================================================================
// 04. EXTRAIR TEXTO DO PDF (pdf_extrair_texto)
// =====================================================================
export interface PageExtractedTextResult {
  pageNumber: number;
  nativeText: string;
  nativeMarkdownLines: string[];
  nativeCharCount: number;
  ocrText: string;
  isLikelyScanned: boolean;
}

export interface ExtractPdfTextResult {
  totalPages: number;
  pages: PageExtractedTextResult[];
  nativePlainText: string;
  nativeMarkdown: string;
  scannedPagesDetected: number[];
}

export interface ExtractPdfTextOptions {
  docTitle: string;
  applyTo: 'all' | 'selected';
  selectedPages: string;
  preserveParagraphs: boolean;
}

export async function extractPdfTextStructured(
  buffer: ArrayBuffer,
  options: ExtractPdfTextOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<ExtractPdfTextResult> {
  onProgress?.(5, 'Extraindo texto vetorial nativo do PDF...');
  const pdf = await loadPdfJsChecked(buffer);
  const totalPages = pdf.numPages;
  const targetPages = resolveTargetPages(totalPages, options.applyTo, options.selectedPages);

  const pages: PageExtractedTextResult[] = [];
  const plainSections: string[] = [];
  const mdSections: string[] = [`# ${options.docTitle || 'Documento PDF'}`, ''];
  const scannedPagesDetected: number[] = [];

  for (let idx = 0; idx < targetPages.length; idx++) {
    checkAborted(signal);
    const p = targetPages[idx];
    onProgress?.(
      10 + Math.round(((idx + 1) / targetPages.length) * 85),
      `Lendo texto nativo da página ${p}...`
    );

    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();

    // Group items by visual baseline Y
    const linesMap = new Map<number, { x: number; w: number; h: number; str: string }[]>();
    for (const item of tc.items as any[]) {
      const s = String(item?.str ?? '');
      if (!s.trim()) continue;
      const x = Number(item.transform?.[4] ?? 0);
      const y = Math.round(Number(item.transform?.[5] ?? 0) / 3) * 3;
      const h = Math.abs(Number(item.transform?.[3] ?? item.height ?? 10)) || 10;
      const w = Math.abs(Number(item.width ?? s.length * h * 0.45));
      const list = linesMap.get(y) || [];
      list.push({ x, w, h, str: s });
      linesMap.set(y, list);
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const allHeights = Array.from(linesMap.values())
      .flat()
      .map((i) => i.h)
      .filter((h) => h > 0)
      .sort((a, b) => a - b);
    const medianH = allHeights.length ? allHeights[Math.floor(allHeights.length / 2)] : 10;

    const lineRecords: { y: number; text: string; avgH: number }[] = [];
    for (const yKey of sortedYs) {
      const rowItems = (linesMap.get(yKey) || []).sort((a, b) => a.x - b.x);
      let combined = '';
      let prevEnd = -Infinity;
      for (const it of rowItems) {
        if (combined.length > 0 && it.x - prevEnd > Math.max(1.5, it.h * 0.18)) {
          if (!combined.endsWith(' ') && !it.str.startsWith(' ')) {
            combined += ' ';
          }
        }
        combined += it.str;
        prevEnd = it.x + it.w;
      }
      const cleanLine = combined.replace(/\s+/g, ' ').trim();
      if (!cleanLine) continue;
      const avgH = rowItems.reduce((s, r) => s + r.h, 0) / rowItems.length;
      lineRecords.push({ y: yKey, text: cleanLine, avgH });
    }

    // Reconstruct paragraphs using vertical gap threshold
    const paragraphs: string[] = [];
    const mdLines: string[] = [`<!-- Página ${p} (Texto Nativo) -->`];
    let currentPara = '';
    let prevY: number | null = null;

    for (const rec of lineRecords) {
      const gap = prevY !== null ? prevY - rec.y : 0;
      const isHeading = rec.avgH >= medianH * 1.25 && rec.text.length < 120;
      const isBullet = /^([•●▪\-*]\s+|\d+[.)]\s+)/.test(rec.text);

      if (rec.avgH >= medianH * 1.45 && rec.text.length < 120) {
        mdLines.push(`## ${rec.text}`, '');
      } else if (isHeading) {
        mdLines.push(`### ${rec.text}`, '');
      } else if (isBullet) {
        mdLines.push(`- ${rec.text.replace(/^([•●▪\-*]\s+|\d+[.)]\s+)/, '')}`);
      } else {
        mdLines.push(rec.text);
      }

      if (!options.preserveParagraphs) {
        currentPara += (currentPara ? '\n' : '') + rec.text;
      } else {
        const largeGap = prevY !== null && gap > Math.max(medianH * 1.65, 16);
        if (currentPara && (largeGap || isHeading || isBullet)) {
          paragraphs.push(currentPara.trim());
          currentPara = rec.text;
        } else {
          if (currentPara.endsWith('-') && !currentPara.endsWith(' -')) {
            currentPara = currentPara.slice(0, -1) + rec.text;
          } else {
            currentPara += (currentPara ? ' ' : '') + rec.text;
          }
        }
      }
      prevY = rec.y;
    }

    if (currentPara.trim()) {
      paragraphs.push(currentPara.trim());
    }

    const nativeText = paragraphs.join('\n\n').trim();
    const nativeCharCount = nativeText.replace(/\s+/g, '').length;
    const isLikelyScanned = nativeCharCount < 20;
    if (isLikelyScanned) scannedPagesDetected.push(p);

    pages.push({
      pageNumber: p,
      nativeText,
      nativeMarkdownLines: mdLines,
      nativeCharCount,
      ocrText: '',
      isLikelyScanned,
    });

    plainSections.push(
      `=== Página ${p} (Texto Nativo do PDF) ===\n${nativeText || '[Sem texto vetorial nativo detectado nesta página]'}`
    );
    mdSections.push(...mdLines, '');
  }

  onProgress?.(100, 'Extração nativa concluída.');
  return {
    totalPages,
    pages,
    nativePlainText: plainSections.join('\n\n'),
    nativeMarkdown: mdSections.join('\n').trim(),
    scannedPagesDetected,
  };
}

export async function runSelectiveOcrForPages(
  buffer: ArrayBuffer,
  pageNumbers: number[],
  lang: 'por+eng' | 'eng' = 'por+eng',
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<Map<number, string>> {
  if (pageNumbers.length === 0) return new Map();
  const pdf = await loadPdfJsChecked(buffer);
  const ocrMap = new Map<number, string>();

  for (let i = 0; i < pageNumbers.length; i++) {
    checkAborted(signal);
    const p = pageNumbers[i];
    if (p < 1 || p > pdf.numPages) continue;
    onProgress?.(
      Math.round(((i + 0.5) / pageNumbers.length) * 100),
      `Executando OCR óptico na página ${p} (${i + 1}/${pageNumbers.length})...`
    );

    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    let recognized = '';
    try {
      const res = await Tesseract.recognize(canvas, lang);
      recognized = (res?.data?.text || '').trim();
    } catch {
      const res = await Tesseract.recognize(canvas, 'eng');
      recognized = (res?.data?.text || '').trim();
    }
    ocrMap.set(p, recognized || '[Nenhum texto legível detectado por OCR]');
  }

  onProgress?.(100, 'Reconhecimento OCR concluído.');
  return ocrMap;
}

// =====================================================================
// 05. PDF EM PÔSTER / BANNER TILING (pdf_poster)
// =====================================================================
export interface PdfPosterOptions {
  pageNumber: number; // 1-indexed source page
  sheetPreset: PaperPresetId;
  sheetWidthMm: number;
  sheetHeightMm: number;
  sheetOrientation: 'portrait' | 'landscape';
  marginMm: number;
  overlapMm: number;
  mode: 'grid' | 'scale';
  cols: number;
  rows: number;
  scalePercent: number;
  addCropMarks: boolean;
  addTileLabels: boolean;
}

export interface PdfPosterPreviewPlan {
  sourceWidthMm: number;
  sourceHeightMm: number;
  sheetWidthMm: number;
  sheetHeightMm: number;
  cols: number;
  rows: number;
  totalSheets: number;
  effectiveScalePercent: number;
  artworkWidthMm: number;
  artworkHeightMm: number;
}

export function computePosterPlan(
  sourceWidthPt: number,
  sourceHeightPt: number,
  options: PdfPosterOptions
): PdfPosterPreviewPlan {
  const { widthMm: sheetWidthMm, heightMm: sheetHeightMm } = resolvePaperMm(
    options.sheetPreset,
    options.sheetWidthMm,
    options.sheetHeightMm,
    options.sheetOrientation
  );

  const marginMm = Math.max(0, Math.min(Math.min(sheetWidthMm, sheetHeightMm) * 0.25, options.marginMm ?? 10));
  const cellWMm = Math.max(20, sheetWidthMm - 2 * marginMm);
  const cellHMm = Math.max(20, sheetHeightMm - 2 * marginMm);
  const overlapMm = Math.max(0, Math.min(Math.min(cellWMm, cellHMm) * 0.4, options.overlapMm ?? 10));

  const stepWMm = Math.max(10, cellWMm - overlapMm);
  const stepHMm = Math.max(10, cellHMm - overlapMm);

  const srcWMm = ptToMm(sourceWidthPt);
  const srcHMm = ptToMm(sourceHeightPt);

  let cols = Math.max(1, Math.min(12, Math.round(options.cols || 2)));
  let rows = Math.max(1, Math.min(12, Math.round(options.rows || 2)));
  let scale = 1;

  if (options.mode === 'grid') {
    const totalAreaW = cellWMm + (cols - 1) * stepWMm;
    const totalAreaH = cellHMm + (rows - 1) * stepHMm;
    scale = Math.min(totalAreaW / srcWMm, totalAreaH / srcHMm);
  } else {
    scale = Math.max(0.25, Math.min(15, (options.scalePercent || 200) / 100));
    const artW = srcWMm * scale;
    const artH = srcHMm * scale;
    cols = artW <= cellWMm + 0.01 ? 1 : Math.ceil((artW - cellWMm) / stepWMm) + 1;
    rows = artH <= cellHMm + 0.01 ? 1 : Math.ceil((artH - cellHMm) / stepHMm) + 1;
    cols = Math.min(16, Math.max(1, cols));
    rows = Math.min(16, Math.max(1, rows));
  }

  return {
    sourceWidthMm: Number(srcWMm.toFixed(1)),
    sourceHeightMm: Number(srcHMm.toFixed(1)),
    sheetWidthMm: Number(sheetWidthMm.toFixed(1)),
    sheetHeightMm: Number(sheetHeightMm.toFixed(1)),
    cols,
    rows,
    totalSheets: cols * rows,
    effectiveScalePercent: Number((scale * 100).toFixed(1)),
    artworkWidthMm: Number((srcWMm * scale).toFixed(1)),
    artworkHeightMm: Number((srcHMm * scale).toFixed(1)),
  };
}

export async function tilePdfToPoster(
  buffer: ArrayBuffer,
  options: PdfPosterOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<{ bytes: Uint8Array; plan: PdfPosterPreviewPlan }> {
  onProgress?.(5, 'Preparando grade de montagem do pôster...');
  const srcDoc = await loadPdfDocumentChecked(buffer);
  const totalPages = srcDoc.getPageCount();
  const pageIdx = Math.max(0, Math.min(totalPages - 1, (options.pageNumber || 1) - 1));
  const srcPage = srcDoc.getPage(pageIdx);
  const metrics = getPageVisualMetrics(srcPage);

  const plan = computePosterPlan(metrics.visualWidth, metrics.visualHeight, options);

  const sheetW = mmToPt(plan.sheetWidthMm);
  const sheetH = mmToPt(plan.sheetHeightMm);
  const marginPt = mmToPt(
    Math.max(0, Math.min(Math.min(plan.sheetWidthMm, plan.sheetHeightMm) * 0.25, options.marginMm ?? 10))
  );
  const cellW = Math.max(20 * MM_TO_PT, sheetW - 2 * marginPt);
  const cellH = Math.max(20 * MM_TO_PT, sheetH - 2 * marginPt);
  const overlapPt = mmToPt(
    Math.max(
      0,
      Math.min(ptToMm(Math.min(cellW, cellH)) * 0.4, options.overlapMm ?? 10)
    )
  );
  const stepW = Math.max(10 * MM_TO_PT, cellW - overlapPt);
  const stepH = Math.max(10 * MM_TO_PT, cellH - overlapPt);

  const scale = plan.effectiveScalePercent / 100;
  const artW = metrics.visualWidth * scale;
  const artH = metrics.visualHeight * scale;
  const totalGridW = cellW + (plan.cols - 1) * stepW;
  const totalGridH = cellH + (plan.rows - 1) * stepH;

  // Center artwork nicely within the overall poster assembly area
  const artOffsetX = (totalGridW - artW) / 2;
  const artOffsetYTop = (totalGridH - artH) / 2;

  const outDoc = await PDFDocument.create();
  const embedded = await outDoc.embedPage(srcPage);
  const labelFont = options.addTileLabels
    ? await outDoc.embedFont(StandardFonts.Helvetica)
    : null;

  let sheetCounter = 0;
  for (let r = 0; r < plan.rows; r++) {
    for (let c = 0; c < plan.cols; c++) {
      checkAborted(signal);
      sheetCounter++;
      onProgress?.(
        10 + Math.round((sheetCounter / plan.totalSheets) * 82),
        `Gerando folha ${sheetCounter} de ${plan.totalSheets} (Linha ${r + 1}, Coluna ${c + 1})...`
      );

      const tilePage = outDoc.addPage([sheetW, sheetH]);

      // Tile window in poster coordinates (top-down from poster top-left)
      const tileLeftInGrid = c * stepW;
      const tileTopInGrid = r * stepH;

      // Relative position of full artwork bottom-left in tilePage coordinate space
      const drawX = marginPt + artOffsetX - tileLeftInGrid;
      const tileBottomFromPosterTop = tileTopInGrid + cellH;
      const artBottomFromPosterTop = artOffsetYTop + artH;
      const drawY = marginPt + (tileBottomFromPosterTop - artBottomFromPosterTop);

      // Clip artwork strictly inside the printable cell [marginPt, marginPt, cellW, cellH]
      tilePage.pushOperators(
        pushGraphicsState(),
        rectangle(marginPt, marginPt, cellW, cellH),
        clip(),
        endPath()
      );
      drawEmbeddedPageInVisualBox(tilePage, embedded, metrics.rotation, drawX, drawY, artW, artH);
      tilePage.pushOperators(popGraphicsState());

      if (options.addCropMarks) {
        const markLen = mmToPt(Math.min(5, Math.max(2.5, ptToMm(marginPt) * 0.65)));
        const markColor = rgb(0.15, 0.15, 0.15);
        const corners = [
          { cx: marginPt, cy: marginPt, dx: -1, dy: -1 },
          { cx: marginPt + cellW, cy: marginPt, dx: 1, dy: -1 },
          { cx: marginPt, cy: marginPt + cellH, dx: -1, dy: 1 },
          { cx: marginPt + cellW, cy: marginPt + cellH, dx: 1, dy: 1 },
        ];
        for (const cr of corners) {
          tilePage.drawLine({
            start: { x: cr.cx + cr.dx * 2, y: cr.cy },
            end: { x: cr.cx + cr.dx * (2 + markLen), y: cr.cy },
            thickness: 0.45,
            color: markColor,
          });
          tilePage.drawLine({
            start: { x: cr.cx, y: cr.cy + cr.dy * 2 },
            end: { x: cr.cx, y: cr.cy + cr.dy * (2 + markLen) },
            thickness: 0.45,
            color: markColor,
          });
        }
        // Dashed overlap guide when overlap > 0
        if (overlapPt > 1) {
          const guideColor = rgb(0.55, 0.55, 0.55);
          if (c > 0) {
            tilePage.drawLine({
              start: { x: marginPt + overlapPt, y: marginPt },
              end: { x: marginPt + overlapPt, y: marginPt + cellH },
              thickness: 0.35,
              color: guideColor,
              dashArray: [3, 3],
            });
          }
          if (r > 0) {
            tilePage.drawLine({
              start: { x: marginPt, y: marginPt + cellH - overlapPt },
              end: { x: marginPt + cellW, y: marginPt + cellH - overlapPt },
              thickness: 0.35,
              color: guideColor,
              dashArray: [3, 3],
            });
          }
        }
      }

      if (options.addTileLabels && labelFont) {
        const label = `L${r + 1} C${c + 1} (${sheetCounter}/${plan.totalSheets})`;
        tilePage.drawText(label, {
          x: marginPt,
          y: Math.max(3, marginPt - 9),
          size: 7,
          font: labelFont,
          color: rgb(0.3, 0.35, 0.42),
        });
      }
    }
  }

  onProgress?.(95, 'Salvando PDF pôster...');
  const bytes = await outDoc.save();
  onProgress?.(100, 'Pôster gerado com sucesso.');
  return { bytes, plan };
}

// =====================================================================
// 06. CORTAR PÁGINAS DUPLAS AO MEIO (pdf_dividir_paginas_duplas)
// =====================================================================
export interface PdfPageMetricSummary {
  pageNumber: number;
  widthMm: number;
  heightMm: number;
  isLandscape: boolean;
}

export async function inspectPdfPageOrientations(
  buffer: ArrayBuffer
): Promise<{
  totalPages: number;
  landscapeCount: number;
  portraitCount: number;
  pages: PdfPageMetricSummary[];
}> {
  const doc = await loadPdfDocumentChecked(buffer);
  const totalPages = doc.getPageCount();
  const pages: PdfPageMetricSummary[] = [];
  let landscapeCount = 0;
  let portraitCount = 0;

  for (let i = 0; i < totalPages; i++) {
    const m = getPageVisualMetrics(doc.getPage(i));
    const widthMm = Number(ptToMm(m.visualWidth).toFixed(1));
    const heightMm = Number(ptToMm(m.visualHeight).toFixed(1));
    const isLandscape = m.visualWidth > m.visualHeight * 1.02;
    if (isLandscape) landscapeCount++;
    else portraitCount++;
    pages.push({ pageNumber: i + 1, widthMm, heightMm, isLandscape });
  }

  return { totalPages, landscapeCount, portraitCount, pages };
}

export interface SplitDoublePagesOptions {
  splitDirection: 'auto' | 'vertical' | 'horizontal';
  onlyLandscape: boolean;
  splitPositionPercent: number; // 25..75, default 50
  safetyMarginMm: number; // extra inner overlap kept on each half (0..15)
  readingOrder: 'ltr' | 'rtl';
  applyTo: 'all' | 'selected';
  selectedPages: string;
}

export async function splitDoublePdfPages(
  buffer: ArrayBuffer,
  options: SplitDoublePagesOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<{ bytes: Uint8Array; inputPages: number; outputPages: number; splitCount: number }> {
  onProgress?.(5, 'Analisando orientação das páginas...');
  const srcDoc = await loadPdfDocumentChecked(buffer);
  const total = srcDoc.getPageCount();
  const targetPagesSet = new Set(
    resolveTargetPages(total, options.applyTo, options.selectedPages)
  );

  const ratio = Math.max(0.25, Math.min(0.75, (options.splitPositionPercent || 50) / 100));
  const safetyPt = mmToPt(Math.max(0, Math.min(20, options.safetyMarginMm || 0)));

  const outDoc = await PDFDocument.create();
  let splitCount = 0;

  for (let i = 0; i < total; i++) {
    checkAborted(signal);
    const pageNum = i + 1;
    onProgress?.(
      10 + Math.round((pageNum / total) * 82),
      `Processando página ${pageNum} de ${total}...`
    );

    const srcPage = srcDoc.getPage(i);
    const metrics = getPageVisualMetrics(srcPage);
    const isLandscape = metrics.visualWidth > metrics.visualHeight * 1.02;

    if (!targetPagesSet.has(pageNum) || (options.onlyLandscape && !isLandscape)) {
      const [copied] = await outDoc.copyPages(srcDoc, [i]);
      outDoc.addPage(copied);
      continue;
    }

    splitCount++;
    const direction =
      options.splitDirection === 'auto'
        ? isLandscape
          ? 'vertical'
          : 'horizontal'
        : options.splitDirection;

    const embedded = await outDoc.embedPage(srcPage);

    if (direction === 'vertical') {
      const cutX = metrics.visualWidth * ratio;
      const leftW = Math.min(metrics.visualWidth, cutX + safetyPt);
      const rightStart = Math.max(0, cutX - safetyPt);
      const rightW = metrics.visualWidth - rightStart;

      const halves =
        options.readingOrder === 'rtl'
          ? [
              { w: rightW, h: metrics.visualHeight, drawX: -rightStart, drawY: 0 },
              { w: leftW, h: metrics.visualHeight, drawX: 0, drawY: 0 },
            ]
          : [
              { w: leftW, h: metrics.visualHeight, drawX: 0, drawY: 0 },
              { w: rightW, h: metrics.visualHeight, drawX: -rightStart, drawY: 0 },
            ];

      for (const half of halves) {
        const newPage = outDoc.addPage([half.w, half.h]);
        newPage.pushOperators(
          pushGraphicsState(),
          rectangle(0, 0, half.w, half.h),
          clip(),
          endPath()
        );
        drawEmbeddedPageInVisualBox(
          newPage,
          embedded,
          metrics.rotation,
          half.drawX,
          half.drawY,
          metrics.visualWidth,
          metrics.visualHeight
        );
        newPage.pushOperators(popGraphicsState());
      }
    } else {
      // Horizontal split (top half then bottom half)
      const topH = Math.min(metrics.visualHeight, metrics.visualHeight * ratio + safetyPt);
      const bottomH = Math.min(metrics.visualHeight, metrics.visualHeight * (1 - ratio) + safetyPt);
      const topDrawY = -(metrics.visualHeight - topH);

      const halves = [
        { w: metrics.visualWidth, h: topH, drawX: 0, drawY: topDrawY },
        { w: metrics.visualWidth, h: bottomH, drawX: 0, drawY: 0 },
      ];

      for (const half of halves) {
        const newPage = outDoc.addPage([half.w, half.h]);
        newPage.pushOperators(
          pushGraphicsState(),
          rectangle(0, 0, half.w, half.h),
          clip(),
          endPath()
        );
        drawEmbeddedPageInVisualBox(
          newPage,
          embedded,
          metrics.rotation,
          half.drawX,
          half.drawY,
          metrics.visualWidth,
          metrics.visualHeight
        );
        newPage.pushOperators(popGraphicsState());
      }
    }
  }

  onProgress?.(95, 'Salvando PDF com páginas individuais...');
  const bytes = await outDoc.save();
  onProgress?.(100, 'Divisão de páginas duplas concluída.');
  return {
    bytes,
    inputPages: total,
    outputPages: outDoc.getPageCount(),
    splitCount,
  };
}

// =====================================================================
// 07. ACHATAR PDF (pdf_achatar)
// =====================================================================
export interface FlattenPdfOptions {
  mode: 'structural' | 'rasterize';
  flattenForms: boolean;
  flattenAnnotations: boolean;
  keepLinkAnnotations: boolean;
  rasterDpi: number;
  rasterFormat: 'jpeg' | 'png';
  applyTo: 'all' | 'selected';
  selectedPages: string;
}

export interface FlattenPdfResult {
  bytes: Uint8Array;
  mode: 'structural' | 'rasterize';
  totalPages: number;
  processedPages: number;
  flattenedFormsCount: number;
  bakedAnnotationsCount: number;
  skippedAnnotationsCount: number;
  note: string;
}

export async function flattenPdfDocument(
  buffer: ArrayBuffer,
  options: FlattenPdfOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<FlattenPdfResult> {
  if (options.mode === 'rasterize') {
    onProgress?.(5, 'Renderizando páginas para achatamento por rasterização...');
    const srcDoc = await loadPdfDocumentChecked(buffer);
    const pdfJs = await loadPdfJsChecked(buffer);
    const totalPages = srcDoc.getPageCount();
    const targetPages = resolveTargetPages(totalPages, options.applyTo, options.selectedPages);
    const targetSet = new Set(targetPages);
    const outDoc = await PDFDocument.create();
    const scale = Math.max(72, Math.min(300, options.rasterDpi || 150)) / 72;

    for (let p = 1; p <= totalPages; p++) {
      checkAborted(signal);
      onProgress?.(
        10 + Math.round((p / totalPages) * 84),
        `Rasterizando página ${p} de ${totalPages}...`
      );

      if (!targetSet.has(p)) {
        const [copied] = await outDoc.copyPages(srcDoc, [p - 1]);
        outDoc.addPage(copied);
        continue;
      }

      const jsPage = await pdfJs.getPage(p);
      const baseVp = jsPage.getViewport({ scale: 1.0 });
      const renderVp = jsPage.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(renderVp.width));
      canvas.height = Math.max(1, Math.floor(renderVp.height));
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) throw new Error('Falha ao inicializar contexto Canvas 2D.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await jsPage.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;

      const mime = options.rasterFormat === 'png' ? 'image/png' : 'image/jpeg';
      const dataUrl = canvas.toDataURL(mime, 0.92);
      const imgBytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
      const embeddedImg =
        options.rasterFormat === 'png'
          ? await outDoc.embedPng(imgBytes)
          : await outDoc.embedJpg(imgBytes);

      const newPage = outDoc.addPage([baseVp.width, baseVp.height]);
      newPage.drawImage(embeddedImg, {
        x: 0,
        y: 0,
        width: baseVp.width,
        height: baseVp.height,
      });
    }

    onProgress?.(96, 'Salvando PDF achatado...');
    const bytes = await outDoc.save();
    onProgress?.(100, 'Achatamento por rasterização concluído.');
    return {
      bytes,
      mode: 'rasterize',
      totalPages,
      processedPages: targetPages.length,
      flattenedFormsCount: 0,
      bakedAnnotationsCount: 0,
      skippedAnnotationsCount: 0,
      note: `Páginas selecionadas convertidas em imagem fixa (${options.rasterDpi} DPI). Textos e elementos destas páginas não são mais selecionáveis nem editáveis.`,
    };
  }

  // Structural flattening mode
  onProgress?.(10, 'Analisando formulários AcroForm e anotações...');
  const doc = await loadPdfDocumentChecked(buffer);
  const totalPages = doc.getPageCount();
  const targetPages = resolveTargetPages(totalPages, options.applyTo, options.selectedPages);
  const targetSet = new Set(targetPages);

  let flattenedFormsCount = 0;
  let bakedAnnotationsCount = 0;
  let skippedAnnotationsCount = 0;

  if (options.flattenForms) {
    try {
      const form = doc.getForm();
      const fields = form.getFields();
      flattenedFormsCount = fields.length;
      if (flattenedFormsCount > 0) {
        form.flatten({ updateFieldAppearances: true });
      }
    } catch {
      flattenedFormsCount = 0;
    }
  }

  if (options.flattenAnnotations) {
    for (let i = 0; i < totalPages; i++) {
      checkAborted(signal);
      const pNum = i + 1;
      if (!targetSet.has(pNum)) continue;
      onProgress?.(
        30 + Math.round((pNum / totalPages) * 60),
        `Achatando anotações na página ${pNum} de ${totalPages}...`
      );

      const page = doc.getPage(i);
      const annotsArr = page.node.Annots();
      if (!annotsArr) continue;

      const remainingRefs: any[] = [];
      const resDict = page.node.Resources() ?? doc.context.obj({});
      if (!page.node.Resources()) {
        page.node.set(PDFName.of('Resources'), resDict);
      }
      let xobjDict = resDict.get(PDFName.of('XObject'))
        ? (doc.context.lookup(resDict.get(PDFName.of('XObject'))!) as PDFDict)
        : undefined;

      const drawCommands: string[] = [];

      for (let aIdx = 0; aIdx < annotsArr.size(); aIdx++) {
        const annotRef = annotsArr.get(aIdx);
        const annot = doc.context.lookup(annotRef);
        if (!(annot instanceof PDFDict)) continue;

        const subtypeObj = annot.get(PDFName.of('Subtype'));
        const subtype = subtypeObj instanceof PDFName ? subtypeObj.decodeText() : '';

        if (subtype === 'Link' && options.keepLinkAnnotations) {
          remainingRefs.push(annotRef);
          continue;
        }

        // Try extracting Normal Appearance stream (/AP -> /N)
        const apRef = annot.get(PDFName.of('AP'));
        const apDict = apRef ? doc.context.lookup(apRef) : undefined;
        let apStream: PDFStream | undefined;

        if (apDict instanceof PDFDict) {
          const nEntry = doc.context.lookup(apDict.get(PDFName.of('N'))!);
          if (nEntry instanceof PDFStream) {
            apStream = nEntry;
          } else if (nEntry instanceof PDFDict) {
            const asVal = annot.get(PDFName.of('AS'));
            if (asVal instanceof PDFName) {
              const stateStream = doc.context.lookup(nEntry.get(asVal)!);
              if (stateStream instanceof PDFStream) apStream = stateStream;
            }
          }
        }

        const rectObj = annot.get(PDFName.of('Rect'));
        const rectArr = rectObj ? doc.context.lookup(rectObj) : undefined;

        if (apStream && rectArr instanceof PDFArray && rectArr.size() === 4) {
          const rx1 = (doc.context.lookup(rectArr.get(0)) as PDFNumber)?.asNumber?.() ?? 0;
          const ry1 = (doc.context.lookup(rectArr.get(1)) as PDFNumber)?.asNumber?.() ?? 0;
          const rx2 = (doc.context.lookup(rectArr.get(2)) as PDFNumber)?.asNumber?.() ?? 0;
          const ry2 = (doc.context.lookup(rectArr.get(3)) as PDFNumber)?.asNumber?.() ?? 0;

          const xMin = Math.min(rx1, rx2);
          const yMin = Math.min(ry1, ry2);
          const rw = Math.abs(rx2 - rx1);
          const rh = Math.abs(ry2 - ry1);

          let bx1 = 0;
          let by1 = 0;
          let bw = rw || 1;
          let bh = rh || 1;
          const bboxObj = apStream.dict.get(PDFName.of('BBox'));
          const bboxArr = bboxObj ? doc.context.lookup(bboxObj) : undefined;
          if (bboxArr instanceof PDFArray && bboxArr.size() === 4) {
            bx1 = (doc.context.lookup(bboxArr.get(0)) as PDFNumber)?.asNumber?.() ?? 0;
            by1 = (doc.context.lookup(bboxArr.get(1)) as PDFNumber)?.asNumber?.() ?? 0;
            const bx2 = (doc.context.lookup(bboxArr.get(2)) as PDFNumber)?.asNumber?.() ?? bw;
            const by2 = (doc.context.lookup(bboxArr.get(3)) as PDFNumber)?.asNumber?.() ?? bh;
            bw = Math.max(0.001, Math.abs(bx2 - bx1));
            bh = Math.max(0.001, Math.abs(by2 - by1));
          }

          if (!xobjDict) {
            xobjDict = doc.context.obj({});
            resDict.set(PDFName.of('XObject'), xobjDict);
          }
          const xName = `StaloFlat_${pNum}_${aIdx}`;
          const apStreamRef = doc.context.register(apStream);
          xobjDict.set(PDFName.of(xName), apStreamRef);

          const sx = rw / bw;
          const sy = rh / bh;
          const tx = xMin - bx1 * sx;
          const ty = yMin - by1 * sy;

          drawCommands.push(`q ${sx.toFixed(5)} 0 0 ${sy.toFixed(5)} ${tx.toFixed(4)} ${ty.toFixed(4)} cm /${xName} Do Q`);
          bakedAnnotationsCount++;
        } else {
          // Annotation has no static /AP appearance stream (e.g. raw popup/note) -> remove interactive entry
          skippedAnnotationsCount++;
        }
      }

      if (drawCommands.length > 0) {
        const contentBytes = new TextEncoder().encode(drawCommands.join('\n'));
        const streamRef = doc.context.register(doc.context.flateStream(contentBytes));
        page.node.addContentStream(streamRef);
      }

      if (remainingRefs.length === 0) {
        page.node.delete(PDFName.of('Annots'));
      } else {
        const newArr = doc.context.obj([]);
        remainingRefs.forEach((r) => newArr.push(r));
        page.node.set(PDFName.of('Annots'), newArr);
      }
    }
  }

  onProgress?.(95, 'Salvando PDF estruturalmente achatado...');
  const bytes = await doc.save({ updateFieldAppearances: false });
  onProgress?.(100, 'Achatamento estrutural concluído.');

  return {
    bytes,
    mode: 'structural',
    totalPages,
    processedPages: targetPages.length,
    flattenedFormsCount,
    bakedAnnotationsCount,
    skippedAnnotationsCount,
    note: `Campos e anotações interativas incorporados ao conteúdo estático preservando textos vetoriais pesquisáveis (${flattenedFormsCount} campo(s) de formulário, ${bakedAnnotationsCount} anotação(ões) incorporada(s)${skippedAnnotationsCount > 0 ? `, ${skippedAnnotationsCount} anotação(ões) sem fluxo visual removida(s)` : ''}).`,
  };
}

// =====================================================================
// 08. PDF EM TONS DE CINZA (pdf_tons_cinza)
// =====================================================================
export interface GrayscalePdfOptions {
  applyTo: 'all' | 'selected';
  selectedPages: string;
  dpi: number;
  contrast: number; // 0.8 .. 1.5
}

export async function convertPdfToGrayscale(
  buffer: ArrayBuffer,
  options: GrayscalePdfOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<{ bytes: Uint8Array; convertedPages: number[]; totalPages: number }> {
  onProgress?.(5, 'Carregando PDF para conversão em tons de cinza...');
  const srcDoc = await loadPdfDocumentChecked(buffer);
  const pdfJs = await loadPdfJsChecked(buffer);
  const totalPages = srcDoc.getPageCount();
  const targetPages = resolveTargetPages(totalPages, options.applyTo, options.selectedPages);
  const targetSet = new Set(targetPages);
  const scale = Math.max(100, Math.min(300, options.dpi || 200)) / 72;
  const contrast = Math.max(0.7, Math.min(1.6, options.contrast || 1));

  const outDoc = await PDFDocument.create();
  const convertedPages: number[] = [];

  for (let p = 1; p <= totalPages; p++) {
    checkAborted(signal);
    onProgress?.(
      10 + Math.round((p / totalPages) * 84),
      `Convertendo página ${p} de ${totalPages} para escala de cinza...`
    );

    if (!targetSet.has(p)) {
      const [copied] = await outDoc.copyPages(srcDoc, [p - 1]);
      outDoc.addPage(copied);
      continue;
    }

    convertedPages.push(p);
    const jsPage = await pdfJs.getPage(p);
    const baseVp = jsPage.getViewport({ scale: 1.0 });
    const renderVp = jsPage.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderVp.width));
    canvas.height = Math.max(1, Math.floor(renderVp.height));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Contexto Canvas 2D indisponível.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await jsPage.render({ canvasContext: ctx, viewport: renderVp, canvas }).promise;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      let lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (contrast !== 1) {
        lum = (lum - 128) * contrast + 128;
      }
      const g = Math.max(0, Math.min(255, Math.round(lum)));
      d[i] = g;
      d[i + 1] = g;
      d[i + 2] = g;
    }
    ctx.putImageData(imgData, 0, 0);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const imgBytes = Uint8Array.from(atob(dataUrl.split(',')[1]), (c) => c.charCodeAt(0));
    const embeddedImg = await outDoc.embedJpg(imgBytes);

    const outPage = outDoc.addPage([baseVp.width, baseVp.height]);
    outPage.drawImage(embeddedImg, {
      x: 0,
      y: 0,
      width: baseVp.width,
      height: baseVp.height,
    });
  }

  onProgress?.(95, 'Salvando PDF em escala de cinza...');
  const bytes = await outDoc.save();
  onProgress?.(100, 'Conversão para tons de cinza concluída.');
  return { bytes, convertedPages, totalPages };
}

// =====================================================================
// 09 & 10. INSPEÇÃO, EDIÇÃO E REMOÇÃO DE METADADOS (pdf_metadados / pdf_remover_metadados)
// =====================================================================
export interface PdfMetadataValues {
  title: string;
  author: string;
  subject: string;
  keywords: string;
  creator: string;
  producer: string;
}

export interface PdfMetadataInspection extends PdfMetadataValues {
  pageCount: number;
  creationDate: string;
  modificationDate: string;
  hasXmpMetadata: boolean;
  xmpByteLength: number;
  hasPieceInfo: boolean;
  customInfoKeys: string[];
  embeddedStreamsWithMetadataCount: number;
  embeddedFilesCount: number;
}

function readInfoDictString(doc: PDFDocument, key: string): string {
  const infoRef = doc.context.trailerInfo.Info;
  if (!infoRef) return '';
  const dict = doc.context.lookup(infoRef);
  if (!(dict instanceof PDFDict)) return '';
  const val = dict.get(PDFName.of(key));
  const resolved = val ? doc.context.lookup(val) : undefined;
  if (resolved instanceof PDFString || resolved instanceof PDFHexString) {
    return resolved.decodeText();
  }
  return '';
}

export async function inspectPdfMetadata(buffer: ArrayBuffer): Promise<PdfMetadataInspection> {
  const doc = await loadPdfDocumentChecked(buffer, 'PDF', false);

  const title = doc.getTitle() ?? readInfoDictString(doc, 'Title');
  const author = doc.getAuthor() ?? readInfoDictString(doc, 'Author');
  const subject = doc.getSubject() ?? readInfoDictString(doc, 'Subject');
  const keywords = doc.getKeywords() ?? readInfoDictString(doc, 'Keywords');
  const creator = doc.getCreator() ?? readInfoDictString(doc, 'Creator');
  const producer = doc.getProducer() ?? readInfoDictString(doc, 'Producer');

  const cDate = doc.getCreationDate();
  const mDate = doc.getModificationDate();

  const xmpEntry = doc.catalog.get(PDFName.of('Metadata'));
  const xmpResolved = xmpEntry ? doc.context.lookup(xmpEntry) : undefined;
  let xmpByteLength = 0;
  if (xmpResolved instanceof PDFRawStream) {
    xmpByteLength = xmpResolved.getContents().byteLength;
  }

  let hasPieceInfo = Boolean(doc.catalog.get(PDFName.of('PieceInfo')));
  for (let i = 0; i < doc.getPageCount(); i++) {
    if (doc.getPage(i).node.get(PDFName.of('PieceInfo'))) {
      hasPieceInfo = true;
      break;
    }
  }

  const standardKeys = new Set([
    'Title',
    'Author',
    'Subject',
    'Keywords',
    'Creator',
    'Producer',
    'CreationDate',
    'ModDate',
    'Trapped',
  ]);
  const customInfoKeys: string[] = [];
  const infoRef = doc.context.trailerInfo.Info;
  const infoDict = infoRef ? doc.context.lookup(infoRef) : undefined;
  if (infoDict instanceof PDFDict) {
    for (const [k] of infoDict.entries()) {
      const name = k.decodeText();
      if (!standardKeys.has(name)) customInfoKeys.push(name);
    }
  }

  // Count nested stream /Metadata or EmbeddedFiles
  let embeddedStreamsWithMetadataCount = 0;
  let embeddedFilesCount = 0;
  const namesObj = doc.catalog.get(PDFName.of('Names'));
  const namesDict = namesObj ? doc.context.lookup(namesObj) : undefined;
  if (namesDict instanceof PDFDict && namesDict.get(PDFName.of('EmbeddedFiles'))) {
    embeddedFilesCount++;
  }
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream && obj.dict.get(PDFName.of('Metadata'))) {
      embeddedStreamsWithMetadataCount++;
    }
  }

  return {
    pageCount: doc.getPageCount(),
    title: title || '',
    author: author || '',
    subject: subject || '',
    keywords: keywords || '',
    creator: creator || '',
    producer: producer || '',
    creationDate: cDate ? cDate.toISOString() : readInfoDictString(doc, 'CreationDate'),
    modificationDate: mDate ? mDate.toISOString() : readInfoDictString(doc, 'ModDate'),
    hasXmpMetadata: Boolean(xmpEntry),
    xmpByteLength,
    hasPieceInfo,
    customInfoKeys,
    embeddedStreamsWithMetadataCount,
    embeddedFilesCount,
  };
}

export async function updatePdfMetadata(
  buffer: ArrayBuffer,
  values: PdfMetadataValues,
  onProgress?: ProgressCallback
): Promise<{ bytes: Uint8Array; updated: PdfMetadataInspection }> {
  onProgress?.(20, 'Carregando metadados do documento...');
  const doc = await loadPdfDocumentChecked(buffer, 'PDF', false);

  doc.setTitle(values.title ?? '');
  doc.setAuthor(values.author ?? '');
  doc.setSubject(values.subject ?? '');
  const kwList = (values.keywords || '')
    .split(/[,;]+/)
    .map((k) => k.trim())
    .filter(Boolean);
  doc.setKeywords(kwList);
  doc.setCreator(values.creator ?? '');
  doc.setProducer(values.producer ?? '');
  doc.setModificationDate(new Date());

  onProgress?.(85, 'Gravando novos metadados no PDF...');
  const bytes = await doc.save({ updateFieldAppearances: false });
  const updated = await inspectPdfMetadata(new Uint8Array(bytes).buffer);
  onProgress?.(100, 'Metadados atualizados.');
  return { bytes, updated };
}

export interface RemoveMetadataOptions {
  removeTitle: boolean;
  removeAuthor: boolean;
  removeSubject: boolean;
  removeKeywords: boolean;
  removeCreator: boolean;
  removeProducer: boolean;
  removeDates: boolean;
  removeCustomKeys: boolean;
  removeXmp: boolean;
  removePieceInfo: boolean;
}

export interface RemoveMetadataResult {
  bytes: Uint8Array;
  removedItems: string[];
  remainingItems: string[];
  embeddedStreamsWithMetadataCount: number;
  embeddedFilesCount: number;
  limitationsNote: string;
}

export async function removePdfMetadata(
  buffer: ArrayBuffer,
  options: RemoveMetadataOptions,
  onProgress?: ProgressCallback
): Promise<RemoveMetadataResult> {
  onProgress?.(15, 'Inspecionando dicionário Info e pacotes XMP...');
  const before = await inspectPdfMetadata(buffer);
  const doc = await loadPdfDocumentChecked(buffer, 'PDF', false);

  const removedItems: string[] = [];
  const infoRef = doc.context.trailerInfo.Info;
  const infoDict = infoRef ? doc.context.lookup(infoRef) : undefined;

  if (infoDict instanceof PDFDict) {
    const deleteKey = (key: string, label: string) => {
      if (infoDict.get(PDFName.of(key))) {
        infoDict.delete(PDFName.of(key));
        removedItems.push(label);
      }
    };
    if (options.removeTitle) deleteKey('Title', 'Título (/Title)');
    if (options.removeAuthor) deleteKey('Author', 'Autor (/Author)');
    if (options.removeSubject) deleteKey('Subject', 'Assunto (/Subject)');
    if (options.removeKeywords) deleteKey('Keywords', 'Palavras-chave (/Keywords)');
    if (options.removeCreator) deleteKey('Creator', 'Criador (/Creator)');
    if (options.removeProducer) deleteKey('Producer', 'Produtor (/Producer)');
    if (options.removeDates) {
      deleteKey('CreationDate', 'Data de criação (/CreationDate)');
      deleteKey('ModDate', 'Data de modificação (/ModDate)');
    }
    if (options.removeCustomKeys) {
      for (const ck of before.customInfoKeys) {
        deleteKey(ck, `Chave personalizada (/${ck})`);
      }
    }

    if (infoDict.entries().length === 0) {
      if (infoRef instanceof PDFRef) {
        doc.context.delete(infoRef);
      }
      delete doc.context.trailerInfo.Info;
    }
  }

  if (options.removeXmp && doc.catalog.get(PDFName.of('Metadata'))) {
    doc.catalog.delete(PDFName.of('Metadata'));
    removedItems.push(`Pacote XMP do catálogo (${before.xmpByteLength} bytes)`);
  }

  if (options.removePieceInfo) {
    let pieceRemoved = false;
    if (doc.catalog.get(PDFName.of('PieceInfo'))) {
      doc.catalog.delete(PDFName.of('PieceInfo'));
      pieceRemoved = true;
    }
    for (let i = 0; i < doc.getPageCount(); i++) {
      const pNode = doc.getPage(i).node;
      if (pNode.get(PDFName.of('PieceInfo'))) {
        pNode.delete(PDFName.of('PieceInfo'));
        pieceRemoved = true;
      }
    }
    if (pieceRemoved) {
      removedItems.push('Dados privados de aplicativos (/PieceInfo)');
    }
  }

  onProgress?.(75, 'Gerando novo PDF limpo...');
  // Wait: pass updateFieldAppearances: false and verify trailer Info after save
  const bytes = await doc.save({ updateFieldAppearances: false });
  const after = await inspectPdfMetadata(new Uint8Array(bytes).buffer);

  const remainingItems: string[] = [];
  if (after.title) remainingItems.push('Título');
  if (after.author) remainingItems.push('Autor');
  if (after.subject) remainingItems.push('Assunto');
  if (after.keywords) remainingItems.push('Palavras-chave');
  if (after.creator) remainingItems.push('Criador');
  if (after.producer) remainingItems.push('Produtor');
  if (after.creationDate) remainingItems.push('Data de criação');
  if (after.modificationDate) remainingItems.push('Data de modificação');
  if (after.hasXmpMetadata) remainingItems.push('XMP do catálogo');
  if (after.hasPieceInfo) remainingItems.push('PieceInfo');

  const limitationsParts: string[] = [];
  if (after.embeddedStreamsWithMetadataCount > 0) {
    limitationsParts.push(
      `Foram detectados ${after.embeddedStreamsWithMetadataCount} fluxo(s) interno(s) (ex.: perfis/objetos XMP ou cabeçalhos EXIF dentro de imagens incorporadas) que podem manter metadados próprios.`
    );
  }
  if (after.embeddedFilesCount > 0) {
    limitationsParts.push(
      'O documento contém arquivos anexados (/EmbeddedFiles) cujos metadados internos não são removidos.'
    );
  }
  if (limitationsParts.length === 0) {
    limitationsParts.push(
      'Observação técnica: metadados EXIF/IPTC encapsulados dentro de fluxos binários de imagens JPEG ou tabelas internas de fontes incorporadas não são regravados por este removedor estrutural.'
    );
  }

  onProgress?.(100, 'Limpeza de metadados concluída.');
  return {
    bytes,
    removedItems,
    remainingItems,
    embeddedStreamsWithMetadataCount: after.embeddedStreamsWithMetadataCount,
    embeddedFilesCount: after.embeddedFilesCount,
    limitationsNote: limitationsParts.join(' '),
  };
}

// =====================================================================
// 11. OTIMIZAR PDF PARA WEB (pdf_otimizar_web)
// =====================================================================
export interface PdfWebInspection {
  originalBytes: number;
  pageCount: number;
  indirectObjectsCount: number;
  imageObjectsCount: number;
  fontObjectsCount: number;
  hasXmpMetadata: boolean;
  xmpBytes: number;
  hasPieceInfo: boolean;
  wasAlreadyLinearized: boolean;
  hasOutlines: boolean;
}

export interface OptimizePdfWebOptions {
  useObjectStreams: boolean;
  cleanRebuildTree: boolean; // Re-copies pages into clean PDF to drop unreferenced orphan objects (warning: strips bookmarks if any)
  stripPieceInfo: boolean;
  stripXmpMetadata: boolean;
}

export interface OptimizePdfWebResult {
  bytes: Uint8Array;
  inspection: PdfWebInspection;
  originalBytes: number;
  optimizedBytes: number;
  savedBytes: number;
  savedPercent: number;
  appliedActions: string[];
  honestyNotice: string;
}

export async function inspectPdfWebStructure(buffer: ArrayBuffer): Promise<PdfWebInspection> {
  const doc = await loadPdfDocumentChecked(buffer, 'PDF', false);
  const headText = new TextDecoder('latin1').decode(
    new Uint8Array(buffer.slice(0, Math.min(2048, buffer.byteLength)))
  );
  const wasAlreadyLinearized = /\/Linearized\b/.test(headText);

  let indirectObjectsCount = 0;
  let imageObjectsCount = 0;
  let fontObjectsCount = 0;

  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    indirectObjectsCount++;
    if (obj instanceof PDFRawStream) {
      const sub = obj.dict.get(PDFName.of('Subtype'));
      if (sub instanceof PDFName && sub.decodeText() === 'Image') {
        imageObjectsCount++;
      }
    } else if (obj instanceof PDFDict) {
      const type = obj.get(PDFName.of('Type'));
      if (type instanceof PDFName && type.decodeText() === 'Font') {
        fontObjectsCount++;
      }
    }
  }

  const xmpEntry = doc.catalog.get(PDFName.of('Metadata'));
  const xmpResolved = xmpEntry ? doc.context.lookup(xmpEntry) : undefined;
  const xmpBytes = xmpResolved instanceof PDFRawStream ? xmpResolved.getContents().byteLength : 0;

  let hasPieceInfo = Boolean(doc.catalog.get(PDFName.of('PieceInfo')));
  for (let i = 0; i < doc.getPageCount(); i++) {
    if (doc.getPage(i).node.get(PDFName.of('PieceInfo'))) {
      hasPieceInfo = true;
      break;
    }
  }

  const hasOutlines = Boolean(doc.catalog.get(PDFName.of('Outlines')));

  return {
    originalBytes: buffer.byteLength,
    pageCount: doc.getPageCount(),
    indirectObjectsCount,
    imageObjectsCount,
    fontObjectsCount,
    hasXmpMetadata: Boolean(xmpEntry),
    xmpBytes,
    hasPieceInfo,
    wasAlreadyLinearized,
    hasOutlines,
  };
}

export async function optimizePdfForWeb(
  buffer: ArrayBuffer,
  options: OptimizePdfWebOptions,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<OptimizePdfWebResult> {
  onProgress?.(10, 'Inspecionando árvore de objetos do PDF...');
  const inspection = await inspectPdfWebStructure(buffer);
  const appliedActions: string[] = [];

  let workDoc = await loadPdfDocumentChecked(buffer);
  checkAborted(signal);

  if (options.cleanRebuildTree) {
    onProgress?.(35, 'Reconstruindo árvore limpa sem objetos órfãos...');
    const rebuilt = await PDFDocument.create();
    const indices = workDoc.getPageIndices();
    const copied = await rebuilt.copyPages(workDoc, indices);
    copied.forEach((p) => rebuilt.addPage(p));
    // Preserve basic Info fields unless XMP stripped
    const title = workDoc.getTitle();
    const author = workDoc.getAuthor();
    const subject = workDoc.getSubject();
    if (title) rebuilt.setTitle(title);
    if (author) rebuilt.setAuthor(author);
    if (subject) rebuilt.setSubject(subject);
    workDoc = rebuilt;
    appliedActions.push('Reconstrução limpa da árvore de páginas (descarta objetos órfãos/histórico)');
  }

  if (options.stripPieceInfo) {
    let removed = false;
    if (workDoc.catalog.get(PDFName.of('PieceInfo'))) {
      workDoc.catalog.delete(PDFName.of('PieceInfo'));
      removed = true;
    }
    for (let i = 0; i < workDoc.getPageCount(); i++) {
      const pNode = workDoc.getPage(i).node;
      if (pNode.get(PDFName.of('PieceInfo'))) {
        pNode.delete(PDFName.of('PieceInfo'));
        removed = true;
      }
    }
    if (removed) appliedActions.push('Remoção de metadados proprietários (/PieceInfo)');
  }

  if (options.stripXmpMetadata && workDoc.catalog.get(PDFName.of('Metadata'))) {
    workDoc.catalog.delete(PDFName.of('Metadata'));
    appliedActions.push('Remoção do pacote XML/XMP redundante do catálogo');
  }

  onProgress?.(70, 'Compactando fluxos de objetos e tabela XRef...');
  const useObjStreams = options.useObjectStreams !== false;
  if (useObjStreams) {
    appliedActions.push('Compactação de objetos em Object Streams e Cross-Reference Stream (PDF 1.5+)');
  }

  const bytes = await workDoc.save({
    useObjectStreams: useObjStreams,
    updateFieldAppearances: false,
    objectsPerTick: 100,
  });

  const originalBytes = buffer.byteLength;
  const optimizedBytes = bytes.byteLength;
  const savedBytes = originalBytes - optimizedBytes;
  const savedPercent = originalBytes > 0 ? Number(((savedBytes / originalBytes) * 100).toFixed(1)) : 0;

  onProgress?.(100, 'Otimização estrutural concluída.');
  return {
    bytes,
    inspection,
    originalBytes,
    optimizedBytes,
    savedBytes,
    savedPercent,
    appliedActions,
    honestyNotice:
      'Otimização estrutural compatível com transmissão web aplicada sem perda visual. Observação transparente: o motor local no navegador (pdf-lib) gera Object Streams compactados (PDF 1.5+), mas NÃO gera tabela de linearização byte-range ISO 32000 Annex F ("Fast Web View") nem faz reamostragem destrutiva de fontes.',
  };
}

export interface PdfColorBarsOptions {
  addCropMarks: boolean;
  addRegistrationMarks: boolean;
  addColorDensityBars: boolean;
  addJobLabel: boolean;
  jobName: string;
  applyTo: 'all' | 'selected';
  selectedPages: string;
}

export async function injectPdfColorBarsAndMarks(
  pdfBuffer: ArrayBuffer,
  options: PdfColorBarsOptions,
  onProgress?: (percent: number, message: string) => void,
  signal?: AbortSignal
): Promise<{ bytes: Uint8Array; totalPages: number }> {
  onProgress?.(10, 'Carregando documento PDF...');
  const pdfDoc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const totalPages = pages.length;

  const targetList = parsePageNumberList(
    options.applyTo === 'all'
      ? Array.from({ length: totalPages }, (_, i) => i + 1).join(',')
      : options.selectedPages,
    totalPages
  );
  const targetSet = new Set(targetList);

  for (let i = 0; i < totalPages; i++) {
    if (signal?.aborted) throw new Error('Operação cancelada.');
    if (!targetSet.has(i + 1)) continue;

    const page = pages[i];
    const { width, height } = page.getSize();

    const margin = 20;
    const barHeight = 8;
    const barWidth = (width - margin * 2) / 4;

    if (options.addColorDensityBars) {
      // CMYK density color patches
      page.drawRectangle({ x: margin, y: 10, width: barWidth, height: barHeight, color: rgb(0, 0.85, 0.85) }); // Cyan
      page.drawRectangle({ x: margin + barWidth, y: 10, width: barWidth, height: barHeight, color: rgb(0.85, 0, 0.85) }); // Magenta
      page.drawRectangle({ x: margin + barWidth * 2, y: 10, width: barWidth, height: barHeight, color: rgb(0.85, 0.85, 0) }); // Yellow
      page.drawRectangle({ x: margin + barWidth * 3, y: 10, width: barWidth, height: barHeight, color: rgb(0, 0, 0) }); // Black
    }

    if (options.addRegistrationMarks) {
      const rSize = 10;
      const drawRegTarget = (cx: number, cy: number) => {
        page.drawLine({ start: { x: cx - rSize / 2, y: cy }, end: { x: cx + rSize / 2, y: cy }, color: rgb(0, 0, 0), thickness: 0.5 });
        page.drawLine({ start: { x: cx, y: cy - rSize / 2 }, end: { x: cx, y: cy + rSize / 2 }, color: rgb(0, 0, 0), thickness: 0.5 });
        page.drawCircle({ x: cx, y: cy, size: rSize / 3, borderColor: rgb(0, 0, 0), borderWidth: 0.5 });
      };
      drawRegTarget(14, height / 2);
      drawRegTarget(width - 14, height / 2);
      drawRegTarget(width / 2, 14);
      drawRegTarget(width / 2, height - 14);
    }

    if (options.addJobLabel) {
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const text = `STALO PREFLIGHT · ${options.jobName || 'JOB'} · Pág ${i + 1}/${totalPages}`;
      page.drawText(text, {
        x: margin,
        y: height - 14,
        size: 7,
        font,
        color: rgb(0.2, 0.2, 0.2),
      });
    }

    onProgress?.(10 + Math.round(((i + 1) / totalPages) * 80), `Injetando barras e marcas na página ${i + 1}...`);
  }

  onProgress?.(98, 'Salvando PDF final...');
  const bytes = await pdfDoc.save();
  return { bytes, totalPages };
}
