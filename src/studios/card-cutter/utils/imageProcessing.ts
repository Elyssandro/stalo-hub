import { AutoCropStrategy, CardOrientation, CropBox, CardItem } from '../types/card';

export interface CardBoundsAnalysis {
  cropBox: CropBox;
  cardBox: CropBox;
  artworkBox: CropBox | null;
  hasBackground: boolean;
  hasCardBorder: boolean;
  borderThicknessPct: number;
  confidence: number; // 0 to 100
  strategyUsed: AutoCropStrategy;
  edgeStrength: number;
}

export interface AutoCropOptions {
  strategy?: AutoCropStrategy;
  targetAspectRatio?: number;
}

/**
 * Loads an image from a Blob URL into an HTMLImageElement
 */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(new Error('Falha ao carregar imagem: ' + e));
    img.src = url;
  });
}

/**
 * Creates an optimized thumbnail and extracts original dimensions
 */
export async function createThumbnail(
  fileOrBlob: Blob,
  maxDimension = 480
): Promise<{ thumbnailUrl: string; width: number; height: number }> {
  const objectUrl = URL.createObjectURL(fileOrBlob);
  try {
    const img = await loadImage(objectUrl);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;

    // Calculate scaled dimensions
    let thumbWidth = width;
    let thumbHeight = height;

    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        thumbWidth = maxDimension;
        thumbHeight = Math.round((height / width) * maxDimension);
      } else {
        thumbHeight = maxDimension;
        thumbWidth = Math.round((width / height) * maxDimension);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, thumbWidth);
    canvas.height = Math.max(1, thumbHeight);
    const ctx = canvas.getContext('2d', { alpha: true });

    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(img, 0, 0, thumbWidth, thumbHeight);
    }

    const thumbBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.85);
    });

    const thumbnailUrl = thumbBlob ? URL.createObjectURL(thumbBlob) : objectUrl;

    return {
      thumbnailUrl,
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Detects card orientation based on aspect ratio
 */
export function detectCardOrientation(width: number, height: number): CardOrientation {
  const ratio = width / height;
  if (ratio > 1.05) return 'horizontal';
  if (ratio < 0.95) return 'vertical';
  return 'square';
}

/**
 * Smart automatic category detection from file name
 */
export function detectCardCategory(fileName: string): string {
  // Strip extension
  const cleanName = fileName.replace(/\.[^/.]+$/, '').trim();

  // Pattern 1: Brackets or parentheses e.g. "[Sobrevivente] John" or "(Caça) Arco"
  const bracketMatch = cleanName.match(/^[\[\(\{]([^\]\)\}]+)[\]\)\}][\s\-_]*(.*)/);
  if (bracketMatch && bracketMatch[1].trim().length > 1) {
    return capitalize(bracketMatch[1].trim());
  }

  // Pattern 2: Hyphen or underscore prefix e.g. "Sobrevivente - Joao" or "Caça_Armadilha"
  const delimiterMatch = cleanName.match(/^([A-Za-zÀ-ÿ0-9\s]+?)\s*[-_–]\s*(.+)/);
  if (delimiterMatch && delimiterMatch[1].trim().length >= 3 && isNaN(Number(delimiterMatch[1].trim()))) {
    return capitalize(delimiterMatch[1].trim());
  }

  // Pattern 3: Common board/card game keywords in Portuguese and English
  const keywords = [
    'Sobrevivente',
    'Sobrevivência',
    'Caça',
    'Local',
    'Personalidade',
    'Mutação I',
    'Mutação II',
    'Mutação',
    'Santuário',
    'Exploração',
    'Bônus',
    'Criatura',
    'Monstro',
    'Feitiço',
    'Magia',
    'Equipamento',
    'Item',
    'Terreno',
    'Evento',
    'Habilidade',
    'Lendária',
    'Hero',
    'Spell',
    'Creature',
    'Trap',
    'Relic',
    'Artifact',
  ];

  for (const kw of keywords) {
    const regex = new RegExp(`\\b${kw}\\b`, 'i');
    if (regex.test(cleanName)) {
      return kw;
    }
  }

  return 'Geral';
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function medianOf(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function perceptualColorDist(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  // Weighted Euclidean distance in sRGB (human luminance perception)
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(
    (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db
  );
}

/**
 * Intelligent 3-Zone Computer Vision Card Analyzer:
 * Differentiates between:
 *  1) Outer Background (scanner bed, table, transparent margin, excess bleed)
 *  2) Card Printed Frame / Border (uniform outer frame with rounded or square corners)
 *  3) Inner Artwork & Text Elements (high-frequency content & visual details)
 *
 * Uses robust median/MAD background modeling, 2D Sobel gradient edge detection,
 * directional edge projections, and visual element protection so cuts are accurate
 * without clipping important artwork.
 */
export async function analyzeCardImage(
  imageOrUrl: HTMLImageElement | string,
  options: AutoCropOptions = {}
): Promise<CardBoundsAnalysis> {
  const strategy: AutoCropStrategy = options.strategy || 'smart-card';
  const defaultBox: CropBox = { x: 0, y: 0, width: 1, height: 1 };
  const fallbackResult: CardBoundsAnalysis = {
    cropBox: defaultBox,
    cardBox: defaultBox,
    artworkBox: null,
    hasBackground: false,
    hasCardBorder: false,
    borderThicknessPct: 0,
    confidence: 0,
    strategyUsed: strategy,
    edgeStrength: 0,
  };

  try {
    const img = typeof imageOrUrl === 'string' ? await loadImage(imageOrUrl) : imageOrUrl;
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return fallbackResult;

    // Downscale longest dimension to ~400px for crisp, fast (<15ms) Sobel & variance analysis
    const maxDim = 400;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const w = Math.max(48, Math.round(natW * scale));
    const h = Math.max(48, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return fallbackResult;

    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;

    // 1. Precompute luminance map & 2D Sobel directional gradients (Gx, Gy)
    const totalPixels = w * h;
    const luma = new Float32Array(totalPixels);
    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      luma[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
    }

    const gxMap = new Float32Array(totalPixels);
    const gyMap = new Float32Array(totalPixels);
    const edgeMag = new Float32Array(totalPixels);

    for (let y = 1; y < h - 1; y++) {
      const rowOff = y * w;
      for (let x = 1; x < w - 1; x++) {
        const tl = luma[(y - 1) * w + (x - 1)];
        const tc = luma[(y - 1) * w + x];
        const tr = luma[(y - 1) * w + (x + 1)];
        const ml = luma[rowOff + (x - 1)];
        const mr = luma[rowOff + (x + 1)];
        const bl = luma[(y + 1) * w + (x - 1)];
        const bc = luma[(y + 1) * w + x];
        const br = luma[(y + 1) * w + (x + 1)];

        const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const idx = rowOff + x;
        gxMap[idx] = Math.abs(gx);
        gyMap[idx] = Math.abs(gy);
        edgeMag[idx] = Math.sqrt(gx * gx + gy * gy);
      }
    }

    // 2. Robust Outer Perimeter Background Modeling (median + MAD across 3px perimeter ring)
    const bgR: number[] = [];
    const bgG: number[] = [];
    const bgB: number[] = [];
    const bgA: number[] = [];

    const ring = 2;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const onOuterRing = x < ring || x >= w - ring || y < ring || y >= h - ring;
        if (!onOuterRing) continue;
        // Stride sampling for speed
        if ((x + y) % 2 !== 0) continue;
        const idx = (y * w + x) * 4;
        bgR.push(data[idx]);
        bgG.push(data[idx + 1]);
        bgB.push(data[idx + 2]);
        bgA.push(data[idx + 3]);
      }
    }

    const medR = medianOf(bgR);
    const medG = medianOf(bgG);
    const medB = medianOf(bgB);
    const medA = medianOf(bgA);
    const isTransparentBg = medA < 40;

    // Calculate MAD (Median Absolute Deviation) of perimeter color distance
    const bgDists: number[] = [];
    for (let i = 0; i < bgR.length; i++) {
      if (isTransparentBg) {
        bgDists.push(bgA[i]);
      } else {
        bgDists.push(perceptualColorDist(bgR[i], bgG[i], bgB[i], medR, medG, medB));
      }
    }
    const madBg = medianOf(bgDists);
    // Count fraction of outer perimeter that matches the dominant background model
    const adaptiveBgTol = isTransparentBg ? 50 : clamp(28 + madBg * 2.2, 32, 95);
    const outerMatches = bgDists.filter((d) => d <= adaptiveBgTol).length;
    const perimeterUniformity = bgDists.length > 0 ? outerMatches / bgDists.length : 0;

    // 3. Build Row & Column Profiles (central 70% span ignores rounded corners & edge shadows)
    const xStart = Math.floor(w * 0.15);
    const xEnd = Math.ceil(w * 0.85);
    const yStart = Math.floor(h * 0.15);
    const yEnd = Math.ceil(h * 0.85);

    const rowBgMatch = new Float32Array(h);
    const rowGyMean = new Float32Array(h);
    const rowDetail = new Float32Array(h);

    for (let y = 0; y < h; y++) {
      let matchCount = 0;
      let gySum = 0;
      let gxSum = 0;
      let count = 0;
      for (let x = xStart; x < xEnd; x++) {
        const pIdx = y * w + x;
        const cIdx = pIdx * 4;
        const matches = isTransparentBg
          ? data[cIdx + 3] < 50
          : data[cIdx + 3] >= 50 &&
            perceptualColorDist(data[cIdx], data[cIdx + 1], data[cIdx + 2], medR, medG, medB) <=
              adaptiveBgTol;
        if (matches) matchCount++;
        gySum += gyMap[pIdx];
        gxSum += gxMap[pIdx];
        count++;
      }
      rowBgMatch[y] = count > 0 ? matchCount / count : 0;
      rowGyMean[y] = count > 0 ? gySum / count : 0;
      rowDetail[y] = count > 0 ? (gxSum + gySum) / (2 * count) : 0;
    }

    const colBgMatch = new Float32Array(w);
    const colGxMean = new Float32Array(w);
    const colDetail = new Float32Array(w);

    for (let x = 0; x < w; x++) {
      let matchCount = 0;
      let gxSum = 0;
      let gySum = 0;
      let count = 0;
      for (let y = yStart; y < yEnd; y++) {
        const pIdx = y * w + x;
        const cIdx = pIdx * 4;
        const matches = isTransparentBg
          ? data[cIdx + 3] < 50
          : data[cIdx + 3] >= 50 &&
            perceptualColorDist(data[cIdx], data[cIdx + 1], data[cIdx + 2], medR, medG, medB) <=
              adaptiveBgTol;
        if (matches) matchCount++;
        gxSum += gxMap[pIdx];
        gySum += gyMap[pIdx];
        count++;
      }
      colBgMatch[x] = count > 0 ? matchCount / count : 0;
      colGxMean[x] = count > 0 ? gxSum / count : 0;
      colDetail[x] = count > 0 ? (gxSum + gySum) / (2 * count) : 0;
    }

    // 4. Locate Outer Card Boundaries (Background vs. Card)
    const findOuterEdge = (
      bgMatchArr: Float32Array,
      edgeArr: Float32Array,
      detailArr: Float32Array,
      length: number,
      fromStart: boolean
    ): { pos: number; edgeScore: number; foundBg: boolean } => {
      const maxScan = Math.floor(length * 0.35);
      // Confirm the very outer slice actually looks like background
      let outerBgCount = 0;
      for (let k = 0; k < 3; k++) {
        const idx = fromStart ? k : length - 1 - k;
        if (bgMatchArr[idx] > 0.65) outerBgCount++;
      }
      if (outerBgCount < 2 && perimeterUniformity < 0.72) {
        return { pos: fromStart ? 0 : length - 1, edgeScore: 0, foundBg: false };
      }

      let transitionIdx = fromStart ? 0 : length - 1;
      let foundTransition = false;

      for (let step = 1; step < maxScan; step++) {
        const i = fromStart ? step : length - 1 - step;
        // Look for sustained departure from background (>= 4 consecutive lines)
        let interiorNonBg = 0;
        let maxLocalEdge = 0;
        for (let look = 0; look < 5; look++) {
          const j = fromStart ? i + look : i - look;
          if (j < 0 || j >= length) break;
          if (bgMatchArr[j] < 0.72) interiorNonBg++;
          if (edgeArr[j] > maxLocalEdge) maxLocalEdge = edgeArr[j];
        }

        if (bgMatchArr[i] < 0.78 && interiorNonBg >= 4) {
          transitionIdx = i;
          foundTransition = true;
          break;
        }
      }

      if (!foundTransition) {
        return { pos: fromStart ? 0 : length - 1, edgeScore: 0, foundBg: false };
      }

      // Snap to strongest Sobel directional edge peak within +-4px window
      let bestSnap = transitionIdx;
      let bestEdgeVal = edgeArr[transitionIdx];
      for (let d = -4; d <= 4; d++) {
        const cand = transitionIdx + d;
        if (cand < 1 || cand >= length - 1) continue;
        // Prefer edge peak that still separates background from non-background
        if (edgeArr[cand] > bestEdgeVal * 1.08 && bgMatchArr[cand] < 0.88) {
          bestEdgeVal = edgeArr[cand];
          bestSnap = cand;
        }
      }

      // Visual Element Safety Guard: ensure we don't clip high-detail elements just outside bestSnap
      let safePos = bestSnap;
      for (let guard = 1; guard <= 4; guard++) {
        const outsideIdx = fromStart ? safePos - 1 : safePos + 1;
        if (outsideIdx < 0 || outsideIdx >= length) break;
        if (detailArr[outsideIdx] > 35 && bgMatchArr[outsideIdx] < 0.6) {
          safePos = outsideIdx;
        } else {
          break;
        }
      }

      // Small breathing pad (0.4%) for soft/anti-aliased borders
      const padPx = bestEdgeVal > 60 ? 1 : Math.max(1, Math.round(length * 0.004));
      safePos = fromStart ? Math.max(0, safePos - padPx) : Math.min(length - 1, safePos + padPx);

      return { pos: safePos, edgeScore: bestEdgeVal, foundBg: true };
    };

    const topRes = findOuterEdge(rowBgMatch, rowGyMean, rowDetail, h, true);
    const botRes = findOuterEdge(rowBgMatch, rowGyMean, rowDetail, h, false);
    const leftRes = findOuterEdge(colBgMatch, colGxMean, colDetail, w, true);
    const rightRes = findOuterEdge(colBgMatch, colGxMean, colDetail, w, false);

    let cardLeft = leftRes.foundBg ? leftRes.pos : 0;
    let cardRight = rightRes.foundBg ? rightRes.pos : w - 1;
    let cardTop = topRes.foundBg ? topRes.pos : 0;
    let cardBottom = botRes.foundBg ? botRes.pos : h - 1;

    // Validate outer card bounds sanity (must be >= 50% of image on each axis)
    const rawWFrac = (cardRight - cardLeft + 1) / w;
    const rawHFrac = (cardBottom - cardTop + 1) / h;
    let hasBackground =
      (topRes.foundBg || botRes.foundBg || leftRes.foundBg || rightRes.foundBg) &&
      rawWFrac >= 0.5 &&
      rawHFrac >= 0.5 &&
      (rawWFrac < 0.985 || rawHFrac < 0.985);

    if (!hasBackground) {
      cardLeft = 0;
      cardRight = w - 1;
      cardTop = 0;
      cardBottom = h - 1;
    }

    const cardBox: CropBox = {
      x: cardLeft / w,
      y: cardTop / h,
      width: clamp((cardRight - cardLeft + 1) / w, 0.1, 1 - cardLeft / w),
      height: clamp((cardBottom - cardTop + 1) / h, 0.1, 1 - cardTop / h),
    };

    // 5. Inner Border vs. Artwork Segmentation (inside cardBox)
    // Sample a strip 2.5% inside cardBox along all 4 sides to characterize printed border color
    const cw = cardRight - cardLeft + 1;
    const ch = cardBottom - cardTop + 1;
    const insetX = Math.max(2, Math.round(cw * 0.025));
    const insetY = Math.max(2, Math.round(ch * 0.025));

    const borderR: number[] = [];
    const borderG: number[] = [];
    const borderB: number[] = [];

    const sampleStrip = (sx: number, sy: number) => {
      const x = clamp(sx, 0, w - 1);
      const y = clamp(sy, 0, h - 1);
      const idx = (y * w + x) * 4;
      if (data[idx + 3] > 180) {
        borderR.push(data[idx]);
        borderG.push(data[idx + 1]);
        borderB.push(data[idx + 2]);
      }
    };

    for (let x = cardLeft + Math.round(cw * 0.2); x <= cardRight - Math.round(cw * 0.2); x += 2) {
      sampleStrip(x, cardTop + insetY);
      sampleStrip(x, cardBottom - insetY);
    }
    for (let y = cardTop + Math.round(ch * 0.2); y <= cardBottom - Math.round(ch * 0.2); y += 2) {
      sampleStrip(cardLeft + insetX, y);
      sampleStrip(cardRight - insetX, y);
    }

    let artworkBox: CropBox | null = null;
    let hasCardBorder = false;
    let borderThicknessPct = 0;

    if (borderR.length >= 16) {
      const bMedR = medianOf(borderR);
      const bMedG = medianOf(borderG);
      const bMedB = medianOf(borderB);

      const bDists = borderR.map((_, i) =>
        perceptualColorDist(borderR[i], borderG[i], borderB[i], bMedR, bMedG, bMedB)
      );
      const bMad = medianOf(bDists);
      const borderUniformity =
        bDists.filter((d) => d <= clamp(35 + bMad * 2, 35, 90)).length / bDists.length;

      // Only treat as a distinct uniform card border if border perimeter is reasonably uniform
      if (borderUniformity >= 0.72) {
        const bTol = clamp(32 + bMad * 2.2, 32, 85);

        const traceInnerArtworkEdge = (axis: 'top' | 'bottom' | 'left' | 'right'): number => {
          const isHoriz = axis === 'top' || axis === 'bottom';
          const spanLen = isHoriz ? ch : cw;
          const maxBorderDepth = Math.floor(spanLen * 0.16);
          const minBorderDepth = Math.max(2, Math.floor(spanLen * 0.015));

          for (let depth = minBorderDepth; depth <= maxBorderDepth; depth++) {
            const coord =
              axis === 'top'
                ? cardTop + depth
                : axis === 'bottom'
                ? cardBottom - depth
                : axis === 'left'
                ? cardLeft + depth
                : cardRight - depth;

            let nonBorder = 0;
            let edgeSum = 0;
            let samples = 0;

            if (isHoriz) {
              for (let x = cardLeft + Math.round(cw * 0.18); x <= cardRight - Math.round(cw * 0.18); x += 2) {
                const pIdx = coord * w + x;
                const cIdx = pIdx * 4;
                const dist = perceptualColorDist(
                  data[cIdx],
                  data[cIdx + 1],
                  data[cIdx + 2],
                  bMedR,
                  bMedG,
                  bMedB
                );
                if (dist > bTol) nonBorder++;
                edgeSum += gyMap[pIdx];
                samples++;
              }
            } else {
              for (let y = cardTop + Math.round(ch * 0.18); y <= cardBottom - Math.round(ch * 0.18); y += 2) {
                const pIdx = y * w + coord;
                const cIdx = pIdx * 4;
                const dist = perceptualColorDist(
                  data[cIdx],
                  data[cIdx + 1],
                  data[cIdx + 2],
                  bMedR,
                  bMedG,
                  bMedB
                );
                if (dist > bTol) nonBorder++;
                edgeSum += gxMap[pIdx];
                samples++;
              }
            }

            const nonBorderFrac = samples > 0 ? nonBorder / samples : 0;
            const meanEdge = samples > 0 ? edgeSum / samples : 0;

            // Artwork begins where color diverges from border OR crisp frame line appears
            if (nonBorderFrac > 0.28 || (nonBorderFrac > 0.12 && meanEdge > 45)) {
              return coord;
            }
          }
          return axis === 'top'
            ? cardTop
            : axis === 'bottom'
            ? cardBottom
            : axis === 'left'
            ? cardLeft
            : cardRight;
        };

        const artTop = traceInnerArtworkEdge('top');
        const artBottom = traceInnerArtworkEdge('bottom');
        const artLeft = traceInnerArtworkEdge('left');
        const artRight = traceInnerArtworkEdge('right');

        const artWFrac = (artRight - artLeft + 1) / cw;
        const artHFrac = (artBottom - artTop + 1) / ch;

        // Confirm border actually exists on >= 3 sides and artwork occupies 68%-96% of card
        const sidesWithBorder = [
          artTop - cardTop > 2,
          cardBottom - artBottom > 2,
          artLeft - cardLeft > 2,
          cardRight - artRight > 2,
        ].filter(Boolean).length;

        if (
          sidesWithBorder >= 3 &&
          artWFrac >= 0.68 &&
          artHFrac >= 0.68 &&
          (artWFrac < 0.96 || artHFrac < 0.96)
        ) {
          hasCardBorder = true;
          const avgBorderX = ((artLeft - cardLeft) + (cardRight - artRight)) / (2 * cw);
          const avgBorderY = ((artTop - cardTop) + (cardBottom - artBottom)) / (2 * ch);
          borderThicknessPct = Number((((avgBorderX + avgBorderY) / 2) * 100).toFixed(1));

          artworkBox = {
            x: artLeft / w,
            y: artTop / h,
            width: clamp((artRight - artLeft + 1) / w, 0.1, 1 - artLeft / w),
            height: clamp((artBottom - artTop + 1) / h, 0.1, 1 - artTop / h),
          };
        }
      }
    }

    // 6. Select Final CropBox according to chosen AutoCropStrategy
    let finalBox: CropBox = { ...cardBox };

    if (strategy === 'artwork-only' && artworkBox) {
      finalBox = { ...artworkBox };
    } else if (strategy === 'aspect-safe' && options.targetAspectRatio && options.targetAspectRatio > 0) {
      // Fit cropBox to exact physical card aspect ratio without clipping inner content
      const imgAspect = natW / natH;
      const boxPhysicalAspect = (cardBox.width * imgAspect) / cardBox.height;
      const target = options.targetAspectRatio;

      if (Math.abs(boxPhysicalAspect - target) > 0.015) {
        const cx = cardBox.x + cardBox.width / 2;
        const cy = cardBox.y + cardBox.height / 2;
        let newW = cardBox.width;
        let newH = cardBox.height;

        if (boxPhysicalAspect > target) {
          // Currently wider than target: expand height if background exists, else trim width evenly
          const neededH = (newW * imgAspect) / target;
          if (neededH <= 1) {
            newH = neededH;
          } else {
            newH = Math.min(1, cardBox.height);
            newW = (newH * target) / imgAspect;
          }
        } else {
          // Currently taller than target: expand width if possible, else adjust height
          const neededW = (newH * target) / imgAspect;
          if (neededW <= 1) {
            newW = neededW;
          } else {
            newW = Math.min(1, cardBox.width);
            newH = (newW * imgAspect) / target;
          }
        }

        const nx = clamp(cx - newW / 2, 0, Math.max(0, 1 - newW));
        const ny = clamp(cy - newH / 2, 0, Math.max(0, 1 - newH));
        finalBox = {
          x: nx,
          y: ny,
          width: clamp(newW, 0.1, 1 - nx),
          height: clamp(newH, 0.1, 1 - ny),
        };
      }
    }

    const avgEdgeScore = Math.round(
      (topRes.edgeScore + botRes.edgeScore + leftRes.edgeScore + rightRes.edgeScore) / 4
    );
    const detectedEdgesCount = [
      topRes.foundBg,
      botRes.foundBg,
      leftRes.foundBg,
      rightRes.foundBg,
    ].filter(Boolean).length;

    let confidence = 0;
    if (hasBackground) {
      confidence = Math.round(
        clamp(45 + detectedEdgesCount * 10 + Math.min(20, avgEdgeScore / 8), 50, 99)
      );
    } else if (hasCardBorder) {
      confidence = 86;
    } else {
      confidence = Math.round(clamp(perimeterUniformity * 40 + 35, 35, 75));
    }

    return {
      cropBox: finalBox,
      cardBox,
      artworkBox,
      hasBackground,
      hasCardBorder,
      borderThicknessPct,
      confidence,
      strategyUsed: strategy,
      edgeStrength: avgEdgeScore,
    };
  } catch (err) {
    console.error('Error during intelligent auto-crop analysis:', err);
    return fallbackResult;
  }
}

/**
 * Automatic edge detection to find card boundaries and eliminate scanner/outer margins.
 * Uses 2D Sobel edge detection + background/border/artwork differentiation.
 */
export async function autoDetectCardBounds(
  imageOrUrl: HTMLImageElement | string,
  options: AutoCropOptions = {}
): Promise<CropBox> {
  const analysis = await analyzeCardImage(imageOrUrl, options);
  return analysis.cropBox;
}

/**
 * Renders a card's cropped & rotated image onto a high-definition canvas
 * Supports both card-level rotation (card.rotation) and sheet-placement rotation (placementRotationDeg).
 */
export async function renderCroppedCardToCanvas(
  card: CardItem,
  targetWidthPx: number,
  targetHeightPx: number,
  bleedExtraMm = 0,
  cardWidthMm = 63,
  cardHeightMm = 88,
  placementRotationDeg = 0
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(targetWidthPx));
  canvas.height = Math.max(1, Math.round(targetHeightPx));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  // Load high-resolution original image
  const img = await loadImage(card.originalUrl);

  const crop = card.cropMode === 'none' ? { x: 0, y: 0, width: 1, height: 1 } : card.cropBox;

  // Combined rotation (user card rotation + imposition placement rotation)
  const rot = (((card.rotation || 0) + (placementRotationDeg || 0)) % 360 + 360) % 360;
  const swapsAxes = rot === 90 || rot === 270;

  // Source pixel coordinates
  let sx = crop.x * img.naturalWidth;
  let sy = crop.y * img.naturalHeight;
  let sw = crop.width * img.naturalWidth;
  let sh = crop.height * img.naturalHeight;

  // If bleed is requested and crop was applied, expand crop outwards to capture extra background if available
  if (bleedExtraMm > 0 && card.cropMode !== 'none') {
    const logicalSourceWidthMm = swapsAxes ? cardHeightMm : cardWidthMm;
    const logicalSourceHeightMm = swapsAxes ? cardWidthMm : cardHeightMm;

    const bleedRatioX = (bleedExtraMm / Math.max(1, logicalSourceWidthMm)) * crop.width;
    const bleedRatioY = (bleedExtraMm / Math.max(1, logicalSourceHeightMm)) * crop.height;

    const expandedX = Math.max(0, crop.x - bleedRatioX);
    const expandedY = Math.max(0, crop.y - bleedRatioY);
    const expandedRight = Math.min(1, crop.x + crop.width + bleedRatioX);
    const expandedBottom = Math.min(1, crop.y + crop.height + bleedRatioY);

    sx = expandedX * img.naturalWidth;
    sy = expandedY * img.naturalHeight;
    sw = Math.max(1, (expandedRight - expandedX) * img.naturalWidth);
    sh = Math.max(1, (expandedBottom - expandedY) * img.naturalHeight);
  }

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (rot !== 0) {
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rot * Math.PI) / 180);
    if (swapsAxes) {
      ctx.drawImage(
        img,
        sx,
        sy,
        sw,
        sh,
        -canvas.height / 2,
        -canvas.width / 2,
        canvas.height,
        canvas.width
      );
    } else {
      ctx.drawImage(
        img,
        sx,
        sy,
        sw,
        sh,
        -canvas.width / 2,
        -canvas.height / 2,
        canvas.width,
        canvas.height
      );
    }
  } else {
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  }

  ctx.restore();
  return canvas;
}
