import {
  CardItem,
  CardPlacement,
  DuplexAlignmentStatus,
  ImpositionResult,
  LayoutOptimizationMode,
  SheetPage,
  SheetSettings,
} from '../types/card';

export const PAPER_PRESETS: Record<string, { width: number; height: number; name: string }> = {
  A4: { width: 210, height: 297, name: 'A4 (210 × 297 mm)' },
  A3: { width: 297, height: 420, name: 'A3 (297 × 420 mm)' },
  'A3+': { width: 329, height: 483, name: 'A3+ (329 × 483 mm)' },
  SRA3: { width: 320, height: 450, name: 'SRA3 (320 × 450 mm)' },
  Carta: { width: 215.9, height: 279.4, name: 'Carta / Letter (215.9 × 279.4 mm)' },
  Ofício: { width: 215.9, height: 355.6, name: 'Ofício / Legal (215.9 × 355.6 mm)' },
  Personalizado: { width: 210, height: 297, name: 'Personalizado' },
};

export const CARD_PRESETS: Record<string, { width: number; height: number; name: string }> = {
  poker: { width: 63, height: 88, name: '63 × 88 mm (Padrão Poker / Magic / Pokémon)' },
  japanese: { width: 59, height: 91, name: '59 × 91 mm (Yu-Gi-Oh! / Japonês)' },
  bridge: { width: 57, height: 89, name: '57 × 89 mm (Bridge / American Board Game)' },
  tarot: { width: 70, height: 120, name: '70 × 120 mm (Tarô)' },
  custom: { width: 63, height: 88, name: 'Personalizado' },
};

interface SlotSpec {
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotated: boolean;
  rotationDeg: number;
}

interface LayoutCandidate {
  sheetWidthMm: number;
  sheetHeightMm: number;
  cols: number;
  rows: number;
  slots: SlotSpec[];
  strategy: 'uniform-upright' | 'uniform-rotated' | 'hybrid-guillotine';
  fitOrientation: 'portrait' | 'landscape';
  minEdgeClearanceMm: number;
}

interface GridConfig {
  sheetWidthMm: number;
  sheetHeightMm: number;
  cols: number;
  rows: number;
  cardWidthMm: number;
  cardHeightMm: number;
  rotated: boolean;
  startX: number;
  startY: number;
  yieldPerSheet: number;
  fitOrientation: 'portrait' | 'landscape';
}

function getPaperBaseDimensions(settings: SheetSettings): { width: number; height: number } {
  if (settings.paperSize !== 'Personalizado' && PAPER_PRESETS[settings.paperSize]) {
    return {
      width: PAPER_PRESETS[settings.paperSize].width,
      height: PAPER_PRESETS[settings.paperSize].height,
    };
  }
  return {
    width: settings.paperWidthMm,
    height: settings.paperHeightMm,
  };
}

function getOrientationsToTest(settings: SheetSettings): ('portrait' | 'landscape')[] {
  if (settings.sheetOrientation === 'portrait') return ['portrait'];
  if (settings.sheetOrientation === 'landscape') return ['landscape'];
  return ['portrait', 'landscape'];
}

function createUniformGridSlots(
  originX: number,
  originY: number,
  cols: number,
  rows: number,
  w: number,
  h: number,
  spacing: number,
  rotated: boolean
): SlotSpec[] {
  const slots: SlotSpec[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      slots.push({
        xMm: originX + c * (w + spacing),
        yMm: originY + r * (h + spacing),
        widthMm: w,
        heightMm: h,
        rotated,
        rotationDeg: rotated ? 90 : 0,
      });
    }
  }
  return slots;
}

function finalizeCandidate(
  rawSlots: SlotSpec[],
  sheetW: number,
  sheetH: number,
  cols: number,
  rows: number,
  strategy: 'uniform-upright' | 'uniform-rotated' | 'hybrid-guillotine',
  fitOrientation: 'portrait' | 'landscape',
  settings: SheetSettings
): LayoutCandidate {
  if (rawSlots.length === 0) {
    return {
      sheetWidthMm: sheetW,
      sheetHeightMm: sheetH,
      cols: 0,
      rows: 0,
      slots: [],
      strategy,
      fitOrientation,
      minEdgeClearanceMm: 0,
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of rawSlots) {
    if (s.xMm < minX) minX = s.xMm;
    if (s.yMm < minY) minY = s.yMm;
    if (s.xMm + s.widthMm > maxX) maxX = s.xMm + s.widthMm;
    if (s.yMm + s.heightMm > maxY) maxY = s.yMm + s.heightMm;
  }

  const bboxW = maxX - minX;
  const bboxH = maxY - minY;
  const availW = sheetW - settings.marginLeftMm - settings.marginRightMm;
  const availH = sheetH - settings.marginTopMm - settings.marginBottomMm;

  let shiftX = settings.marginLeftMm - minX;
  let shiftY = settings.marginTopMm - minY;

  if (settings.centerLayout) {
    shiftX = settings.marginLeftMm + Math.max(0, (availW - bboxW) / 2) - minX;
    shiftY = settings.marginTopMm + Math.max(0, (availH - bboxH) / 2) - minY;
  }

  const slots = rawSlots.map((s) => ({
    ...s,
    xMm: Number((s.xMm + shiftX).toFixed(2)),
    yMm: Number((s.yMm + shiftY).toFixed(2)),
  }));

  const finalMinX = minX + shiftX;
  const finalMinY = minY + shiftY;
  const finalMaxX = maxX + shiftX;
  const finalMaxY = maxY + shiftY;
  const minEdgeClearanceMm = Math.min(
    finalMinX,
    sheetW - finalMaxX,
    finalMinY,
    sheetH - finalMaxY
  );

  return {
    sheetWidthMm: sheetW,
    sheetHeightMm: sheetH,
    cols,
    rows,
    slots,
    strategy,
    fitOrientation,
    minEdgeClearanceMm,
  };
}

/**
 * Computes effective spacing taking duplex auto-spacing into account
 */
export function resolveEffectiveSpacing(
  settings: SheetSettings,
  cards: CardItem[] = []
): { effectiveSpacingMm: number; heterogeneousBacks: boolean } {
  const baseSpacing = Math.max(0, settings.spacingMm);
  const playable = cards.filter((c) => !c.isBackOnly);
  const backIds = new Set<string>();
  for (const c of playable) {
    backIds.add(c.backCardId || settings.commonBackCardId || c.id);
  }
  const heterogeneousBacks = backIds.size > 1;

  if (settings.duplexMode && settings.duplexAutoSpacing) {
    const backMargin = Math.max(0, settings.backMarginMm ?? 2);
    if (backMargin > 0) {
      return {
        effectiveSpacingMm: Math.max(baseSpacing, 2 * backMargin),
        heterogeneousBacks,
      };
    }
  }

  return {
    effectiveSpacingMm: baseSpacing,
    heterogeneousBacks,
  };
}

/**
 * Calculates optimal grid configuration (uniform) to maximize cards per sheet
 */
export function calculateBestGrid(settings: SheetSettings, spacingOverride?: number): GridConfig {
  const { width: baseWidth, height: baseHeight } = getPaperBaseDimensions(settings);
  const orientationsToTest = getOrientationsToTest(settings);

  const S = spacingOverride !== undefined ? Math.max(0, spacingOverride) : Math.max(0, settings.spacingMm);
  const cardW = settings.cardWidthMm;
  const cardH = settings.cardHeightMm;

  let bestConfig: GridConfig | null = null;

  for (const paperOri of orientationsToTest) {
    let sheetW = Math.min(baseWidth, baseHeight);
    let sheetH = Math.max(baseWidth, baseHeight);

    if (paperOri === 'landscape') {
      sheetW = Math.max(baseWidth, baseHeight);
      sheetH = Math.min(baseWidth, baseHeight);
    }

    const availW = sheetW - settings.marginLeftMm - settings.marginRightMm;
    const availH = sheetH - settings.marginTopMm - settings.marginBottomMm;

    if (availW <= 0 || availH <= 0) continue;

    // Option A: Upright cards
    const colsA = Math.floor((availW + S) / (cardW + S));
    const rowsA = Math.floor((availH + S) / (cardH + S));
    const yieldA = Math.max(0, colsA) * Math.max(0, rowsA);

    // Option B: Rotated 90° cards
    const colsB = Math.floor((availW + S) / (cardH + S));
    const rowsB = Math.floor((availH + S) / (cardW + S));
    const yieldB = Math.max(0, colsB) * Math.max(0, rowsB);

    const chosenOption: 'A' | 'B' = yieldB > yieldA ? 'B' : 'A';
    const cols = chosenOption === 'A' ? colsA : colsB;
    const rows = chosenOption === 'A' ? rowsA : rowsB;
    const currentCardW = chosenOption === 'A' ? cardW : cardH;
    const currentCardH = chosenOption === 'A' ? cardH : cardW;
    const rotated = chosenOption === 'B';
    const totalYield = cols * rows;

    const gridW = cols > 0 ? cols * currentCardW + (cols - 1) * S : 0;
    const gridH = rows > 0 ? rows * currentCardH + (rows - 1) * S : 0;

    let startX = settings.marginLeftMm;
    let startY = settings.marginTopMm;

    if (settings.centerLayout && cols > 0 && rows > 0) {
      startX = settings.marginLeftMm + Math.max(0, (availW - gridW) / 2);
      startY = settings.marginTopMm + Math.max(0, (availH - gridH) / 2);
    }

    const candidate: GridConfig = {
      sheetWidthMm: sheetW,
      sheetHeightMm: sheetH,
      cols: Math.max(0, cols),
      rows: Math.max(0, rows),
      cardWidthMm: currentCardW,
      cardHeightMm: currentCardH,
      rotated,
      startX,
      startY,
      yieldPerSheet: totalYield,
      fitOrientation: paperOri,
    };

    if (!bestConfig || candidate.yieldPerSheet > bestConfig.yieldPerSheet) {
      bestConfig = candidate;
    }
  }

  if (!bestConfig || bestConfig.yieldPerSheet === 0) {
    const sheetW =
      settings.sheetOrientation === 'landscape'
        ? Math.max(baseWidth, baseHeight)
        : Math.min(baseWidth, baseHeight);
    const sheetH =
      settings.sheetOrientation === 'landscape'
        ? Math.min(baseWidth, baseHeight)
        : Math.max(baseWidth, baseHeight);
    return {
      sheetWidthMm: sheetW,
      sheetHeightMm: sheetH,
      cols: 1,
      rows: 1,
      cardWidthMm: cardW,
      cardHeightMm: cardH,
      rotated: false,
      startX: settings.marginLeftMm,
      startY: settings.marginTopMm,
      yieldPerSheet: 1,
      fitOrientation: settings.sheetOrientation === 'landscape' ? 'landscape' : 'portrait',
    };
  }

  return bestConfig;
}

/**
 * Advanced 2-Zone Guillotine + Uniform Layout Optimizer
 * Evaluates pure upright, pure rotated, vertical-split hybrid, and horizontal-split hybrid
 * across allowed sheet orientations to maximize paper usage while guaranteeing duplex alignment.
 */
function calculateOptimalSheetCandidate(
  settings: SheetSettings,
  effectiveSpacing: number
): { best: LayoutCandidate; baselineGridYield: number } {
  const mode: LayoutOptimizationMode = settings.layoutOptimizationMode || 'duplex-smart';
  const allowHybrid = mode !== 'grid';

  const { width: baseWidth, height: baseHeight } = getPaperBaseDimensions(settings);
  const orientationsToTest = getOrientationsToTest(settings);
  const S = effectiveSpacing;
  const cardW = settings.cardWidthMm;
  const cardH = settings.cardHeightMm;

  const candidates: LayoutCandidate[] = [];
  let baselineGridYield = 0;

  for (const paperOri of orientationsToTest) {
    const sheetW =
      paperOri === 'landscape' ? Math.max(baseWidth, baseHeight) : Math.min(baseWidth, baseHeight);
    const sheetH =
      paperOri === 'landscape' ? Math.min(baseWidth, baseHeight) : Math.max(baseWidth, baseHeight);

    const availW = sheetW - settings.marginLeftMm - settings.marginRightMm;
    const availH = sheetH - settings.marginTopMm - settings.marginBottomMm;
    if (availW <= 0 || availH <= 0) continue;

    // 1. Uniform Upright
    const colsU = Math.max(0, Math.floor((availW + S) / (cardW + S)));
    const rowsU = Math.max(0, Math.floor((availH + S) / (cardH + S)));
    baselineGridYield = Math.max(baselineGridYield, colsU * rowsU);
    if (colsU > 0 && rowsU > 0) {
      candidates.push(
        finalizeCandidate(
          createUniformGridSlots(0, 0, colsU, rowsU, cardW, cardH, S, false),
          sheetW,
          sheetH,
          colsU,
          rowsU,
          'uniform-upright',
          paperOri,
          settings
        )
      );
    }

    // 2. Uniform Rotated 90°
    const colsR = Math.max(0, Math.floor((availW + S) / (cardH + S)));
    const rowsR = Math.max(0, Math.floor((availH + S) / (cardW + S)));
    baselineGridYield = Math.max(baselineGridYield, colsR * rowsR);
    if (colsR > 0 && rowsR > 0) {
      candidates.push(
        finalizeCandidate(
          createUniformGridSlots(0, 0, colsR, rowsR, cardH, cardW, S, true),
          sheetW,
          sheetH,
          colsR,
          rowsR,
          'uniform-rotated',
          paperOri,
          settings
        )
      );
    }

    // 3. Hybrid Guillotine 2-Zone Splits (only meaningful if cardW !== cardH)
    if (allowHybrid && Math.abs(cardW - cardH) > 0.1) {
      const tryZones = (
        pw: number,
        ph: number,
        pRot: boolean,
        sw: number,
        sh: number,
        sRot: boolean,
        maxPCols: number,
        maxPRows: number
      ) => {
        // Vertical split: k columns on left + remaining right strip
        for (let k = 1; k <= maxPCols; k++) {
          const leftW = k * pw + (k - 1) * S;
          const remW = availW - leftW - S;
          const pRows = Math.floor((availH + S) / (ph + S));
          if (pRows <= 0) continue;

          if (remW >= sw) {
            const sCols = Math.floor((remW + S) / (sw + S));
            const sRows = Math.floor((availH + S) / (sh + S));
            if (sCols > 0 && sRows > 0) {
              const primarySlots = createUniformGridSlots(0, 0, k, pRows, pw, ph, S, pRot);
              const secondarySlots = createUniformGridSlots(
                leftW + S,
                0,
                sCols,
                sRows,
                sw,
                sh,
                S,
                sRot
              );
              candidates.push(
                finalizeCandidate(
                  [...primarySlots, ...secondarySlots],
                  sheetW,
                  sheetH,
                  k + sCols,
                  Math.max(pRows, sRows),
                  'hybrid-guillotine',
                  paperOri,
                  settings
                )
              );
            }
          }
        }

        // Horizontal split: m rows on top + remaining bottom strip
        for (let m = 1; m <= maxPRows; m++) {
          const topH = m * ph + (m - 1) * S;
          const remH = availH - topH - S;
          const pCols = Math.floor((availW + S) / (pw + S));
          if (pCols <= 0) continue;

          if (remH >= sh) {
            const sCols = Math.floor((availW + S) / (sw + S));
            const sRows = Math.floor((remH + S) / (sh + S));
            if (sCols > 0 && sRows > 0) {
              const primarySlots = createUniformGridSlots(0, 0, pCols, m, pw, ph, S, pRot);
              const secondarySlots = createUniformGridSlots(
                0,
                topH + S,
                sCols,
                sRows,
                sw,
                sh,
                S,
                sRot
              );
              candidates.push(
                finalizeCandidate(
                  [...primarySlots, ...secondarySlots],
                  sheetW,
                  sheetH,
                  Math.max(pCols, sCols),
                  m + sRows,
                  'hybrid-guillotine',
                  paperOri,
                  settings
                )
              );
            }
          }
        }
      };

      tryZones(cardW, cardH, false, cardH, cardW, true, colsU, rowsU);
      tryZones(cardH, cardW, true, cardW, cardH, false, colsR, rowsR);
    }
  }

  if (candidates.length === 0) {
    const fallbackGrid = calculateBestGrid(settings, S);
    const fallbackSlots = createUniformGridSlots(
      fallbackGrid.startX,
      fallbackGrid.startY,
      1,
      1,
      cardW,
      cardH,
      S,
      false
    );
    return {
      best: {
        sheetWidthMm: fallbackGrid.sheetWidthMm,
        sheetHeightMm: fallbackGrid.sheetHeightMm,
        cols: 1,
        rows: 1,
        slots: fallbackSlots,
        strategy: 'uniform-upright',
        fitOrientation: fallbackGrid.fitOrientation,
        minEdgeClearanceMm: Math.min(
          fallbackGrid.startX,
          fallbackGrid.startY,
          fallbackGrid.sheetWidthMm - fallbackGrid.startX - cardW,
          fallbackGrid.sheetHeightMm - fallbackGrid.startY - cardH
        ),
      },
      baselineGridYield: 1,
    };
  }

  // Score and pick the winning candidate
  candidates.sort((a, b) => {
    // 1. Primary: maximize cards per sheet
    if (b.slots.length !== a.slots.length) {
      return b.slots.length - a.slots.length;
    }
    // 2. Prefer uniform grid over hybrid guillotine on tie (easier straight cuts)
    const aHybrid = a.strategy === 'hybrid-guillotine' ? 1 : 0;
    const bHybrid = b.strategy === 'hybrid-guillotine' ? 1 : 0;
    if (aHybrid !== bHybrid) return aHybrid - bHybrid;

    // 3. In duplex mode, prefer portrait orientation on tie so long-edge = natural horizontal book flip
    if (settings.duplexMode && a.fitOrientation !== b.fitOrientation) {
      return a.fitOrientation === 'portrait' ? -1 : 1;
    }

    // 4. Prefer larger outer safety clearance for duplex back expansion
    if (Math.abs(b.minEdgeClearanceMm - a.minEdgeClearanceMm) > 0.5) {
      return b.minEdgeClearanceMm - a.minEdgeClearanceMm;
    }

    // 5. Prefer upright over rotated on full tie
    if (a.strategy !== b.strategy) {
      return a.strategy === 'uniform-upright' ? -1 : 1;
    }
    return 0;
  });

  return {
    best: candidates[0],
    baselineGridYield: Math.max(1, baselineGridYield),
  };
}

/**
 * Calculates imposition and distributes cards across sheets with duplex alignment optimization
 */
export function calculateImposition(
  cards: CardItem[],
  settings: SheetSettings
): ImpositionResult {
  const { effectiveSpacingMm, heterogeneousBacks } = resolveEffectiveSpacing(settings, cards);
  const { best: layout, baselineGridYield } = calculateOptimalSheetCandidate(
    settings,
    effectiveSpacingMm
  );

  const cardsPerSheet = Math.max(1, layout.slots.length);
  const yieldGainPercent =
    baselineGridYield > 0 && cardsPerSheet > baselineGridYield
      ? Math.round(((cardsPerSheet - baselineGridYield) / baselineGridYield) * 100)
      : 0;

  // Determine physical flip axis & back orientation
  const isLandscapeSheet = layout.sheetWidthMm > layout.sheetHeightMm;
  const flipAxis: 'horizontal' | 'vertical' =
    settings.duplexFlip === 'long-edge'
      ? isLandscapeSheet
        ? 'vertical'
        : 'horizontal'
      : isLandscapeSheet
      ? 'horizontal'
      : 'vertical';

  const rotateBack180 = settings.duplexRotateBack180 ?? true;
  const backMarginMm = settings.duplexMode ? Math.max(0, settings.backMarginMm ?? 2) : 0;
  const overlapMm =
    settings.duplexMode && backMarginMm > 0
      ? Number(Math.max(0, 2 * backMarginMm - effectiveSpacingMm).toFixed(2))
      : 0;

  const isMarginSymmetric =
    Math.abs(settings.marginLeftMm - settings.marginRightMm) < 0.01 &&
    Math.abs(settings.marginTopMm - settings.marginBottomMm) < 0.01;

  const primaryFrontRot = layout.slots[0]?.rotationDeg ?? 0;
  const primaryBackRot =
    flipAxis === 'horizontal'
      ? (360 - primaryFrontRot) % 360
      : rotateBack180
      ? (540 - primaryFrontRot) % 360
      : (360 - primaryFrontRot) % 360;

  if (cards.length === 0) {
    return {
      pages: [],
      totalCardsWithCopies: 0,
      cardsPerSheet,
      totalPagesNeeded: 0,
      paperYieldPercentage: 0,
      effectiveCols: layout.cols,
      effectiveRows: layout.rows,
      fitOrientation: layout.fitOrientation,
      layoutStrategyUsed: layout.strategy,
      baselineGridYield,
      yieldGainPercent,
      duplexAlignmentStatus: settings.duplexMode
        ? {
            flipAxis,
            hasOverlapRisk: overlapMm > 0 && heterogeneousBacks,
            overlapMm,
            edgeMarginWarning: layout.minEdgeClearanceMm < backMarginMm,
            isMarginSymmetric,
            backRotationDeg: primaryBackRot,
            heterogeneousBacks,
            effectiveSpacingMm,
          }
        : undefined,
    };
  }

  // Expand front cards with quantities (exclude cards designated strictly as backs)
  const playableCards = cards.filter((c) => !c.isBackOnly);
  const cardsToPlace = playableCards.length > 0 ? playableCards : cards;

  let expandedList: { card: CardItem; copyIndex: number; effectiveBackId: string }[] = [];
  for (const card of cardsToPlace) {
    const qty = Math.max(1, card.quantity || 1);
    const effectiveBackId = card.backCardId || settings.commonBackCardId || card.id;
    for (let i = 0; i < qty; i++) {
      expandedList.push({ card, copyIndex: i + 1, effectiveBackId });
    }
  }

  // Duplex-Smart Affinity Grouping: group cards sharing the same back adjacent to minimize back bleed conflicts
  const optMode: LayoutOptimizationMode = settings.layoutOptimizationMode || 'duplex-smart';
  if (settings.duplexMode && optMode === 'duplex-smart' && heterogeneousBacks) {
    const groupOrder: string[] = [];
    const groups = new Map<string, typeof expandedList>();
    for (const item of expandedList) {
      if (!groups.has(item.effectiveBackId)) {
        groupOrder.push(item.effectiveBackId);
        groups.set(item.effectiveBackId, []);
      }
      groups.get(item.effectiveBackId)!.push(item);
    }
    expandedList = groupOrder.flatMap((id) => groups.get(id)!);
  }

  const totalCardsWithCopies = expandedList.length;
  const frontSheetsCount = Math.ceil(totalCardsWithCopies / cardsPerSheet);

  const pages: SheetPage[] = [];
  let edgeMarginWarning = false;

  for (let pageIdx = 0; pageIdx < frontSheetsCount; pageIdx++) {
    const pageNumber = settings.duplexMode ? pageIdx * 2 + 1 : pageIdx + 1;
    const pagePlacements: CardPlacement[] = [];
    const startIndex = pageIdx * cardsPerSheet;
    const pageCards = expandedList.slice(startIndex, startIndex + cardsPerSheet);

    for (let slotIdx = 0; slotIdx < pageCards.length; slotIdx++) {
      const item = pageCards[slotIdx];
      const slot = layout.slots[slotIdx];
      if (!slot) continue;

      pagePlacements.push({
        id: `p_${pageNumber}_s${slotIdx}_${item.card.id}_${item.copyIndex}`,
        cardId: item.card.id,
        instanceIndex: item.copyIndex,
        xMm: slot.xMm,
        yMm: slot.yMm,
        widthMm: slot.widthMm,
        heightMm: slot.heightMm,
        rotated: slot.rotated,
        rotationDeg: slot.rotationDeg,
        isBack: false,
      });
    }

    pages.push({
      pageNumber,
      isBackPage: false,
      placements: pagePlacements,
      sheetWidthMm: layout.sheetWidthMm,
      sheetHeightMm: layout.sheetHeightMm,
      columns: layout.cols,
      rows: layout.rows,
      totalCardsOnSheet: pagePlacements.length,
    });

    // Generate exact mirrored back sheet for duplex printing
    if (settings.duplexMode) {
      const backPageNumber = pageNumber + 1;
      const backPlacements: CardPlacement[] = [];

      for (let slotIdx = 0; slotIdx < pagePlacements.length; slotIdx++) {
        const fp = pagePlacements[slotIdx];
        const item = pageCards[slotIdx];
        const frontRot = fp.rotationDeg ?? (fp.rotated ? 90 : 0);

        let backTrimX = fp.xMm;
        let backTrimY = fp.yMm;
        let backRot = 0;

        if (flipAxis === 'horizontal') {
          // Exact X-axis reflection across physical sheet width
          backTrimX = layout.sheetWidthMm - (fp.xMm + fp.widthMm);
          backTrimY = fp.yMm;
          backRot = (360 - frontRot) % 360;
        } else {
          // Exact Y-axis reflection across physical sheet height
          backTrimX = fp.xMm;
          backTrimY = layout.sheetHeightMm - (fp.yMm + fp.heightMm);
          backRot = rotateBack180 ? (540 - frontRot) % 360 : (360 - frontRot) % 360;
        }

        const backX = backTrimX - backMarginMm;
        const backY = backTrimY - backMarginMm;
        const backW = fp.widthMm + 2 * backMarginMm;
        const backH = fp.heightMm + 2 * backMarginMm;

        if (
          backX < -0.05 ||
          backY < -0.05 ||
          backX + backW > layout.sheetWidthMm + 0.05 ||
          backY + backH > layout.sheetHeightMm + 0.05
        ) {
          edgeMarginWarning = true;
        }

        const backId = item.effectiveBackId;

        backPlacements.push({
          id: `p_${backPageNumber}_s${slotIdx}_${backId}_${item.copyIndex}`,
          cardId: backId,
          instanceIndex: item.copyIndex,
          xMm: Number(backX.toFixed(2)),
          yMm: Number(backY.toFixed(2)),
          widthMm: Number(backW.toFixed(2)),
          heightMm: Number(backH.toFixed(2)),
          rotated: backRot === 90 || backRot === 270,
          rotationDeg: backRot,
          isBack: true,
        });
      }

      pages.push({
        pageNumber: backPageNumber,
        isBackPage: true,
        placements: backPlacements,
        sheetWidthMm: layout.sheetWidthMm,
        sheetHeightMm: layout.sheetHeightMm,
        columns: layout.cols,
        rows: layout.rows,
        totalCardsOnSheet: backPlacements.length,
      });
    }
  }

  const singleSheetArea = layout.sheetWidthMm * layout.sheetHeightMm;
  const cardsArea = cardsPerSheet * (settings.cardWidthMm * settings.cardHeightMm);
  const paperYieldPercentage =
    singleSheetArea > 0 ? Math.min(100, Math.round((cardsArea / singleSheetArea) * 100)) : 0;

  return {
    pages,
    totalCardsWithCopies,
    cardsPerSheet,
    totalPagesNeeded: pages.length,
    paperYieldPercentage,
    effectiveCols: layout.cols,
    effectiveRows: layout.rows,
    fitOrientation: layout.fitOrientation,
    layoutStrategyUsed: layout.strategy,
    baselineGridYield,
    yieldGainPercent,
    duplexAlignmentStatus: settings.duplexMode
      ? {
          flipAxis,
          hasOverlapRisk: overlapMm > 0 && heterogeneousBacks,
          overlapMm,
          edgeMarginWarning,
          isMarginSymmetric,
          backRotationDeg: primaryBackRot,
          heterogeneousBacks,
          effectiveSpacingMm,
        }
      : undefined,
  };
}

