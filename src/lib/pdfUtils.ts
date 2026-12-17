import { PDFDocument, rgb, degrees, PDFPage } from 'pdf-lib';
import UTIF from 'utif';
import { FileItem, ImpositionConfig, SheetFormat } from '../types';
import { renderPdfPageThumbnail } from './pdfThumbnail';

export const MM_TO_PT = 72 / 25.4;
export const mm2pt = (v: number): number => v * MM_TO_PT;
export const pt2mm = (v: number): number => v / MM_TO_PT;

export const SHEET_SIZES_MM: Record<SheetFormat, [number, number]> = {
  A4: [210, 297],
  A3: [297, 420],
  SRA3: [320, 450],
  Carta: [215.9, 279.4],
};

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export function exifOri(buffer: ArrayBuffer): number {
  try {
    const view = new DataView(buffer);
    if (view.getUint16(0) !== 0xffd8) return 1;
    let offset = 2;
    while (offset < view.byteLength - 4) {
      const marker = view.getUint16(offset);
      if ((marker & 0xff00) !== 0xff00) return 1;
      if (marker === 0xffe1) {
        if (view.getUint32(offset + 4) !== 0x45786966) return 1;
        const t = offset + 10;
        const le = view.getUint16(t) === 0x4949;
        const getU16 = (p: number) => view.getUint16(p, le);
        const firstIFD = t + view.getUint32(t + 4, le);
        const entries = getU16(firstIFD);
        for (let i = 0; i < entries; i++) {
          if (getU16(firstIFD + 2 + i * 12) === 0x0112) {
            return getU16(firstIFD + 10 + i * 12);
          }
        }
        return 1;
      }
      offset += 2 + view.getUint16(offset + 2);
    }
  } catch {
    return 1;
  }
  return 1;
}

/**
 * Fallback decoder for Windows Bitmap (BMP) files in case createImageBitmap is unavailable.
 */
function decodeBmpToRgba(buffer: ArrayBuffer): { width: number; height: number; data: Uint8ClampedArray } {
  const view = new DataView(buffer);
  if (view.getUint16(0, false) !== 0x424d) {
    throw new Error('Arquivo não é um bitmap BMP válido.');
  }
  const pixelOffset = view.getUint32(10, true);
  const width = view.getInt32(18, true);
  const rawHeight = view.getInt32(22, true);
  const height = Math.abs(rawHeight);
  const isTopDown = rawHeight < 0;
  const bpp = view.getUint16(28, true);
  const compression = view.getUint32(30, true);

  if (compression !== 0 && compression !== 3) {
    throw new Error('Compressão BMP não suportada.');
  }

  const rgba = new Uint8ClampedArray(width * height * 4);
  const rowSize = Math.floor((bpp * width + 31) / 32) * 4;
  const bytes = new Uint8Array(buffer, pixelOffset);

  for (let y = 0; y < height; y++) {
    const srcRow = isTopDown ? y : height - 1 - y;
    const srcRowOffset = srcRow * rowSize;
    const destRowOffset = y * width * 4;

    for (let x = 0; x < width; x++) {
      const destIdx = destRowOffset + x * 4;

      if (bpp === 24) {
        const srcIdx = srcRowOffset + x * 3;
        rgba[destIdx] = bytes[srcIdx + 2];     // R
        rgba[destIdx + 1] = bytes[srcIdx + 1]; // G
        rgba[destIdx + 2] = bytes[srcIdx];     // B
        rgba[destIdx + 3] = 255;               // A
      } else if (bpp === 32) {
        const srcIdx = srcRowOffset + x * 4;
        rgba[destIdx] = bytes[srcIdx + 2];
        rgba[destIdx + 1] = bytes[srcIdx + 1];
        rgba[destIdx + 2] = bytes[srcIdx];
        rgba[destIdx + 3] = bytes[srcIdx + 3];
      }
    }
  }

  return { width, height, data: rgba };
}

export async function readFileItem(file: File): Promise<FileItem> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const buffer = await file.arrayBuffer();

  if (file.type === 'application/pdf' || ext === 'pdf') {
    const pdfDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    return {
      id: Math.random().toString(36).substring(2, 9),
      name: file.name,
      kind: 'pdf',
      format: 'pdf',
      b: buffer,
      pages: pdfDoc.getPageCount(),
      sizeBytes: file.size,
    };
  }

  if (file.type === 'image/tiff' || ext === 'tif' || ext === 'tiff') {
    return {
      id: Math.random().toString(36).substring(2, 9),
      name: file.name,
      kind: 'img',
      format: 'tiff',
      b: buffer,
      type: 'image/tiff',
      pages: 1,
      sizeBytes: file.size,
    };
  }

  if (file.type === 'image/bmp' || ext === 'bmp') {
    return {
      id: Math.random().toString(36).substring(2, 9),
      name: file.name,
      kind: 'img',
      format: 'bmp',
      b: buffer,
      type: 'image/bmp',
      pages: 1,
      sizeBytes: file.size,
    };
  }

  if (
    file.type.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)
  ) {
    return {
      id: Math.random().toString(36).substring(2, 9),
      name: file.name,
      kind: 'img',
      format: (ext === 'jpg' || ext === 'jpeg' ? 'jpg' : ext) as any,
      b: buffer,
      type: file.type || 'image/png',
      pages: 1,
      sizeBytes: file.size,
    };
  }

  throw new Error(`Formato não suportado: ${file.name}`);
}

export async function embedImageInDoc(doc: PDFDocument, item: FileItem) {
  const ext = item.name.split('.').pop()?.toLowerCase() || '';

  // 1. TIFF support (decode with UTIF)
  if (item.format === 'tiff' || ext === 'tif' || ext === 'tiff' || item.type === 'image/tiff') {
    try {
      const ifds = UTIF.decode(item.b);
      if (!ifds || ifds.length === 0) {
        throw new Error('Nenhum diretório IFD encontrado no arquivo TIFF.');
      }
      UTIF.decodeImage(item.b, ifds[0]);
      const rgba = UTIF.toRGBA8(ifds[0]);
      const width = ifds[0].width;
      const height = ifds[0].height;

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Não foi possível obter contexto de canvas para TIFF.');

      const imgData = ctx.createImageData(width, height);
      imgData.data.set(rgba);
      ctx.putImageData(imgData, 0, 0);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (!pngBlob) throw new Error('Falha ao converter TIFF para PNG.');
      const pngBuffer = await pngBlob.arrayBuffer();
      return await doc.embedPng(pngBuffer);
    } catch (err: any) {
      console.error('Erro ao decodificar TIFF:', err);
      throw new Error(`Falha ao processar arquivo TIFF (${item.name}): ${err.message || 'formato inválido'}`);
    }
  }

  // 2. BMP support (with fallback decoder)
  if (item.format === 'bmp' || ext === 'bmp' || item.type === 'image/bmp') {
    try {
      const blob = new Blob([item.b], { type: 'image/bmp' });
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bmp, 0, 0);
        const pngBlob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/png')
        );
        if (pngBlob) {
          return await doc.embedPng(await pngBlob.arrayBuffer());
        }
      }
    } catch {
      // Manual fallback
      const { width, height, data } = decodeBmpToRgba(item.b);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Falha ao inicializar canvas para BMP.');
      const imgData = ctx.createImageData(width, height);
      imgData.data.set(data);
      ctx.putImageData(imgData, 0, 0);

      const pngBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/png')
      );
      if (!pngBlob) throw new Error('Falha ao converter BMP para PNG.');
      return await doc.embedPng(await pngBlob.arrayBuffer());
    }
  }

  const bytes = new Uint8Array(item.b);

  // 3. Native JPEG check
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && exifOri(item.b) === 1) {
    try {
      return await doc.embedJpg(item.b);
    } catch {
      // Fallback to canvas
    }
  }

  // 4. Native PNG check
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    try {
      return await doc.embedPng(item.b);
    } catch {
      // Fallback to canvas
    }
  }

  // 5. Universal canvas fallback for WebP, GIF, non-standard JPEGs
  const blob = new Blob([item.b], { type: item.type || 'image/png' });
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível inicializar canvas 2D');
  ctx.drawImage(bmp, 0, 0);

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png')
  );
  if (!pngBlob) throw new Error('Falha ao converter imagem para PNG');
  const pngBuffer = await pngBlob.arrayBuffer();
  return await doc.embedPng(pngBuffer);
}

export async function combinePdfsAndImages(
  items: FileItem[],
  mode: 'a4' | 'orig'
): Promise<{ bytes: Uint8Array; pageCount: number; info: string }> {
  const doc = await PDFDocument.create();
  let totalPages = 0;

  for (const item of items) {
    if (item.kind === 'pdf') {
      const srcDoc = await PDFDocument.load(item.b, { ignoreEncryption: true });
      const copiedPages = await doc.copyPages(srcDoc, srcDoc.getPageIndices());
      copiedPages.forEach((page) => {
        doc.addPage(page);
        totalPages++;
      });
    } else {
      const img = await embedImageInDoc(doc, item);
      let targetW = img.width * 0.75;
      let targetH = img.height * 0.75;
      let drawW = targetW;
      let drawH = targetH;
      let posX = 0;
      let posY = 0;

      if (mode === 'a4') {
        const isLandscape = img.width > img.height;
        const pageW = isLandscape ? 841.89 : 595.28;
        const pageH = isLandscape ? 595.28 : 841.89;
        const margin = mm2pt(10);
        const availableW = pageW - 2 * margin;
        const availableH = pageH - 2 * margin;
        const scale = Math.min(availableW / targetW, availableH / targetH);

        drawW = targetW * scale;
        drawH = targetH * scale;
        targetW = pageW;
        targetH = pageH;
        posX = (pageW - drawW) / 2;
        posY = (pageH - drawH) / 2;
      }

      const page = doc.addPage([targetW, targetH]);
      page.drawImage(img, {
        x: posX,
        y: posY,
        width: drawW,
        height: drawH,
      });
      totalPages++;
    }
  }

  const bytes = await doc.save();
  return {
    bytes,
    pageCount: totalPages,
    info: `${totalPages} página(s) gerada(s) com sucesso a partir de ${items.length} arquivo(s).`,
  };
}

export async function extractPagesAsFileItems(
  parentFile: FileItem,
  pageNumbers: number[]
): Promise<FileItem[]> {
  const srcDoc = await PDFDocument.load(parentFile.b, { ignoreEncryption: true });
  const results: FileItem[] = [];

  for (const pageNum of pageNumbers) {
    const pageIndex = pageNum - 1;
    if (pageIndex < 0 || pageIndex >= srcDoc.getPageCount()) continue;

    const singleDoc = await PDFDocument.create();
    const [copied] = await singleDoc.copyPages(srcDoc, [pageIndex]);
    singleDoc.addPage(copied);
    const bytes = await singleDoc.save();

    // Use a clean ArrayBuffer slice
    const cleanBuffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

    results.push({
      id: Math.random().toString(36).substring(2, 9),
      name: `${parentFile.name.replace(/\.[^/.]+$/, '')}_pág_${pageNum}.pdf`,
      kind: 'pdf',
      format: 'pdf',
      b: cleanBuffer,
      pages: 1,
      sizeBytes: bytes.byteLength,
    });
  }

  return results;
}

export async function splitPdfIntoIndividualPages(parentFile: FileItem): Promise<FileItem[]> {
  const srcDoc = await PDFDocument.load(parentFile.b, { ignoreEncryption: true });
  const count = srcDoc.getPageCount();
  const allPages = Array.from({ length: count }, (_, i) => i + 1);
  return await extractPagesAsFileItems(parentFile, allPages);
}

interface UnitItem {
  e: any;
  w: number;
  h: number;
  isPdf?: boolean;
}

const fitSlot = (unit: UnitItem, cellW: number, cellH: number, allowRotation: boolean) => {
  const scaleNormal = Math.min(cellW / unit.w, cellH / unit.h);
  const scaleRotated = Math.min(cellW / unit.h, cellH / unit.w);

  if (allowRotation && scaleRotated > scaleNormal * 1.0001) {
    return { scale: scaleRotated, rotate: true };
  }
  return { scale: scaleNormal, rotate: false };
};

export async function imposePages(
  items: FileItem[],
  config: ImpositionConfig
): Promise<{ bytes: Uint8Array; info: string; sheetCount: number; layoutDesc: string }> {
  const { sheetFormat, pagesPerSheet, repeatCount, marginMm, gapMm, cutMarks, autoRotate } =
    config;

  const marginPt = mm2pt(marginMm);
  const gapPt = mm2pt(gapMm);
  const [sheetWmm, sheetHmm] = SHEET_SIZES_MM[sheetFormat];
  const sheetWpt = mm2pt(sheetWmm);
  const sheetHpt = mm2pt(sheetHmm);

  if (marginPt < 0 || gapPt < 0) {
    throw new Error('Margem e espaço entre páginas devem ser números positivos ou zero.');
  }

  const doc = await PDFDocument.create();
  const unitList: UnitItem[] = [];

  for (const item of items) {
    if (item.kind === 'pdf') {
      const srcDoc = await PDFDocument.load(item.b, { ignoreEncryption: true });
      for (const pIdx of srcDoc.getPageIndices()) {
        const rawPage = srcDoc.getPage(pIdx);
        if (!rawPage.node.Contents()) {
          const { width, height } = rawPage.getSize();
          unitList.push({ e: null, w: width, h: height, isPdf: false });
          continue;
        }
        try {
          const [page] = await doc.embedPdf(srcDoc, [pIdx]);
          unitList.push({
            e: page,
            w: page.width,
            h: page.height,
            isPdf: true,
          });
        } catch {
          const { width, height } = rawPage.getSize();
          unitList.push({ e: null, w: width, h: height, isPdf: false });
        }
      }
    } else {
      const img = await embedImageInDoc(doc, item);
      unitList.push({
        e: img,
        w: img.width,
        h: img.height,
        isPdf: false,
      });
    }
  }

  if (unitList.length === 0) {
    throw new Error('Nenhuma página válida encontrada para imposição.');
  }

  // Expand with repetitions
  const pageSequence: UnitItem[] = [];
  unitList.forEach((unit) => {
    for (let r = 0; r < repeatCount; r++) {
      pageSequence.push(unit);
    }
  });

  // Calculate best layout grid (columns and rows)
  let bestLayout: {
    pageW: number;
    pageH: number;
    cols: number;
    rows: number;
    cellW: number;
    cellH: number;
    score: number;
    scale: number;
    isLandscape: boolean;
  } | null = null;

  for (const isLandscape of [false, true]) {
    const W = isLandscape ? sheetHpt : sheetWpt;
    const H = isLandscape ? sheetWpt : sheetHpt;

    for (let c = 1; c <= pagesPerSheet; c++) {
      if (pagesPerSheet % c !== 0) continue;
      const r = pagesPerSheet / c;
      const cellW = (W - 2 * marginPt - (c - 1) * gapPt) / c;
      const cellH = (H - 2 * marginPt - (r - 1) * gapPt) / r;

      if (cellW <= 0 || cellH <= 0) continue;

      const testFit = fitSlot(unitList[0], cellW, cellH, autoRotate);
      const score = testFit.scale * (testFit.rotate ? 0.995 : 1);

      if (!bestLayout || score > bestLayout.score + 1e-9) {
        bestLayout = {
          pageW: W,
          pageH: H,
          cols: c,
          rows: r,
          cellW,
          cellH,
          score,
          scale: testFit.scale,
          isLandscape,
        };
      }
    }
  }

  if (!bestLayout) {
    throw new Error('Margem e espaçamento são grandes demais para a folha selecionada.');
  }

  const markLen = Math.min(marginPt * 0.8, mm2pt(4));
  const drawLine = (page: PDFPage, x1: number, y1: number, x2: number, y2: number) => {
    page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness: 0.4,
      color: rgb(0, 0, 0),
    });
  };

  let currentPage: PDFPage | null = null;
  let sheetsGenerated = 0;

  for (let k = 0; k < pageSequence.length; k++) {
    const slotIdx = k % pagesPerSheet;

    if (slotIdx === 0) {
      currentPage = doc.addPage([bestLayout.pageW, bestLayout.pageH]);
      sheetsGenerated++;

      // Draw cut marks if margin is sufficient
      if (cutMarks && markLen >= 2) {
        for (let col = 0; col < bestLayout.cols; col++) {
          const xLeft = marginPt + col * (bestLayout.cellW + gapPt);
          const xRight = xLeft + bestLayout.cellW;
          for (const x of [xLeft, xRight]) {
            drawLine(currentPage, x, bestLayout.pageH - marginPt, x, bestLayout.pageH - marginPt + markLen);
            drawLine(currentPage, x, marginPt, x, marginPt - markLen);
          }
        }
        for (let row = 0; row < bestLayout.rows; row++) {
          const yTop = bestLayout.pageH - marginPt - row * (bestLayout.cellH + gapPt);
          const yBottom = yTop - bestLayout.cellH;
          for (const y of [yTop, yBottom]) {
            drawLine(currentPage, marginPt, y, marginPt - markLen, y);
            drawLine(currentPage, bestLayout.pageW - marginPt, y, bestLayout.pageW - marginPt + markLen, y);
          }
        }
      }
    }

    if (!currentPage) continue;

    const col = slotIdx % bestLayout.cols;
    const row = Math.floor(slotIdx / bestLayout.cols);
    const cellX = marginPt + col * (bestLayout.cellW + gapPt);
    const cellY = bestLayout.pageH - marginPt - row * (bestLayout.cellH + gapPt) - bestLayout.cellH;

    const unit = pageSequence[k];
    const fit = fitSlot(unit, bestLayout.cellW, bestLayout.cellH, autoRotate);

    const dw = unit.w * fit.scale;
    const dh = unit.h * fit.scale;
    const renderW = fit.rotate ? dh : dw;
    const renderH = fit.rotate ? dw : dh;

    const posX = cellX + (bestLayout.cellW - renderW) / 2;
    const posY = cellY + (bestLayout.cellH - renderH) / 2;

    const drawOpts = fit.rotate
      ? {
          x: posX + renderW,
          y: posY,
          width: dw,
          height: dh,
          rotate: degrees(90),
        }
      : {
          x: posX,
          y: posY,
          width: dw,
          height: dh,
        };

    if (unit.e) {
      if (unit.isPdf) {
        currentPage.drawPage(unit.e, drawOpts);
      } else {
        currentPage.drawImage(unit.e, drawOpts);
      }
    }
  }

  const bytes = await doc.save();
  const orientationText = bestLayout.isLandscape ? 'Paisagem (Horizontal)' : 'Retrato (Vertical)';
  const layoutDesc = `${bestLayout.cols} × ${bestLayout.rows} (${orientationText})`;
  const scalePercent = Math.round(bestLayout.scale * 100);

  const info = `${pageSequence.length} página(s) montada(s) em ${sheetsGenerated} folha(s) ${sheetFormat} (${layoutDesc}), escala da 1ª página: ${scalePercent}%.`;

  return {
    bytes,
    info,
    sheetCount: sheetsGenerated,
    layoutDesc,
  };
}

export async function generateGabaritoPdf(config: {
  title: string;
  widthMm: number;
  heightMm: number;
  sangriaMm: number;
  segurancaMm: number;
}): Promise<Uint8Array> {
  const { title, widthMm, heightMm, sangriaMm, segurancaMm } = config;
  const doc = await PDFDocument.create();

  // Page dimensions = final width + 2*sangria + 2*margin for marks (e.g. 15mm each side)
  const outerBorderMm = 15;
  const totalWidthMm = widthMm + 2 * sangriaMm + 2 * outerBorderMm;
  const totalHeightMm = heightMm + 2 * sangriaMm + 2 * outerBorderMm;

  const page = doc.addPage([mm2pt(totalWidthMm), mm2pt(totalHeightMm)]);
  const centerX = mm2pt(totalWidthMm) / 2;
  const centerY = mm2pt(totalHeightMm) / 2;

  const cutW = mm2pt(widthMm);
  const cutH = mm2pt(heightMm);
  const cutX = centerX - cutW / 2;
  const cutY = centerY - cutH / 2;

  const bleedW = cutW + 2 * mm2pt(sangriaMm);
  const bleedH = cutH + 2 * mm2pt(sangriaMm);
  const bleedX = centerX - bleedW / 2;
  const bleedY = centerY - bleedH / 2;

  const safeW = cutW - 2 * mm2pt(segurancaMm);
  const safeH = cutH - 2 * mm2pt(segurancaMm);
  const safeX = centerX - safeW / 2;
  const safeY = centerY - safeH / 2;

  // Background guide container
  page.drawRectangle({
    x: bleedX,
    y: bleedY,
    width: bleedW,
    height: bleedH,
    color: rgb(0.98, 0.98, 1),
    borderColor: rgb(0.85, 0.2, 0.2),
    borderWidth: 1,
    borderDashArray: [4, 4],
  });

  // Cut line (Linha de corte) - Blue
  page.drawRectangle({
    x: cutX,
    y: cutY,
    width: cutW,
    height: cutH,
    borderColor: rgb(0, 0.4, 0.95),
    borderWidth: 1.5,
  });

  // Safety margin (Margem de segurança) - Green
  if (safeW > 0 && safeH > 0) {
    page.drawRectangle({
      x: safeX,
      y: safeY,
      width: safeW,
      height: safeH,
      borderColor: rgb(0.1, 0.7, 0.2),
      borderWidth: 1,
      borderDashArray: [3, 3],
    });
  }

  // Draw crop marks outside bleed
  const markLen = mm2pt(8);
  const markOffset = mm2pt(2);
  const drawLine = (x1: number, y1: number, x2: number, y2: number) => {
    page.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness: 0.6,
      color: rgb(0, 0, 0),
    });
  };

  // Top-left crop marks
  drawLine(cutX, cutY + cutH + markOffset, cutX, cutY + cutH + markOffset + markLen);
  drawLine(cutX - markOffset, cutY + cutH, cutX - markOffset - markLen, cutY + cutH);

  // Top-right crop marks
  drawLine(cutX + cutW, cutY + cutH + markOffset, cutX + cutW, cutY + cutH + markOffset + markLen);
  drawLine(cutX + cutW + markOffset, cutY + cutH, cutX + cutW + markOffset + markLen, cutY + cutH);

  // Bottom-left crop marks
  drawLine(cutX, cutY - markOffset, cutX, cutY - markOffset - markLen);
  drawLine(cutX - markOffset, cutY, cutX - markOffset - markLen, cutY);

  // Bottom-right crop marks
  drawLine(cutX + cutW, cutY - markOffset, cutX + cutW, cutY - markOffset - markLen);
  drawLine(cutX + cutW + markOffset, cutY, cutX + cutW + markOffset + markLen, cutY);

  // Explanatory Header / Title text
  page.drawText(`Gabarito Técnico: ${title}`, {
    x: mm2pt(outerBorderMm),
    y: mm2pt(totalHeightMm) - mm2pt(7),
    size: 10,
    color: rgb(0, 0.4, 0.95),
  });

  const legendText = `Corte: ${widthMm}x${heightMm} mm (Linha Azul) | Sangria: +${sangriaMm} mm (Tracejado Vermelho) | Segurança: -${segurancaMm} mm (Tracejado Verde)`;
  page.drawText(legendText, {
    x: mm2pt(outerBorderMm),
    y: mm2pt(totalHeightMm) - mm2pt(11),
    size: 7.5,
    color: rgb(0.3, 0.3, 0.3),
  });

  page.drawText('Instruções: Estenda fundos até a linha vermelha. Mantenha textos e logotipos dentro da linha verde.', {
    x: mm2pt(outerBorderMm),
    y: mm2pt(5),
    size: 7,
    color: rgb(0.4, 0.4, 0.4),
  });

  return await doc.save();
}

export async function createImageUrlFromFileItem(item: FileItem, pageNumber = 1): Promise<string | null> {
  if (item.kind === 'pdf') {
    return await renderPdfPageThumbnail(item.b, pageNumber);
  }

  const ext = item.name.split('.').pop()?.toLowerCase() || '';

  if (item.format === 'tiff' || ext === 'tif' || ext === 'tiff' || item.type === 'image/tiff') {
    try {
      const ifds = UTIF.decode(item.b);
      if (ifds && ifds.length > 0) {
        UTIF.decodeImage(item.b, ifds[0]);
        const rgba = UTIF.toRGBA8(ifds[0]);
        const canvas = document.createElement('canvas');
        canvas.width = ifds[0].width;
        canvas.height = ifds[0].height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const imgData = ctx.createImageData(ifds[0].width, ifds[0].height);
          imgData.data.set(rgba);
          ctx.putImageData(imgData, 0, 0);
          return canvas.toDataURL('image/png');
        }
      }
    } catch (err) {
      console.warn('Erro ao gerar preview de TIFF:', err);
    }
  }

  if (item.format === 'bmp' || ext === 'bmp' || item.type === 'image/bmp') {
    try {
      const blob = new Blob([item.b], { type: 'image/bmp' });
      const bmp = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bmp, 0, 0);
        return canvas.toDataURL('image/png');
      }
    } catch (err) {
      console.warn('Erro ao gerar preview de BMP:', err);
    }
  }

  const blob = new Blob([item.b], { type: item.type || 'image/png' });
  return URL.createObjectURL(blob);
}

export interface GabaritoSheetConfig {
  item?: FileItem;
  items?: FileItem[];
  itemVerso?: FileItem;
  itemsVerso?: FileItem[];
  pieceWmm: number;
  pieceHmm: number;
  sangriaMm: number;
  segurancaMm?: number;
  sheetFormat: SheetFormat | 'custom';
  customSheetWmm?: number;
  customSheetHmm?: number;
  marginMm?: number;
  gapMm?: number;
  cutMarks?: boolean;
  cutMarksOnlyFront?: boolean;
  autoRotate?: boolean;
  title?: string;
  targetQuantity?: number;
}

export interface GabaritoSheetResult {
  bytes: Uint8Array;
  sheetCount: number;
  posesPerSheet: number;
  cols: number;
  rows: number;
  totalPoses: number;
  isLandscape: boolean;
  isRotated: boolean;
  sheetWidthMm: number;
  sheetHeightMm: number;
  layoutDesc: string;
  info: string;
}

export async function generateGabaritoWithArtworkPdf(config: {
  title: string;
  widthMm: number;
  heightMm: number;
  sangriaMm: number;
  segurancaMm: number;
  item?: FileItem;
  items?: FileItem[];
  itemVerso?: FileItem;
  itemsVerso?: FileItem[];
  cutMarksOnlyFront?: boolean;
}): Promise<Uint8Array> {
  const { title, widthMm, heightMm, sangriaMm, segurancaMm, item, items, itemVerso, itemsVerso, cutMarksOnlyFront } = config;
  const doc = await PDFDocument.create();

  const outerBorderMm = 15;
  const totalWidthMm = widthMm + 2 * sangriaMm + 2 * outerBorderMm;
  const totalHeightMm = heightMm + 2 * sangriaMm + 2 * outerBorderMm;

  const markLen = mm2pt(8);
  const markOffset = mm2pt(2);
  const drawLineOnPage = (p: any, x1: number, y1: number, x2: number, y2: number) => {
    p.drawLine({
      start: { x: x1, y: y1 },
      end: { x: x2, y: y2 },
      thickness: 0.6,
      color: rgb(0, 0, 0),
    });
  };

  const frontList = items && items.length > 0 ? items : (item ? [item] : []);
  const versoList = itemsVerso && itemsVerso.length > 0 ? itemsVerso : (itemVerso ? [itemVerso] : []);

  const pagesToCreate: { artItem?: FileItem; isVerso: boolean; labelIndex: number }[] = [];
  if (frontList.length > 0) {
    frontList.forEach((fItem, idx) => {
      pagesToCreate.push({ artItem: fItem, isVerso: false, labelIndex: idx + 1 });
      if (versoList.length > 0) {
        const vItem = versoList[idx % versoList.length];
        pagesToCreate.push({ artItem: vItem, isVerso: true, labelIndex: idx + 1 });
      }
    });
  } else {
    pagesToCreate.push({ artItem: undefined, isVerso: false, labelIndex: 1 });
  }

  for (const pConfig of pagesToCreate) {
    const page = doc.addPage([mm2pt(totalWidthMm), mm2pt(totalHeightMm)]);
    const centerX = mm2pt(totalWidthMm) / 2;
    const centerY = mm2pt(totalHeightMm) / 2;

    const cutW = mm2pt(widthMm);
    const cutH = mm2pt(heightMm);
    const cutX = centerX - cutW / 2;
    const cutY = centerY - cutH / 2;

    const bleedW = cutW + 2 * mm2pt(sangriaMm);
    const bleedH = cutH + 2 * mm2pt(sangriaMm);
    const bleedX = centerX - bleedW / 2;
    const bleedY = centerY - bleedH / 2;

    if (pConfig.artItem) {
      if (pConfig.artItem.kind === 'pdf') {
        const srcDoc = await PDFDocument.load(pConfig.artItem.b, { ignoreEncryption: true });
        const srcPage = srcDoc.getPage(0);
        if (srcPage.node.Contents()) {
          const [embeddedPage] = await doc.embedPdf(srcDoc, [0]);
          page.drawPage(embeddedPage, {
            x: bleedX,
            y: bleedY,
            width: bleedW,
            height: bleedH,
          });
        }
      } else {
        const img = await embedImageInDoc(doc, pConfig.artItem);
        page.drawImage(img, {
          x: bleedX,
          y: bleedY,
          width: bleedW,
          height: bleedH,
        });
      }
    } else {
      // Blank guide container
      page.drawRectangle({
        x: bleedX,
        y: bleedY,
        width: bleedW,
        height: bleedH,
        color: rgb(0.98, 0.98, 1),
        borderColor: rgb(0.85, 0.2, 0.2),
        borderWidth: 1,
        borderDashArray: [4, 4],
      });
    }

    const shouldDrawMarks = !pConfig.isVerso || !cutMarksOnlyFront;
    if (shouldDrawMarks) {
      const bX = bleedX;
      const bY = bleedY;
      const bW = bleedW;
      const bH = bleedH;

      // Top-left
      drawLineOnPage(page, cutX, bY + bH + markOffset, cutX, bY + bH + markOffset + markLen);
      drawLineOnPage(page, bX - markOffset, cutY + cutH, bX - markOffset - markLen, cutY + cutH);

      // Top-right
      drawLineOnPage(page, cutX + cutW, bY + bH + markOffset, cutX + cutW, bY + bH + markOffset + markLen);
      drawLineOnPage(page, bX + bW + markOffset, cutY + cutH, bX + bW + markOffset + markLen, cutY + cutH);

      // Bottom-left
      drawLineOnPage(page, cutX, bY - markOffset, cutX, bY - markOffset - markLen);
      drawLineOnPage(page, bX - markOffset, cutY, bX - markOffset - markLen, cutY);

      // Bottom-right
      drawLineOnPage(page, cutX + cutW, bY - markOffset, cutX + cutW, bY - markOffset - markLen);
      drawLineOnPage(page, bX + bW + markOffset, cutY, bX + bW + markOffset + markLen, cutY);
    }

    if (!pConfig.artItem) {
      const sideLabel = pConfig.isVerso ? ' [VERSO]' : (itemVerso || itemsVerso?.length ? ' [FRENTE]' : '');
      page.drawText(`Gabarito Técnico${sideLabel}: ${title}`, {
        x: mm2pt(outerBorderMm),
        y: mm2pt(totalHeightMm) - mm2pt(7),
        size: 9.5,
        color: rgb(0, 0.4, 0.95),
      });

      const legendText = `Corte: ${widthMm}x${heightMm} mm | Sangria: +${sangriaMm} mm | Segurança: -${segurancaMm} mm${pConfig.isVerso && cutMarksOnlyFront ? ' | Marcas omitidas no verso' : ''}`;
      page.drawText(legendText, {
        x: mm2pt(outerBorderMm),
        y: mm2pt(totalHeightMm) - mm2pt(11),
        size: 7.5,
        color: rgb(0.3, 0.3, 0.3),
      });
    }
  }

  return await doc.save();
}

export async function imposeGabaritoOnSheet(config: GabaritoSheetConfig): Promise<GabaritoSheetResult> {
  const {
    item,
    items,
    itemVerso,
    itemsVerso,
    pieceWmm,
    pieceHmm,
    sangriaMm,
    sheetFormat,
    customSheetWmm = 320,
    customSheetHmm = 450,
    marginMm = 5,
    gapMm = 0,
    cutMarks = true,
    cutMarksOnlyFront = false,
    autoRotate = true,
    targetQuantity,
  } = config;

  const baseSheetW = sheetFormat === 'custom' ? customSheetWmm : SHEET_SIZES_MM[sheetFormat][0];
  const baseSheetH = sheetFormat === 'custom' ? customSheetHmm : SHEET_SIZES_MM[sheetFormat][1];

  const pieceWpt = mm2pt(pieceWmm);
  const pieceHpt = mm2pt(pieceHmm);
  const bleedPt = mm2pt(sangriaMm);
  const marginPt = mm2pt(marginMm);
  const gapPt = mm2pt(gapMm);

  interface LayoutCandidate {
    sheetWpt: number;
    sheetHpt: number;
    cols: number;
    rows: number;
    total: number;
    isLandscape: boolean;
    isRotated: boolean;
    pwPt: number;
    phPt: number;
  }

  let best: LayoutCandidate | null = null;

  for (const isLandscape of [false, true]) {
    const sw = isLandscape ? mm2pt(baseSheetH) : mm2pt(baseSheetW);
    const sh = isLandscape ? mm2pt(baseSheetW) : mm2pt(baseSheetH);
    const usableW = sw - 2 * marginPt;
    const usableH = sh - 2 * marginPt;

    const rotationOptions = autoRotate ? [false, true] : [false];

    for (const isRotated of rotationOptions) {
      const pw = isRotated ? pieceHpt : pieceWpt;
      const ph = isRotated ? pieceWpt : pieceHpt;

      if (usableW < pw || usableH < ph) continue;

      const cols = Math.floor((usableW + gapPt) / (pw + gapPt));
      const rows = Math.floor((usableH + gapPt) / (ph + gapPt));
      const total = cols * rows;

      if (total > 0 && (!best || total > best.total)) {
        best = {
          sheetWpt: sw,
          sheetHpt: sh,
          cols,
          rows,
          total,
          isLandscape,
          isRotated,
          pwPt: pw,
          phPt: ph,
        };
      }
    }
  }

  if (!best || best.total === 0) {
    throw new Error('As dimensões da peça excedem a área útil da folha de impressão selecionada.');
  }

  const doc = await PDFDocument.create();

  // Grid center placement
  const gridW = best.cols * best.pwPt + (best.cols - 1) * gapPt;
  const gridH = best.rows * best.phPt + (best.rows - 1) * gapPt;
  const startX = (best.sheetWpt - gridW) / 2;
  const startY = (best.sheetHpt - gridH) / 2;

  const frontList = items && items.length > 0 ? items : (item ? [item] : []);
  const versoList = itemsVerso && itemsVerso.length > 0 ? itemsVerso : (itemVerso ? [itemVerso] : []);

  // Pre-embed front items
  const embeddedFronts = await Promise.all(
    frontList.map(async (it: FileItem) => {
      if (it.kind === 'pdf') {
        const srcDoc = await PDFDocument.load(it.b, { ignoreEncryption: true });
        const indices = srcDoc.getPageIndices();
        const pages = await Promise.all(
          indices.map(async (idx) => {
            const rawPage = srcDoc.getPage(idx);
            if (!rawPage.node.Contents()) return null;
            const [ep] = await doc.embedPdf(srcDoc, [idx]);
            return ep;
          })
        );
        return { kind: 'pdf' as const, pages: pages.filter(Boolean) };
      } else {
        const img = await embedImageInDoc(doc, it);
        return { kind: 'img' as const, img };
      }
    })
  );

  // Pre-embed verso items
  const embeddedVersos = await Promise.all(
    versoList.map(async (it: FileItem) => {
      if (it.kind === 'pdf') {
        const srcDoc = await PDFDocument.load(it.b, { ignoreEncryption: true });
        const indices = srcDoc.getPageIndices();
        const pages = await Promise.all(
          indices.map(async (idx) => {
            const rawPage = srcDoc.getPage(idx);
            if (!rawPage.node.Contents()) return null;
            const [ep] = await doc.embedPdf(srcDoc, [idx]);
            return ep;
          })
        );
        return { kind: 'pdf' as const, pages: pages.filter(Boolean) };
      } else {
        const img = await embedImageInDoc(doc, it);
        return { kind: 'img' as const, img };
      }
    })
  );

  const isDuplex = embeddedVersos.length > 0 || embeddedFronts.some((f: any) => f.kind === 'pdf' && f.pages.length > 1);

  const maxItems = Math.max(frontList.length, versoList.length, 1);
  const effectiveTarget = Math.max(targetQuantity || 1, maxItems);
  const neededSets = Math.ceil(effectiveTarget / best.total);

  let sheetCount = 1;
  if (isDuplex) {
    sheetCount = neededSets * 2;
  } else {
    sheetCount = neededSets;
  }

  // Generate sheets
  for (let s = 0; s < sheetCount; s++) {
    const page = doc.addPage([best.sheetWpt, best.sheetHpt]);
    const isVerso = isDuplex && (s % 2 === 1);
    const sheetPairIndex = Math.floor(s / (isDuplex ? 2 : 1));

    // Draw poses
    for (let r = 0; r < best.rows; r++) {
      for (let c = 0; c < best.cols; c++) {
        const poseIndex = r * best.cols + c;
        const globalPoseOffset = sheetPairIndex * best.total + poseIndex;

        // Duplex alignment: flip columns horizontally on verso
        const actualCol = isVerso ? (best.cols - 1 - c) : c;
        const cutX = startX + actualCol * (best.pwPt + gapPt);
        const cutY = startY + (best.rows - 1 - r) * (best.phPt + gapPt);

        const bleedX = cutX - bleedPt;
        const bleedY = cutY - bleedPt;
        const bleedW = best.pwPt + 2 * bleedPt;
        const bleedH = best.phPt + 2 * bleedPt;

        let activeEmbed: any = null;
        let activeKind: 'pdf' | 'img' | undefined = undefined;

        if (isVerso) {
          if (embeddedVersos.length > 0) {
            const v = embeddedVersos[globalPoseOffset % embeddedVersos.length];
            activeKind = v.kind;
            activeEmbed = v.kind === 'pdf' ? (v.pages[0]) : v.img;
          } else if (embeddedFronts.length > 0) {
            const f = embeddedFronts[globalPoseOffset % embeddedFronts.length];
            activeKind = f.kind;
            activeEmbed = f.kind === 'pdf' ? (f.pages && f.pages.length > 1 ? f.pages[1] : f.pages?.[0]) : f.img;
          }
        } else {
          if (embeddedFronts.length > 0) {
            const f = embeddedFronts[globalPoseOffset % embeddedFronts.length];
            activeKind = f.kind;
            activeEmbed = f.kind === 'pdf' ? (f.pages?.[0]) : f.img;
          }
        }

        if (activeEmbed) {
          if (activeKind === 'pdf') {
            if (best.isRotated) {
              page.drawPage(activeEmbed, {
                x: bleedX + bleedW,
                y: bleedY,
                width: bleedH,
                height: bleedW,
                rotate: degrees(90),
              });
            } else {
              page.drawPage(activeEmbed, {
                x: bleedX,
                y: bleedY,
                width: bleedW,
                height: bleedH,
              });
            }
          } else {
            if (best.isRotated) {
              page.drawImage(activeEmbed, {
                x: bleedX + bleedW,
                y: bleedY,
                width: bleedH,
                height: bleedW,
                rotate: degrees(90),
              });
            } else {
              page.drawImage(activeEmbed, {
                x: bleedX,
                y: bleedY,
                width: bleedW,
                height: bleedH,
              });
            }
          }
        } else {
          // Blank preview pose
          page.drawRectangle({
            x: bleedX,
            y: bleedY,
            width: bleedW,
            height: bleedH,
            borderColor: rgb(0.85, 0.25, 0.25),
            borderWidth: 0.5,
            borderDashArray: [3, 3],
            color: rgb(0.98, 0.98, 1),
          });
          page.drawRectangle({
            x: cutX,
            y: cutY,
            width: best.pwPt,
            height: best.phPt,
            borderColor: rgb(0, 0.4, 0.95),
            borderWidth: 0.8,
          });
        }
      }
    }

    // Draw crop marks (respect cutMarksOnlyFront for Verso)
    const shouldDrawMarks = cutMarks && (!cutMarksOnlyFront || !isVerso);
    if (shouldDrawMarks) {
      const markLen = mm2pt(6);
      const markOffset = mm2pt(2);
      const bleedPt = mm2pt(sangriaMm);
      const drawLine = (x1: number, y1: number, x2: number, y2: number) => {
        page.drawLine({
          start: { x: x1, y: y1 },
          end: { x: x2, y: y2 },
          thickness: 0.5,
          color: rgb(0, 0, 0),
        });
      };

      // Column marks (vertical cut lines at x = leftCut / rightCut)
      for (let c = 0; c < best.cols; c++) {
        const leftCut = startX + c * (best.pwPt + gapPt);
        const rightCut = leftCut + best.pwPt;

        // Top margin (above top bleed: startY + gridH + bleedPt + markOffset)
        drawLine(leftCut, startY + gridH + bleedPt + markOffset, leftCut, startY + gridH + bleedPt + markOffset + markLen);
        drawLine(rightCut, startY + gridH + bleedPt + markOffset, rightCut, startY + gridH + bleedPt + markOffset + markLen);

        // Bottom margin (below bottom bleed: startY - bleedPt - markOffset)
        drawLine(leftCut, startY - bleedPt - markOffset, leftCut, startY - bleedPt - markOffset - markLen);
        drawLine(rightCut, startY - bleedPt - markOffset, rightCut, startY - bleedPt - markOffset - markLen);
      }

      // Row marks (horizontal cut lines at y = bottomCut / topCut)
      for (let r = 0; r < best.rows; r++) {
        const bottomCut = startY + (best.rows - 1 - r) * (best.phPt + gapPt);
        const topCut = bottomCut + best.phPt;

        // Left margin (left of left bleed: startX - bleedPt - markOffset)
        drawLine(startX - bleedPt - markOffset, bottomCut, startX - bleedPt - markOffset - markLen, bottomCut);
        drawLine(startX - bleedPt - markOffset, topCut, startX - bleedPt - markOffset - markLen, topCut);

        // Right margin (right of right bleed: startX + gridW + bleedPt + markOffset)
        drawLine(startX + gridW + bleedPt + markOffset, bottomCut, startX + gridW + bleedPt + markOffset + markLen, bottomCut);
        drawLine(startX + gridW + bleedPt + markOffset, topCut, startX + gridW + bleedPt + markOffset + markLen, topCut);
      }
    }
  }

  const bytes = await doc.save();
  const orientationName = best.isLandscape ? 'Paisagem' : 'Retrato';
  const rotationName = best.isRotated ? 'com giro de 90°' : 'sem giro';
  const layoutDesc = `${best.cols} colunas × ${best.rows} linhas (${best.total} poses por folha - ${orientationName}, ${rotationName})`;
  const info = `${best.total} poses montadas por folha ${sheetFormat} (${layoutDesc}) em ${sheetCount} folha(s).`;

  return {
    bytes,
    sheetCount,
    posesPerSheet: best.total,
    cols: best.cols,
    rows: best.rows,
    totalPoses: best.total * sheetCount,
    isLandscape: best.isLandscape,
    isRotated: best.isRotated,
    sheetWidthMm: pt2mm(best.sheetWpt),
    sheetHeightMm: pt2mm(best.sheetHpt),
    layoutDesc,
    info,
  };
}
