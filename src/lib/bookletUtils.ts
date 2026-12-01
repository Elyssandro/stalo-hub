import { 
  PDFDocument, 
  rgb, 
  degrees,
  pushGraphicsState,
  popGraphicsState,
  clip,
  endPath,
  rectangle
} from 'pdf-lib';
import { FileItem, SheetFormat } from '../types';
import { mm2pt, pt2mm, embedImageInDoc, SHEET_SIZES_MM } from './pdfUtils';

export interface BookletPageSpread {
  sheetNumber: number; // 1-indexed
  side: 'frente' | 'verso';
  leftPageNum: number; // 1-indexed, 0 means blank/padded
  rightPageNum: number; // 1-indexed, 0 means blank/padded
}

export interface BookletImpositionPlan {
  totalInputPages: number;
  totalBookletPages: number; // Multiple of 4
  blankPagesAdded: number;
  totalSheets: number;
  spreads: BookletPageSpread[];
}

export function computeBookletPlan(totalInputPages: number): BookletImpositionPlan {
  const totalBookletPages = Math.max(4, Math.ceil(totalInputPages / 4) * 4);
  const blankPagesAdded = totalBookletPages - totalInputPages;
  const totalSheets = totalBookletPages / 4;
  const spreads: BookletPageSpread[] = [];

  for (let s = 0; s < totalSheets; s++) {
    // Sheet front (outside)
    const frontLeft = totalBookletPages - 2 * s;
    const frontRight = 2 * s + 1;
    spreads.push({
      sheetNumber: s + 1,
      side: 'frente',
      leftPageNum: frontLeft <= totalInputPages ? frontLeft : 0,
      rightPageNum: frontRight <= totalInputPages ? frontRight : 0,
    });

    // Sheet back (inside)
    const backLeft = 2 * s + 2;
    const backRight = totalBookletPages - 2 * s - 1;
    spreads.push({
      sheetNumber: s + 1,
      side: 'verso',
      leftPageNum: backLeft <= totalInputPages ? backLeft : 0,
      rightPageNum: backRight <= totalInputPages ? backRight : 0,
    });
  }

  return {
    totalInputPages,
    totalBookletPages,
    blankPagesAdded,
    totalSheets,
    spreads,
  };
}

export interface BookletPageEntry {
  originalFile?: FileItem;
  sourcePdfPageIndex?: number; // 1-indexed page in original PDF
  isBlank?: boolean;
  name?: string;
}

export type BookletSideFilter = 'all' | 'front_only' | 'back_only';
export type BookletInputMode = 'single_pages' | 'split_spreads' | 'already_booklet';

export interface BookletGenerationConfig {
  items?: FileItem[];
  pageEntries?: BookletPageEntry[];
  sheetFormat: SheetFormat; // 'A4' (makes A5 booklet), 'A3' (makes A4 booklet), 'SRA3', 'Carta'
  marginMm?: number; // margin around each half page
  drawFoldLine?: boolean; // central dotted line where stapled
  drawCropMarks?: boolean;
  readingDirection?: 'ltr' | 'rtl'; // ltr = Western (default), rtl = Oriental
  sideFilter?: BookletSideFilter; // 'all' = duplex, 'front_only' = Frentes, 'back_only' = Versos
  inputMode?: BookletInputMode; // 'single_pages' | 'split_spreads' | 'already_booklet'
}

export interface BookletGenerationResult {
  bytes: Uint8Array;
  sheetCount: number;
  totalPagesPadded: number;
  blankPagesAdded: number;
  info: string;
}

export async function generateBookletPdf(
  config: BookletGenerationConfig
): Promise<BookletGenerationResult> {
  const {
    items = [],
    pageEntries,
    sheetFormat,
    marginMm = 3,
    drawFoldLine = true,
    drawCropMarks = true,
    readingDirection = 'ltr',
    sideFilter = 'all',
    inputMode = 'single_pages',
  } = config;

  // Sheet dimensions in points (landscape)
  const [swMm, shMm] = SHEET_SIZES_MM[sheetFormat];
  // Make sheet landscape so 2 vertical pages fit side-by-side
  const sheetWidthMm = Math.max(swMm, shMm);
  const sheetHeightMm = Math.min(swMm, shMm);

  const sheetWidthPt = mm2pt(sheetWidthMm);
  const sheetHeightPt = mm2pt(sheetHeightMm);
  const halfWidthPt = sheetWidthPt / 2;
  const marginPt = mm2pt(marginMm);

  const doc = await PDFDocument.create();

  // Extract all pages from input files into a unified sequence of pages
  interface UnitSource {
    e: any;
    w: number;
    h: number;
    isPdf: boolean;
    half?: 'left' | 'right';
  }

  const sourcePages: (UnitSource | null)[] = [];
  const pdfDocMap = new Map<string, PDFDocument>();

  if (pageEntries && pageEntries.length > 0) {
    for (const entry of pageEntries) {
      if (entry.isBlank || !entry.originalFile) {
        sourcePages.push(null);
        continue;
      }

      if (entry.originalFile.kind === 'pdf') {
        let srcDoc = pdfDocMap.get(entry.originalFile.id);
        if (!srcDoc) {
          srcDoc = await PDFDocument.load(entry.originalFile.b, { ignoreEncryption: true });
          pdfDocMap.set(entry.originalFile.id, srcDoc);
        }
        const pIdx = Math.max(0, Math.min(srcDoc.getPageCount() - 1, (entry.sourcePdfPageIndex || 1) - 1));
        const srcPage = srcDoc.getPage(pIdx);
        if (!srcPage.node.Contents()) {
          sourcePages.push(null);
          if (inputMode === 'split_spreads') sourcePages.push(null);
          continue;
        }
        let embedded;
        try {
          [embedded] = await doc.embedPdf(srcDoc, [pIdx]);
        } catch {
          sourcePages.push(null);
          if (inputMode === 'split_spreads') sourcePages.push(null);
          continue;
        }

        if (inputMode === 'split_spreads') {
          // Split landscape 2-page spread into Left half and Right half
          const halfW = embedded.width / 2;
          sourcePages.push({
            e: embedded,
            w: halfW,
            h: embedded.height,
            isPdf: true,
            half: 'left',
          });
          sourcePages.push({
            e: embedded,
            w: halfW,
            h: embedded.height,
            isPdf: true,
            half: 'right',
          });
        } else {
          sourcePages.push({
            e: embedded,
            w: embedded.width,
            h: embedded.height,
            isPdf: true,
          });
        }
      } else {
        const img = await embedImageInDoc(doc, entry.originalFile);
        if (inputMode === 'split_spreads') {
          const halfW = img.width / 2;
          sourcePages.push({
            e: img,
            w: halfW,
            h: img.height,
            isPdf: false,
            half: 'left',
          });
          sourcePages.push({
            e: img,
            w: halfW,
            h: img.height,
            isPdf: false,
            half: 'right',
          });
        } else {
          sourcePages.push({
            e: img,
            w: img.width,
            h: img.height,
            isPdf: false,
          });
        }
      }
    }
  } else {
    for (const item of items) {
      if (item.kind === 'pdf') {
        const srcDoc = await PDFDocument.load(item.b, { ignoreEncryption: true });
        for (const pIdx of srcDoc.getPageIndices()) {
          const srcPage = srcDoc.getPage(pIdx);
          if (!srcPage.node.Contents()) {
            sourcePages.push(null);
            if (inputMode === 'split_spreads') sourcePages.push(null);
            continue;
          }
          let page;
          try {
            [page] = await doc.embedPdf(srcDoc, [pIdx]);
          } catch {
            sourcePages.push(null);
            if (inputMode === 'split_spreads') sourcePages.push(null);
            continue;
          }
          if (inputMode === 'split_spreads') {
            const halfW = page.width / 2;
            sourcePages.push({
              e: page,
              w: halfW,
              h: page.height,
              isPdf: true,
              half: 'left',
            });
            sourcePages.push({
              e: page,
              w: halfW,
              h: page.height,
              isPdf: true,
              half: 'right',
            });
          } else {
            sourcePages.push({
              e: page,
              w: page.width,
              h: page.height,
              isPdf: true,
            });
          }
        }
      } else {
        const img = await embedImageInDoc(doc, item);
        if (inputMode === 'split_spreads') {
          const halfW = img.width / 2;
          sourcePages.push({
            e: img,
            w: halfW,
            h: img.height,
            isPdf: false,
            half: 'left',
          });
          sourcePages.push({
            e: img,
            w: halfW,
            h: img.height,
            isPdf: false,
            half: 'right',
          });
        } else {
          sourcePages.push({
            e: img,
            w: img.width,
            h: img.height,
            isPdf: false,
          });
        }
      }
    }
  }

  if (sourcePages.length === 0) {
    throw new Error('Nenhuma página válida encontrada para gerar o livreto.');
  }

  // --- SPECIAL CASE: ALREADY_BOOKLET (Each input page is ALREADY a complete sheet/spread) ---
  if (inputMode === 'already_booklet') {
    // Each input page is 1 whole sheet face (never duplicate onto 2 half slots!)
    const targetUnits = sourcePages.filter((_, idx) => {
      const isFront = idx % 2 === 0;
      if (sideFilter === 'front_only') return isFront;
      if (sideFilter === 'back_only') return !isFront;
      return true;
    });

    for (let i = 0; i < targetUnits.length; i++) {
      const unit = targetUnits[i];
      const page = doc.addPage([sheetWidthPt, sheetHeightPt]);
      const sheetNum = Math.floor(i / 2) + 1;
      const isFront = i % 2 === 0;

      if (unit) {
        const availW = sheetWidthPt - 2 * marginPt;
        const availH = sheetHeightPt - 2 * marginPt;
        const scale = Math.min(availW / unit.w, availH / unit.h);
        const renderW = unit.w * scale;
        const renderH = unit.h * scale;
        const posX = (sheetWidthPt - renderW) / 2;
        const posY = (sheetHeightPt - renderH) / 2;

        if (unit.isPdf) {
          page.drawPage(unit.e, { x: posX, y: posY, width: renderW, height: renderH });
        } else {
          page.drawImage(unit.e, { x: posX, y: posY, width: renderW, height: renderH });
        }
      }

      // Central fold line
      if (drawFoldLine) {
        const tickLen = mm2pt(4);
        page.drawLine({
          start: { x: halfWidthPt, y: sheetHeightPt },
          end: { x: halfWidthPt, y: sheetHeightPt - tickLen },
          thickness: 0.4,
          color: rgb(0.6, 0.6, 0.6),
        });
        page.drawLine({
          start: { x: halfWidthPt, y: 0 },
          end: { x: halfWidthPt, y: tickLen },
          thickness: 0.4,
          color: rgb(0.6, 0.6, 0.6),
        });
      }

      // Corner crop marks
      if (drawCropMarks) {
        const markLen = mm2pt(4);
        const markOffset = mm2pt(1.5);
        const drawLine = (x1: number, y1: number, x2: number, y2: number) => {
          page.drawLine({
            start: { x: x1, y: y1 },
            end: { x: x2, y: y2 },
            thickness: 0.4,
            color: rgb(0, 0, 0),
          });
        };
        drawLine(0, sheetHeightPt - markOffset, 0, sheetHeightPt - markOffset - markLen);
        drawLine(markOffset, sheetHeightPt, markOffset + markLen, sheetHeightPt);
        drawLine(sheetWidthPt, sheetHeightPt - markOffset, sheetWidthPt, sheetHeightPt - markOffset - markLen);
        drawLine(sheetWidthPt - markOffset, sheetHeightPt, sheetWidthPt - markOffset - markLen, sheetHeightPt);
        drawLine(0, markOffset, 0, markOffset + markLen);
        drawLine(markOffset, 0, markOffset + markLen, 0);
        drawLine(sheetWidthPt, markOffset, sheetWidthPt, markOffset + markLen);
        drawLine(sheetWidthPt - markOffset, 0, sheetWidthPt - markOffset - markLen, 0);
      }
    }

    const bytes = await doc.save();
    return {
      bytes,
      sheetCount: targetUnits.length,
      totalPagesPadded: sourcePages.length * 2,
      blankPagesAdded: 0,
      info: `${sourcePages.length} lâmina(s) de livreto prontas montadas em ${Math.ceil(targetUnits.length / 2)} folha(s) ${sheetFormat} frente e verso (sem duplicar).`,
    };
  }

  // --- STANDARD IMPOSITION (single_pages or split_spreads) ---
  const plan = computeBookletPlan(sourcePages.length);

  // Filter spreads according to sideFilter (all duplex, front only, or back only)
  const targetSpreads = plan.spreads.filter((s) => {
    if (sideFilter === 'front_only') return s.side === 'frente';
    if (sideFilter === 'back_only') return s.side === 'verso';
    return true;
  });

  // Helper to draw a single booklet page into a designated half-sheet area (EXACTLY 2 pages per sheet face)
  const drawPageIntoSlot = (
    page: any,
    unit: UnitSource | null | undefined,
    slotX: number,
    slotY: number,
    slotW: number,
    slotH: number
  ) => {
    if (!unit) {
      // Blank page (padded)
      return;
    }

    const availW = slotW - 2 * marginPt;
    const availH = slotH - 2 * marginPt;

    const scale = Math.min(availW / unit.w, availH / unit.h);
    const renderW = unit.w * scale;
    const renderH = unit.h * scale;

    const posX = slotX + (slotW - renderW) / 2;
    const posY = slotY + (slotH - renderH) / 2;

    if (unit.half) {
      page.pushOperators(
        pushGraphicsState(),
        rectangle(posX, posY, renderW, renderH),
        clip(),
        endPath()
      );

      if (unit.isPdf) {
        if (unit.half === 'left') {
          page.drawPage(unit.e, {
            x: posX,
            y: posY,
            width: renderW * 2,
            height: renderH,
          });
        } else {
          page.drawPage(unit.e, {
            x: posX - renderW,
            y: posY,
            width: renderW * 2,
            height: renderH,
          });
        }
      } else {
        if (unit.half === 'left') {
          page.drawImage(unit.e, {
            x: posX,
            y: posY,
            width: renderW * 2,
            height: renderH,
          });
        } else {
          page.drawImage(unit.e, {
            x: posX - renderW,
            y: posY,
            width: renderW * 2,
            height: renderH,
          });
        }
      }

      page.pushOperators(popGraphicsState());
      return;
    }

    if (unit.isPdf) {
      page.drawPage(unit.e, {
        x: posX,
        y: posY,
        width: renderW,
        height: renderH,
      });
    } else {
      page.drawImage(unit.e, {
        x: posX,
        y: posY,
        width: renderW,
        height: renderH,
      });
    }
  };

  // Generate each spread (each spread is ONE face of the physical sheet and contains ONLY 2 pages: left and right)
  for (let i = 0; i < targetSpreads.length; i++) {
    const spread = targetSpreads[i];
    const page = doc.addPage([sheetWidthPt, sheetHeightPt]);

    const leftIdx = readingDirection === 'rtl' ? spread.rightPageNum : spread.leftPageNum;
    const rightIdx = readingDirection === 'rtl' ? spread.leftPageNum : spread.rightPageNum;

    const leftUnit = leftIdx > 0 ? sourcePages[leftIdx - 1] : undefined;
    const rightUnit = rightIdx > 0 ? sourcePages[rightIdx - 1] : undefined;

    // Draw left half (Pose 1 of 2)
    drawPageIntoSlot(page, leftUnit, 0, 0, halfWidthPt, sheetHeightPt);

    // Draw right half (Pose 2 of 2)
    drawPageIntoSlot(page, rightUnit, halfWidthPt, 0, halfWidthPt, sheetHeightPt);

    // Central fold line (linha de vinco/grampo onde a folha é dobrada ao meio)
    if (drawFoldLine) {
      const tickLen = mm2pt(4);
      // Top tick
      page.drawLine({
        start: { x: halfWidthPt, y: sheetHeightPt },
        end: { x: halfWidthPt, y: sheetHeightPt - tickLen },
        thickness: 0.4,
        color: rgb(0.6, 0.6, 0.6),
      });
      // Bottom tick
      page.drawLine({
        start: { x: halfWidthPt, y: 0 },
        end: { x: halfWidthPt, y: tickLen },
        thickness: 0.4,
        color: rgb(0.6, 0.6, 0.6),
      });
    }

    // Corner crop marks
    if (drawCropMarks) {
      const markLen = mm2pt(4);
      const markOffset = mm2pt(1.5);
      const drawLine = (x1: number, y1: number, x2: number, y2: number) => {
        page.drawLine({
          start: { x: x1, y: y1 },
          end: { x: x2, y: y2 },
          thickness: 0.4,
          color: rgb(0, 0, 0),
        });
      };

      // Top-left
      drawLine(0, sheetHeightPt - markOffset, 0, sheetHeightPt - markOffset - markLen);
      drawLine(markOffset, sheetHeightPt, markOffset + markLen, sheetHeightPt);

      // Top-right
      drawLine(sheetWidthPt, sheetHeightPt - markOffset, sheetWidthPt, sheetHeightPt - markOffset - markLen);
      drawLine(sheetWidthPt - markOffset, sheetHeightPt, sheetWidthPt - markOffset - markLen, sheetHeightPt);

      // Bottom-left
      drawLine(0, markOffset, 0, markOffset + markLen);
      drawLine(markOffset, 0, markOffset + markLen, 0);

      // Bottom-right
      drawLine(sheetWidthPt, markOffset, sheetWidthPt, markOffset + markLen);
      drawLine(sheetWidthPt - markOffset, 0, sheetWidthPt - markOffset - markLen, 0);
    }
  }

  const bytes = await doc.save();
  const targetSubName = sheetFormat === 'A4' ? 'A5' : sheetFormat === 'A3' ? 'A4' : 'Livreto';
  const filterDesc = sideFilter === 'front_only' ? ' (Somente Frentes)' : sideFilter === 'back_only' ? ' (Somente Versos)' : ' (Frente e Verso Intercalados)';
  const modeDesc = inputMode === 'split_spreads' ? ' • Lâminas abertas divididas ao meio' : '';
  const info = `${sourcePages.length} página(s) montada(s) em ${plan.totalSheets} folha(s) física(s) ${sheetFormat}${filterDesc}${modeDesc}. Cada face da folha tem exatamente 2 páginas (formato final após dobra: ${targetSubName}).`;

  return {
    bytes,
    sheetCount: targetSpreads.length,
    totalPagesPadded: plan.totalBookletPages,
    blankPagesAdded: plan.blankPagesAdded,
    info,
  };
}
