import { PDFDocument, PDFPage, rgb, degrees, PDFImage, PDFEmbeddedPage } from 'pdf-lib';
import jsPDF from 'jspdf';
import { CardItem, CardPlacement, SheetPage, SheetSettings } from '../types/card';
import { renderCroppedCardToCanvas } from './imageProcessing';

export type PdfProgressCallback = (current: number, total: number, message: string) => void;

const MM_TO_PT = 72 / 25.4; // ~2.834645669 pt per mm

/**
 * Maps DPI settings to pixel-per-mm density and compression quality
 */
export function getDpiParams(dpiSetting: number = 300): { dpi: number; pxPerMm: number; quality: number; label: string } {
  switch (dpiSetting) {
    case 72:
      return { dpi: 72, pxPerMm: 72 / 25.4, quality: 0.82, label: '72 DPI (Rascunho / Leve)' };
    case 150:
      return { dpi: 150, pxPerMm: 150 / 25.4, quality: 0.88, label: '150 DPI (Médio / Equilibrado)' };
    case 600:
      return { dpi: 600, pxPerMm: 600 / 25.4, quality: 0.98, label: '600 DPI (Ultra / Fine-Art)' };
    case 300:
    default:
      return { dpi: 300, pxPerMm: 300 / 25.4, quality: 0.94, label: '300 DPI (Gráfica Profissional)' };
  }
}

/**
 * Draws sharp, vector cut marks directly into a pdf-lib PDFPage
 */
function drawVectorCutMarksPdfLib(
  page: PDFPage,
  sheetHeightMm: number,
  x: number,
  y: number,
  w: number,
  h: number,
  settings: SheetSettings
) {
  const len = settings.cutMarkLengthMm || 4;
  const dist = settings.cutMarkDistanceMm || 1.5;
  const thickness = settings.cutMarkThicknessMm || 0.25;
  const thickPt = Math.max(0.2, thickness * MM_TO_PT);
  const markColor = rgb(0.12, 0.12, 0.12);

  const toPtX = (valMm: number) => valMm * MM_TO_PT;
  const toPtY = (valMm: number) => (sheetHeightMm - valMm) * MM_TO_PT;

  // Top-Left corner
  page.drawLine({
    start: { x: toPtX(x - dist), y: toPtY(y) },
    end: { x: toPtX(x - dist - len), y: toPtY(y) },
    thickness: thickPt,
    color: markColor,
  });
  page.drawLine({
    start: { x: toPtX(x), y: toPtY(y - dist) },
    end: { x: toPtX(x), y: toPtY(y - dist - len) },
    thickness: thickPt,
    color: markColor,
  });

  // Top-Right corner
  page.drawLine({
    start: { x: toPtX(x + w + dist), y: toPtY(y) },
    end: { x: toPtX(x + w + dist + len), y: toPtY(y) },
    thickness: thickPt,
    color: markColor,
  });
  page.drawLine({
    start: { x: toPtX(x + w), y: toPtY(y - dist) },
    end: { x: toPtX(x + w), y: toPtY(y - dist - len) },
    thickness: thickPt,
    color: markColor,
  });

  // Bottom-Left corner
  page.drawLine({
    start: { x: toPtX(x - dist), y: toPtY(y + h) },
    end: { x: toPtX(x - dist - len), y: toPtY(y + h) },
    thickness: thickPt,
    color: markColor,
  });
  page.drawLine({
    start: { x: toPtX(x), y: toPtY(y + h + dist) },
    end: { x: toPtX(x), y: toPtY(y + h + dist + len) },
    thickness: thickPt,
    color: markColor,
  });

  // Bottom-Right corner
  page.drawLine({
    start: { x: toPtX(x + w + dist), y: toPtY(y + h) },
    end: { x: toPtX(x + w + dist + len), y: toPtY(y + h) },
    thickness: thickPt,
    color: markColor,
  });
  page.drawLine({
    start: { x: toPtX(x + w), y: toPtY(y + h + dist) },
    end: { x: toPtX(x + w), y: toPtY(y + h + dist + len) },
    thickness: thickPt,
    color: markColor,
  });
}

/**
 * Generates an imposition PDF for printing:
 * - Supports selectable DPI: 72, 150, 300, 600 DPI to optimize file size
 * - Preserves native vector curves/fonts for cards imported from PDF (zero rasterization)
 * - Single-instance image embedding to keep output file compact
 * - Vector cut marks (front only by default)
 */
export async function generatePrintPdf(
  pages: SheetPage[],
  cardsMap: Map<string, CardItem>,
  settings: SheetSettings,
  onProgress?: PdfProgressCallback
): Promise<Blob> {
  if (pages.length === 0) {
    throw new Error('Nenhuma folha para gerar PDF.');
  }

  const dpiParams = getDpiParams(settings.exportDpi || 300);
  const pdfDoc = await PDFDocument.create();

  // Cache for loaded source PDFs to avoid re-parsing the same file multiple times
  const loadedPdfDocs = new Map<ArrayBuffer, PDFDocument>();
  // Cache for embedded vector pages: key = `${cardId}_${pageIndex}`
  const embeddedVectorPages = new Map<string, PDFEmbeddedPage>();
  // Cache for embedded raster images: key = `${cardId}_${widthPx}x${heightPx}_${bleedMm}`
  const embeddedRasterImages = new Map<string, PDFImage>();

  const totalPages = pages.length;

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const page = pages[pageIdx];
    onProgress?.(
      pageIdx + 1,
      totalPages,
      `Compondo folha ${pageIdx + 1} de ${totalPages} (${dpiParams.label})...`
    );

    const sheetWidthPt = page.sheetWidthMm * MM_TO_PT;
    const sheetHeightPt = page.sheetHeightMm * MM_TO_PT;
    const pdfPage = pdfDoc.addPage([sheetWidthPt, sheetHeightPt]);

    // Place each card on the sheet
    for (const placement of page.placements) {
      const card = cardsMap.get(placement.cardId);
      if (!card) continue;

      const bleedMm = page.isBackPage ? 0 : (settings.bleedMm || 0);
      const targetWidthMm = placement.widthMm + 2 * bleedMm;
      const targetHeightMm = placement.heightMm + 2 * bleedMm;
      const leftMm = placement.xMm - bleedMm;
      const topMm = placement.yMm - bleedMm;

      // In PDF point coordinates (origin at bottom-left)
      const xPt = leftMm * MM_TO_PT;
      const yPt = (page.sheetHeightMm - (topMm + targetHeightMm)) * MM_TO_PT;
      const widthPt = targetWidthMm * MM_TO_PT;
      const heightPt = targetHeightMm * MM_TO_PT;

      const placementRotDeg = placement.rotationDeg ?? (placement.rotated ? 90 : 0);
      const totalRotDeg = (((card.rotation || 0) + placementRotDeg) % 360 + 360) % 360;

      // Check if we can keep this card in pure native vector
      const isUncropped =
        card.cropMode === 'none' ||
        (card.cropBox.x === 0 &&
          card.cropBox.y === 0 &&
          card.cropBox.width === 1 &&
          card.cropBox.height === 1);

      const canUseVector =
        settings.preservePdfVectors &&
        card.pdfSource &&
        isUncropped;

      let renderedAsVector = false;

      if (canUseVector && card.pdfSource) {
        try {
          const cacheKey = `${card.id}_${card.pdfSource.pageIndex}_${card.pdfSource.pdfBytes.byteLength}`;
          let embeddedPage = embeddedVectorPages.get(cacheKey);

          if (!embeddedPage) {
            const pdfBytesRef = card.pdfSource.pdfBytes;
            if (pdfBytesRef.byteLength === 0) {
              throw new Error('Buffer do PDF de origem foi destacado (detached). Reimporte o PDF.');
            }
            let srcDoc = loadedPdfDocs.get(pdfBytesRef);
            if (!srcDoc) {
              const safeBytesCopy = pdfBytesRef.slice(0);
              srcDoc = await PDFDocument.load(safeBytesCopy);
              loadedPdfDocs.set(pdfBytesRef, srcDoc);
            }
            const embeddedPages = await pdfDoc.embedPdf(srcDoc, [card.pdfSource.pageIndex]);
            embeddedPage = embeddedPages[0];
            embeddedVectorPages.set(cacheKey, embeddedPage);
          }

          if (embeddedPage) {
            if (totalRotDeg === 90) {
              pdfPage.drawPage(embeddedPage, {
                x: xPt,
                y: yPt + heightPt,
                width: heightPt,
                height: widthPt,
                rotate: degrees(-90),
              });
            } else if (totalRotDeg === 180) {
              pdfPage.drawPage(embeddedPage, {
                x: xPt + widthPt,
                y: yPt + heightPt,
                width: widthPt,
                height: heightPt,
                rotate: degrees(180),
              });
            } else if (totalRotDeg === 270) {
              pdfPage.drawPage(embeddedPage, {
                x: xPt + widthPt,
                y: yPt,
                width: heightPt,
                height: widthPt,
                rotate: degrees(90),
              });
            } else {
              pdfPage.drawPage(embeddedPage, {
                x: xPt,
                y: yPt,
                width: widthPt,
                height: heightPt,
              });
            }
            renderedAsVector = true;
          }
        } catch (vectorErr) {
          console.warn('Fallback para rasterização ao incorporar vetor:', vectorErr);
          renderedAsVector = false;
        }
      }

      // If not rendered as vector, render as high-resolution raster image with selected DPI
      if (!renderedAsVector) {
        try {
          const targetWidthPx = Math.max(16, Math.round(targetWidthMm * dpiParams.pxPerMm));
          const targetHeightPx = Math.max(16, Math.round(targetHeightMm * dpiParams.pxPerMm));

          const rasterCacheKey = `${card.id}_${targetWidthPx}x${targetHeightPx}_${bleedMm}_rot${totalRotDeg}`;
          let embeddedImage = embeddedRasterImages.get(rasterCacheKey);

          if (!embeddedImage) {
            const cardCanvas = await renderCroppedCardToCanvas(
              card,
              targetWidthPx,
              targetHeightPx,
              bleedMm,
              placement.widthMm,
              placement.heightMm,
              placementRotDeg
            );

            const imageBlob = await new Promise<Blob | null>((resolve) =>
              cardCanvas.toBlob(resolve, 'image/jpeg', dpiParams.quality)
            );

            if (imageBlob) {
              const arrayBuffer = await imageBlob.arrayBuffer();
              embeddedImage = await pdfDoc.embedJpg(arrayBuffer);
              embeddedRasterImages.set(rasterCacheKey, embeddedImage);
            }
          }

          if (embeddedImage) {
            pdfPage.drawImage(embeddedImage, {
              x: xPt,
              y: yPt,
              width: widthPt,
              height: heightPt,
            });
          }
        } catch (err) {
          console.error(`Erro ao renderizar carta ${card.name} na folha:`, err);
        }
      }

      // Draw vector cut marks if enabled at exact trim boundaries, but NOT on back pages (duplex rule)
      const shouldDrawCutMarks = settings.cutMarks && (!page.isBackPage || settings.backCutMarks);
      if (shouldDrawCutMarks) {
        drawVectorCutMarksPdfLib(
          pdfPage,
          page.sheetHeightMm,
          placement.xMm,
          placement.yMm,
          placement.widthMm,
          placement.heightMm,
          settings
        );
      }
    }

    // Yield control for browser UI updates
    await new Promise((r) => setTimeout(r, 0));
  }

  onProgress?.(totalPages, totalPages, 'Finalizando compactação e salvando PDF...');
  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

/**
 * Renders a full sheet onto a high-definition Canvas for PNG/JPG export or realistic preview
 */
export async function renderSheetToCanvas(
  page: SheetPage,
  cardsMap: Map<string, CardItem>,
  settings: SheetSettings,
  scale = 2, // 2 = ~150-200 DPI preview/export, 3 = ~300 DPI
  bleedOverlayOpacity = 0 // 0 to 1
): Promise<HTMLCanvasElement> {
  const pxPerMm = (300 / 25.4) * (scale / 3);
  const canvasWidth = Math.round(page.sheetWidthMm * pxPerMm);
  const canvasHeight = Math.round(page.sheetHeightMm * pxPerMm);

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context not available');

  // Fill sheet background (White paper)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Draw subtle margin boundary (soft guide line)
  ctx.save();
  ctx.strokeStyle = 'rgba(200, 200, 200, 0.4)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(
    settings.marginLeftMm * pxPerMm,
    settings.marginTopMm * pxPerMm,
    (page.sheetWidthMm - settings.marginLeftMm - settings.marginRightMm) * pxPerMm,
    (page.sheetHeightMm - settings.marginTopMm - settings.marginBottomMm) * pxPerMm
  );
  ctx.restore();

  // Render cards
  for (const placement of page.placements) {
    const card = cardsMap.get(placement.cardId);
    if (!card) continue;

    const xPx = placement.xMm * pxPerMm;
    const yPx = placement.yMm * pxPerMm;
    const wPx = placement.widthMm * pxPerMm;
    const hPx = placement.heightMm * pxPerMm;
    const isBack = page.isBackPage;
    const bleedMm = isBack ? 0 : (settings.bleedMm || 0);
    const bleedPx = bleedMm * pxPerMm;

    const drawXPx = xPx - bleedPx;
    const drawYPx = yPx - bleedPx;
    const drawWPx = wPx + 2 * bleedPx;
    const drawHPx = hPx + 2 * bleedPx;

    try {
      const placementRotDeg = placement.rotationDeg ?? (placement.rotated ? 90 : 0);
      const cardCanvas = await renderCroppedCardToCanvas(
        card,
        drawWPx,
        drawHPx,
        bleedMm,
        placement.widthMm,
        placement.heightMm,
        placementRotDeg
      );

      ctx.drawImage(cardCanvas, drawXPx, drawYPx, drawWPx, drawHPx);

      // Draw bleed zone inspection overlay if bleedOverlayOpacity > 0
      if (bleedOverlayOpacity > 0 && (bleedMm > 0 || isBack)) {
        ctx.save();

        if (bleedMm > 0) {
          // 1. Semi-transparent magenta wash on the outer bleed area
          ctx.fillStyle = `rgba(236, 72, 153, ${bleedOverlayOpacity * 0.35})`;
          ctx.beginPath();
          ctx.rect(drawXPx, drawYPx, drawWPx, drawHPx);
          ctx.rect(xPx, yPx, wPx, hPx);
          ctx.fill('evenodd');

          // 2. Outer bleed boundary line (dashed magenta)
          ctx.strokeStyle = `rgba(244, 63, 94, ${bleedOverlayOpacity * 0.9})`;
          ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
          ctx.setLineDash([4 * scale, 3 * scale]);
          ctx.strokeRect(drawXPx, drawYPx, drawWPx, drawHPx);

          // 3. Trim boundary line (dashed cyan)
          ctx.strokeStyle = `rgba(6, 182, 212, ${bleedOverlayOpacity * 0.95})`;
          ctx.lineWidth = Math.max(1, 0.3 * pxPerMm);
          ctx.setLineDash([5 * scale, 3 * scale]);
          ctx.strokeRect(xPx, yPx, wPx, hPx);
        } else if (isBack) {
          // On back pages: show the expanded back border
          ctx.strokeStyle = `rgba(244, 63, 94, ${bleedOverlayOpacity * 0.9})`;
          ctx.lineWidth = Math.max(1, 0.25 * pxPerMm);
          ctx.setLineDash([4 * scale, 3 * scale]);
          ctx.strokeRect(xPx, yPx, wPx, hPx);
        }

        ctx.restore();
      }

      // Draw cut marks on canvas if enabled, but NOT on back pages (duplex rule)
      const shouldDrawCutMarks = settings.cutMarks && (!isBack || settings.backCutMarks);
      if (shouldDrawCutMarks) {
        const lenPx = (settings.cutMarkLengthMm || 4) * pxPerMm;
        const distPx = (settings.cutMarkDistanceMm || 1.5) * pxPerMm;
        const thickPx = Math.max(1, (settings.cutMarkThicknessMm || 0.25) * pxPerMm);

        ctx.save();
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = thickPx;

        // Top-Left
        ctx.beginPath();
        ctx.moveTo(xPx - distPx, yPx);
        ctx.lineTo(xPx - distPx - lenPx, yPx);
        ctx.moveTo(xPx, yPx - distPx);
        ctx.lineTo(xPx, yPx - distPx - lenPx);
        ctx.stroke();

        // Top-Right
        ctx.beginPath();
        ctx.moveTo(xPx + wPx + distPx, yPx);
        ctx.lineTo(xPx + wPx + distPx + lenPx, yPx);
        ctx.moveTo(xPx + wPx, yPx - distPx);
        ctx.lineTo(xPx + wPx, yPx - distPx - lenPx);
        ctx.stroke();

        // Bottom-Left
        ctx.beginPath();
        ctx.moveTo(xPx - distPx, yPx + hPx);
        ctx.lineTo(xPx - distPx - lenPx, yPx + hPx);
        ctx.moveTo(xPx, yPx + hPx + distPx);
        ctx.lineTo(xPx, yPx + hPx + distPx + lenPx);
        ctx.stroke();

        // Bottom-Right
        ctx.beginPath();
        ctx.moveTo(xPx + wPx + distPx, yPx + hPx);
        ctx.lineTo(xPx + wPx + distPx + lenPx, yPx + hPx);
        ctx.moveTo(xPx + wPx, yPx + hPx + distPx);
        ctx.lineTo(xPx + wPx, yPx + hPx + distPx + lenPx);
        ctx.stroke();

        ctx.restore();
      }
    } catch (err) {
      console.error('Erro ao renderizar carta na folha:', err);
    }
  }

  return canvas;
}

/**
 * Downloads a Blob as a file with a given filename
 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
