import { PDFDocument, rgb, degrees } from 'pdf-lib';
import { FileItem } from '../types';
import { mm2pt, pt2mm, embedImageInDoc } from './pdfUtils';

export interface NestingItemInput {
  id: string;
  name: string;
  file?: FileItem;
  previewUrl?: string;
  widthCm: number;
  heightCm: number;
  quantity: number;
  color?: string;
  allowRotation?: boolean;
}

export interface PlacedItem {
  id: string;
  originalId: string;
  name: string;
  file?: FileItem;
  previewUrl?: string;
  xCm: number;
  yCm: number;
  widthCm: number;
  heightCm: number;
  isRotated: boolean;
  color: string;
  itemIndex: number;
}

export interface NestingSheet {
  sheetIndex: number;
  widthCm: number;
  heightCm: number;
  items: PlacedItem[];
  utilizedAreaCm2: number;
  sheetAreaCm2: number;
  utilizationPercent: number;
  wastedAreaCm2: number;
}

export interface NestingResult {
  sheets: NestingSheet[];
  totalItemsPlaced: number;
  totalItemsRequested: number;
  unplacedItems: { id: string; name: string; count: number }[];
  overallUtilizationPercent: number;
  totalSheetAreaCm2: number;
  totalUtilizedAreaCm2: number;
}

interface FreeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const PALETTE = [
  '#0067f4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', 
  '#06b6d4', '#f97316', '#14b8a6', '#6366f1', '#84cc16'
];

/**
 * 2D Guillotine Bin-Packing Algorithm for gang-run nesting.
 */
export function calculateNesting(config: {
  sheetWidthCm: number;
  sheetHeightCm: number;
  marginCm?: number;
  spacingCm?: number;
  allowRotation?: boolean;
  items: NestingItemInput[];
}): NestingResult {
  const {
    sheetWidthCm,
    sheetHeightCm,
    marginCm = 0.5,
    spacingCm = 0.3,
    allowRotation = true,
    items,
  } = config;

  const usableW = Math.max(0, sheetWidthCm - 2 * marginCm);
  const usableH = Math.max(0, sheetHeightCm - 2 * marginCm);

  // Flatten instances
  interface Instance {
    originalId: string;
    name: string;
    file?: FileItem;
    previewUrl?: string;
    widthCm: number;
    heightCm: number;
    color: string;
    allowRotation: boolean;
  }

  const instances: Instance[] = [];
  let colorIdx = 0;

  for (const it of items) {
    if (it.widthCm <= 0 || it.heightCm <= 0 || it.quantity <= 0) continue;
    const color = it.color || PALETTE[colorIdx % PALETTE.length];
    colorIdx++;

    for (let q = 0; q < it.quantity; q++) {
      instances.push({
        originalId: it.id,
        name: it.name,
        file: it.file,
        previewUrl: it.previewUrl,
        widthCm: it.widthCm,
        heightCm: it.heightCm,
        color,
        allowRotation: it.allowRotation !== false && allowRotation,
      });
    }
  }

  // Sort by maximum side length descending, then by area descending (First-Fit Decreasing)
  instances.sort((a, b) => {
    const maxA = Math.max(a.widthCm, a.heightCm);
    const maxB = Math.max(b.widthCm, b.heightCm);
    if (Math.abs(maxA - maxB) > 0.01) return maxB - maxA;
    return (b.widthCm * b.heightCm) - (a.widthCm * a.heightCm);
  });

  const sheets: NestingSheet[] = [];
  const unplaced: Instance[] = [];
  let remainingInstances = [...instances];
  let sheetIdx = 0;

  while (remainingInstances.length > 0 && sheetIdx < 50) {
    sheetIdx++;
    const freeRects: FreeRect[] = [{
      x: marginCm,
      y: marginCm,
      w: usableW,
      h: usableH,
    }];

    const placedOnThisSheet: PlacedItem[] = [];
    const unplacedFromThisSheet: Instance[] = [];

    for (const inst of remainingInstances) {
      const w = inst.widthCm;
      const h = inst.heightCm;

      let bestRectIdx = -1;
      let bestRotated = false;
      let bestShortSideFit = Infinity;
      let bestAreaFit = Infinity;

      // Search best free rectangle
      for (let i = 0; i < freeRects.length; i++) {
        const fr = freeRects[i];

        // Normal orientation
        const neededW = w + spacingCm;
        const neededH = h + spacingCm;

        if (neededW <= fr.w + 0.001 && neededH <= fr.h + 0.001) {
          const leftoverX = fr.w - neededW;
          const leftoverY = fr.h - neededH;
          const shortSideFit = Math.min(leftoverX, leftoverY);
          const areaFit = fr.w * fr.h - neededW * neededH;

          if (shortSideFit < bestShortSideFit || (shortSideFit === bestShortSideFit && areaFit < bestAreaFit)) {
            bestRectIdx = i;
            bestRotated = false;
            bestShortSideFit = shortSideFit;
            bestAreaFit = areaFit;
          }
        }

        // Rotated orientation
        if (inst.allowRotation) {
          const neededRotW = h + spacingCm;
          const neededRotH = w + spacingCm;

          if (neededRotW <= fr.w + 0.001 && neededRotH <= fr.h + 0.001) {
            const leftoverX = fr.w - neededRotW;
            const leftoverY = fr.h - neededRotH;
            const shortSideFit = Math.min(leftoverX, leftoverY);
            const areaFit = fr.w * fr.h - neededRotW * neededRotH;

            if (shortSideFit < bestShortSideFit || (shortSideFit === bestShortSideFit && areaFit < bestAreaFit)) {
              bestRectIdx = i;
              bestRotated = true;
              bestShortSideFit = shortSideFit;
              bestAreaFit = areaFit;
            }
          }
        }
      }

      if (bestRectIdx >= 0) {
        const chosenRect = freeRects[bestRectIdx];
        const finalW = bestRotated ? h : w;
        const finalH = bestRotated ? w : h;

        placedOnThisSheet.push({
          id: Math.random().toString(36).substring(2, 9),
          originalId: inst.originalId,
          name: inst.name,
          file: inst.file,
          previewUrl: inst.previewUrl,
          xCm: chosenRect.x,
          yCm: chosenRect.y,
          widthCm: finalW,
          heightCm: finalH,
          isRotated: bestRotated,
          color: inst.color,
          itemIndex: placedOnThisSheet.length + 1,
        });

        // Split chosen free rectangle using Guillotine split
        const placedWWithGap = finalW + spacingCm;
        const placedHWithGap = finalH + spacingCm;

        const newRectRight: FreeRect = {
          x: chosenRect.x + placedWWithGap,
          y: chosenRect.y,
          w: Math.max(0, chosenRect.w - placedWWithGap),
          h: placedHWithGap,
        };

        const newRectBottom: FreeRect = {
          x: chosenRect.x,
          y: chosenRect.y + placedHWithGap,
          w: chosenRect.w,
          h: Math.max(0, chosenRect.h - placedHWithGap),
        };

        // Remove used rect and add newly created ones
        freeRects.splice(bestRectIdx, 1);
        if (newRectRight.w > 0.1 && newRectRight.h > 0.1) freeRects.push(newRectRight);
        if (newRectBottom.w > 0.1 && newRectBottom.h > 0.1) freeRects.push(newRectBottom);

        // Clean up redundant sub-rectangles
        for (let a = 0; a < freeRects.length; a++) {
          for (let b = a + 1; b < freeRects.length; b++) {
            const rA = freeRects[a];
            const rB = freeRects[b];
            if (rA.x >= rB.x && rA.y >= rB.y && rA.x + rA.w <= rB.x + rB.w && rA.y + rA.h <= rB.y + rB.h) {
              freeRects.splice(a, 1);
              a--;
              break;
            }
          }
        }
      } else {
        unplacedFromThisSheet.push(inst);
      }
    }

    if (placedOnThisSheet.length === 0) {
      // Nothing fit on an empty sheet (item exceeds sheet size)
      unplaced.push(...remainingInstances);
      break;
    }

    const sheetArea = sheetWidthCm * sheetHeightCm;
    const utilizedArea = placedOnThisSheet.reduce((acc, p) => acc + p.widthCm * p.heightCm, 0);
    const utilizationPercent = sheetArea > 0 ? (utilizedArea / sheetArea) * 100 : 0;

    sheets.push({
      sheetIndex: sheetIdx,
      widthCm: sheetWidthCm,
      heightCm: sheetHeightCm,
      items: placedOnThisSheet,
      utilizedAreaCm2: Math.round(utilizedArea * 10) / 10,
      sheetAreaCm2: Math.round(sheetArea * 10) / 10,
      utilizationPercent: Math.round(utilizationPercent * 10) / 10,
      wastedAreaCm2: Math.round((sheetArea - utilizedArea) * 10) / 10,
    });

    remainingInstances = unplacedFromThisSheet;
  }

  // Count unplaced items by id
  const unplacedMap = new Map<string, { id: string; name: string; count: number }>();
  for (const u of unplaced) {
    const existing = unplacedMap.get(u.originalId);
    if (existing) {
      existing.count++;
    } else {
      unplacedMap.set(u.originalId, { id: u.originalId, name: u.name, count: 1 });
    }
  }

  const totalSheetArea = sheets.reduce((acc, s) => acc + s.sheetAreaCm2, 0);
  const totalUtilizedArea = sheets.reduce((acc, s) => acc + s.utilizedAreaCm2, 0);
  const overallUtilizationPercent = totalSheetArea > 0 ? (totalUtilizedArea / totalSheetArea) * 100 : 0;

  return {
    sheets,
    totalItemsPlaced: instances.length - unplaced.length,
    totalItemsRequested: instances.length,
    unplacedItems: Array.from(unplacedMap.values()),
    overallUtilizationPercent: Math.round(overallUtilizationPercent * 10) / 10,
    totalSheetAreaCm2: Math.round(totalSheetArea * 10) / 10,
    totalUtilizedAreaCm2: Math.round(totalUtilizedArea * 10) / 10,
  };
}

/**
 * Generate multi-page print-ready vector PDF for the nested gang-run sheets.
 */
export async function generateNestingPdf(config: {
  result: NestingResult;
  sheetWidthCm: number;
  sheetHeightCm: number;
  jobTitle?: string;
}): Promise<Uint8Array> {
  const { result, sheetWidthCm, sheetHeightCm, jobTitle = 'Aproveitamento Multi-Arquivos' } = config;
  const doc = await PDFDocument.create();

  const cm2pt = (cm: number) => mm2pt(cm * 10);

  const sheetWpt = cm2pt(sheetWidthCm);
  const sheetHpt = cm2pt(sheetHeightCm);

  for (const sheet of result.sheets) {
    const page = doc.addPage([sheetWpt, sheetHpt]);

    // Draw sheet outer printable border
    page.drawRectangle({
      x: cm2pt(0.2),
      y: cm2pt(0.2),
      width: sheetWpt - cm2pt(0.4),
      height: sheetHpt - cm2pt(0.4),
      borderColor: rgb(0.7, 0.75, 0.8),
      borderWidth: 0.5,
      borderDashArray: [3, 3],
    });

    // Draw each placed item
    for (const item of sheet.items) {
      const itemWpt = cm2pt(item.widthCm);
      const itemHpt = cm2pt(item.heightCm);

      // In PDF, Y=0 is at bottom
      const xPt = cm2pt(item.xCm);
      const yPt = sheetHpt - cm2pt(item.yCm) - itemHpt;

      // Draw item artwork if file is present
      if (item.file) {
        try {
          if (item.file.kind === 'pdf') {
            const srcDoc = await PDFDocument.load(item.file.b, { ignoreEncryption: true });
            const srcPage = srcDoc.getPage(0);
            if (srcPage.node.Contents()) {
              const [embeddedPage] = await doc.embedPdf(srcDoc, [0]);

              if (item.isRotated) {
                page.drawPage(embeddedPage, {
                  x: xPt + itemWpt,
                  y: yPt,
                  width: itemHpt,
                  height: itemWpt,
                  rotate: degrees(90),
                });
              } else {
                page.drawPage(embeddedPage, {
                  x: xPt,
                  y: yPt,
                  width: itemWpt,
                  height: itemHpt,
                });
              }
            }
          } else {
            const img = await embedImageInDoc(doc, item.file);
            if (item.isRotated) {
              page.drawImage(img, {
                x: xPt + itemWpt,
                y: yPt,
                width: itemHpt,
                height: itemWpt,
                rotate: degrees(90),
              });
            } else {
              page.drawImage(img, {
                x: xPt,
                y: yPt,
                width: itemWpt,
                height: itemHpt,
              });
            }
          }
        } catch (err) {
          console.warn('Erro ao desenhar imagem no PDF:', err);
        }
      } else {
        // Colored background placeholder
        page.drawRectangle({
          x: xPt,
          y: yPt,
          width: itemWpt,
          height: itemHpt,
          color: rgb(0.95, 0.97, 1),
        });
      }

      // Cut boundary line
      page.drawRectangle({
        x: xPt,
        y: yPt,
        width: itemWpt,
        height: itemHpt,
        borderColor: rgb(0, 0.4, 0.95),
        borderWidth: 0.8,
      });

      // Item label in corner only when rendering blank layout placeholder (never over real artwork)
      if (!item.file) {
        const labelText = `#${item.itemIndex} ${item.name} (${item.widthCm.toFixed(1)} × ${item.heightCm.toFixed(1)} cm)${item.isRotated ? ' [90°]' : ''}`;
        page.drawText(labelText, {
          x: xPt + 4,
          y: yPt + 4,
          size: Math.min(8, Math.max(5, itemHpt * 0.1)),
          color: rgb(0, 0.2, 0.6),
        });
      }
    }
  }

  return await doc.save();
}
