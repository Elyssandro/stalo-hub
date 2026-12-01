import { PDFDocument, rgb } from 'pdf-lib';

const MM_TO_PT = 72 / 25.4;

export interface CropMarksOptions {
  extraMarginMm: number; // White margin added outside the original PDF page
  trimInsetMm: number; // If source PDF already contains bleed, offset trim box inward by this amount
  markLengthMm: number;
  markOffsetMm: number;
  lineWidthPt: number;
  addCornerCropMarks: boolean;
  addCenterFoldMarks: boolean;
  addRegistrationTargets: boolean;
  registrationColorMode: 'black' | 'registration';
}

export interface CropMarksResult {
  bytes: Uint8Array;
  pageCount: number;
  finalWidthMm: number;
  finalHeightMm: number;
  trimWidthMm: number;
  trimHeightMm: number;
}

export async function applyCropMarksToPdf(
  buffer: ArrayBuffer,
  options: CropMarksOptions
): Promise<CropMarksResult> {
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const srcPages = srcDoc.getPages();
  if (srcPages.length === 0) {
    throw new Error('O PDF informado não possui páginas válidas.');
  }

  const outDoc = await PDFDocument.create();
  const extraMarginPt = Math.max(0, options.extraMarginMm) * MM_TO_PT;
  const trimInsetPt = Math.max(0, options.trimInsetMm) * MM_TO_PT;
  const markLenPt = Math.max(4, options.markLengthMm * MM_TO_PT);
  const markOffsetPt = Math.max(1, options.markOffsetMm * MM_TO_PT);
  const lineW = Math.max(0.25, options.lineWidthPt);

  // Registration-like dark rich tone or pure K
  const strokeColor =
    options.registrationColorMode === 'registration'
      ? rgb(0.05, 0.05, 0.05)
      : rgb(0, 0, 0);

  let finalWidthMm = 0;
  let finalHeightMm = 0;
  let trimWidthMm = 0;
  let trimHeightMm = 0;

  for (let i = 0; i < srcPages.length; i++) {
    const srcPage = srcPages[i];
    const { width: srcW, height: srcH } = srcPage.getSize();
    const outW = srcW + extraMarginPt * 2;
    const outH = srcH + extraMarginPt * 2;

    const outPage = outDoc.addPage([outW, outH]);

    const hasContents = Boolean(srcPage.node.Contents());
    if (hasContents) {
      const embedded = await outDoc.embedPage(srcPage);
      outPage.drawPage(embedded, {
        x: extraMarginPt,
        y: extraMarginPt,
        width: srcW,
        height: srcH,
      });
    }

    // Effective Trim coordinates inside outPage
    const safeInsetX = Math.min(trimInsetPt, srcW * 0.2);
    const safeInsetY = Math.min(trimInsetPt, srcH * 0.2);
    const trimLeft = extraMarginPt + safeInsetX;
    const trimRight = extraMarginPt + srcW - safeInsetX;
    const trimBottom = extraMarginPt + safeInsetY;
    const trimTop = extraMarginPt + srcH - safeInsetY;

    if (i === 0) {
      finalWidthMm = Number((outW / MM_TO_PT).toFixed(1));
      finalHeightMm = Number((outH / MM_TO_PT).toFixed(1));
      trimWidthMm = Number(((trimRight - trimLeft) / MM_TO_PT).toFixed(1));
      trimHeightMm = Number(((trimTop - trimBottom) / MM_TO_PT).toFixed(1));
    }

    const drawMarkLine = (x1: number, y1: number, x2: number, y2: number, dashed = false) => {
      outPage.drawLine({
        start: { x: x1, y: y1 },
        end: { x: x2, y: y2 },
        thickness: lineW,
        color: strokeColor,
        dashArray: dashed ? [3, 2] : undefined,
      });
    };

    if (options.addCornerCropMarks) {
      // Bottom-left corner
      drawMarkLine(trimLeft - markOffsetPt - markLenPt, trimBottom, trimLeft - markOffsetPt, trimBottom);
      drawMarkLine(trimLeft, trimBottom - markOffsetPt - markLenPt, trimLeft, trimBottom - markOffsetPt);

      // Bottom-right corner
      drawMarkLine(trimRight + markOffsetPt, trimBottom, trimRight + markOffsetPt + markLenPt, trimBottom);
      drawMarkLine(trimRight, trimBottom - markOffsetPt - markLenPt, trimRight, trimBottom - markOffsetPt);

      // Top-left corner
      drawMarkLine(trimLeft - markOffsetPt - markLenPt, trimTop, trimLeft - markOffsetPt, trimTop);
      drawMarkLine(trimLeft, trimTop + markOffsetPt, trimLeft, trimTop + markOffsetPt + markLenPt);

      // Top-right corner
      drawMarkLine(trimRight + markOffsetPt, trimTop, trimRight + markOffsetPt + markLenPt, trimTop);
      drawMarkLine(trimRight, trimTop + markOffsetPt, trimRight, trimTop + markOffsetPt + markLenPt);
    }

    if (options.addCenterFoldMarks) {
      const midX = (trimLeft + trimRight) / 2;
      const midY = (trimBottom + trimTop) / 2;
      drawMarkLine(midX, trimBottom - markOffsetPt - markLenPt, midX, trimBottom - markOffsetPt, true);
      drawMarkLine(midX, trimTop + markOffsetPt, midX, trimTop + markOffsetPt + markLenPt, true);
      drawMarkLine(trimLeft - markOffsetPt - markLenPt, midY, trimLeft - markOffsetPt, midY, true);
      drawMarkLine(trimRight + markOffsetPt, midY, trimRight + markOffsetPt + markLenPt, midY, true);
    }

    if (options.addRegistrationTargets) {
      const targetRadius = 4;
      const midX = (trimLeft + trimRight) / 2;
      const midY = (trimBottom + trimTop) / 2;
      const centers = [
        { x: midX - markLenPt * 1.4, y: trimTop + markOffsetPt + markLenPt / 2 },
        { x: midX + markLenPt * 1.4, y: trimBottom - markOffsetPt - markLenPt / 2 },
        { x: trimLeft - markOffsetPt - markLenPt / 2, y: midY + markLenPt * 1.4 },
        { x: trimRight + markOffsetPt + markLenPt / 2, y: midY - markLenPt * 1.4 },
      ];

      for (const c of centers) {
        if (c.x - targetRadius < 2 || c.x + targetRadius > outW - 2) continue;
        if (c.y - targetRadius < 2 || c.y + targetRadius > outH - 2) continue;
        outPage.drawCircle({
          x: c.x,
          y: c.y,
          size: targetRadius,
          borderWidth: lineW,
          borderColor: strokeColor,
        });
        drawMarkLine(c.x - targetRadius * 1.5, c.y, c.x + targetRadius * 1.5, c.y);
        drawMarkLine(c.x, c.y - targetRadius * 1.5, c.x, c.y + targetRadius * 1.5);
      }
    }

    outPage.setTrimBox(trimLeft, trimBottom, Math.max(10, trimRight - trimLeft), Math.max(10, trimTop - trimBottom));
  }

  const bytes = await outDoc.save();
  return {
    bytes,
    pageCount: srcPages.length,
    finalWidthMm,
    finalHeightMm,
    trimWidthMm,
    trimHeightMm,
  };
}
