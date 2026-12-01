export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

export interface CmykColor {
  c: number;
  m: number;
  y: number;
  k: number;
}

export interface ColorSwatch {
  hex: string;
  rgb: RgbColor;
  hsl: HslColor;
  cmyk: CmykColor;
  label: string;
  sharePercent?: number;
}

export type HarmonyType =
  | 'complementar'
  | 'analoga'
  | 'triade'
  | 'monocromatica'
  | 'tetrade';

export interface ImageProportionPreset {
  id: string;
  name: string;
  ratioLabel: string;
  widthPx: number;
  heightPx: number;
  usage: string;
}

export const IMAGE_PROPORTION_PRESETS: ImageProportionPreset[] = [
  { id: '1_1', name: 'Quadrado (1:1)', ratioLabel: '1:1', widthPx: 1080, heightPx: 1080, usage: 'Feed / Avatares' },
  { id: '4_5', name: 'Retrato Feed (4:5)', ratioLabel: '4:5', widthPx: 1080, heightPx: 1350, usage: 'Redes Sociais' },
  { id: '16_9', name: 'Widescreen (16:9)', ratioLabel: '16:9', widthPx: 1920, heightPx: 1080, usage: 'Capas / YouTube / Slides' },
  { id: '9_16', name: 'Vertical Stories (9:16)', ratioLabel: '9:16', widthPx: 1080, heightPx: 1920, usage: 'Stories / Reels / Telas' },
  { id: 'a4_150', name: 'A4 Digital (150 DPI)', ratioLabel: '1:1.41', widthPx: 1240, heightPx: 1754, usage: 'Documentos / Cartazes' },
  { id: 'card_300', name: 'Cartão 9×5 cm (300 DPI)', ratioLabel: '9:5', widthPx: 1063, heightPx: 591, usage: 'Pré-impressão' },
];

export function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

export function normalizeHex(hex: string): string {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return (
      '#' +
      clean
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase()
    );
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean.toUpperCase()}`;
  }
  return '#2563EB';
}

export function hexToRgb(hex: string): RgbColor {
  const norm = normalizeHex(hex).slice(1);
  return {
    r: parseInt(norm.slice(0, 2), 16),
    g: parseInt(norm.slice(2, 4), 16),
    b: parseInt(norm.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  return (
    '#' +
    [clampByte(r), clampByte(g), clampByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = ((gn - bn) / d) % 6;
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) {
    rp = c;
    gp = x;
  } else if (hn < 120) {
    rp = x;
    gp = c;
  } else if (hn < 180) {
    gp = c;
    bp = x;
  } else if (hn < 240) {
    gp = x;
    bp = c;
  } else if (hn < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  return {
    r: clampByte((rp + m) * 255),
    g: clampByte((gp + m) * 255),
    b: clampByte((bp + m) * 255),
  };
}

export function rgbToCmykApprox({ r, g, b }: RgbColor): CmykColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 0.999) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const c = (1 - rn - k) / (1 - k);
  const m = (1 - gn - k) / (1 - k);
  const y = (1 - bn - k) / (1 - k);
  return {
    c: Math.round(c * 100),
    m: Math.round(m * 100),
    y: Math.round(y * 100),
    k: Math.round(k * 100),
  };
}

export function buildColorSwatch(hex: string, label: string, sharePercent?: number): ColorSwatch {
  const norm = normalizeHex(hex);
  const rgb = hexToRgb(norm);
  return {
    hex: norm,
    rgb,
    hsl: rgbToHsl(rgb),
    cmyk: rgbToCmykApprox(rgb),
    label,
    sharePercent,
  };
}

export function generateColorHarmony(baseHex: string, harmony: HarmonyType): ColorSwatch[] {
  const baseRgb = hexToRgb(baseHex);
  const baseHsl = rgbToHsl(baseRgb);

  const makeFromHsl = (h: number, s: number, l: number, label: string): ColorSwatch => {
    const rgb = hslToRgb({ h, s, l });
    return buildColorSwatch(rgbToHex(rgb), label);
  };

  switch (harmony) {
    case 'complementar':
      return [
        makeFromHsl(baseHsl.h, baseHsl.s, Math.min(92, baseHsl.l + 20), 'Base Clara'),
        buildColorSwatch(baseHex, 'Cor Base'),
        makeFromHsl(baseHsl.h, baseHsl.s, Math.max(12, baseHsl.l - 18), 'Base Escura'),
        makeFromHsl((baseHsl.h + 180) % 360, baseHsl.s, baseHsl.l, 'Complementar'),
        makeFromHsl((baseHsl.h + 180) % 360, Math.max(18, baseHsl.s - 20), Math.min(90, baseHsl.l + 18), 'Complementar Suave'),
      ];
    case 'analoga':
      return [
        makeFromHsl((baseHsl.h + 315) % 360, baseHsl.s, baseHsl.l, 'Análoga −45°'),
        makeFromHsl((baseHsl.h + 338) % 360, baseHsl.s, baseHsl.l, 'Análoga −22°'),
        buildColorSwatch(baseHex, 'Cor Base'),
        makeFromHsl((baseHsl.h + 22) % 360, baseHsl.s, baseHsl.l, 'Análoga +22°'),
        makeFromHsl((baseHsl.h + 45) % 360, baseHsl.s, baseHsl.l, 'Análoga +45°'),
      ];
    case 'triade':
      return [
        buildColorSwatch(baseHex, 'Cor Base'),
        makeFromHsl(baseHsl.h, Math.max(20, baseHsl.s - 15), Math.min(90, baseHsl.l + 22), 'Apoio Claro'),
        makeFromHsl((baseHsl.h + 120) % 360, baseHsl.s, baseHsl.l, 'Tríade +120°'),
        makeFromHsl((baseHsl.h + 240) % 360, baseHsl.s, baseHsl.l, 'Tríade +240°'),
        makeFromHsl((baseHsl.h + 240) % 360, baseHsl.s, Math.max(14, baseHsl.l - 16), 'Contraste Escuro'),
      ];
    case 'tetrade':
      return [
        buildColorSwatch(baseHex, 'Cor Base'),
        makeFromHsl((baseHsl.h + 90) % 360, baseHsl.s, baseHsl.l, 'Tétrade +90°'),
        makeFromHsl((baseHsl.h + 180) % 360, baseHsl.s, baseHsl.l, 'Tétrade +180°'),
        makeFromHsl((baseHsl.h + 270) % 360, baseHsl.s, baseHsl.l, 'Tétrade +270°'),
        makeFromHsl(baseHsl.h, 12, 92, 'Neutro de Equilíbrio'),
      ];
    case 'monocromatica':
    default:
      return [
        makeFromHsl(baseHsl.h, Math.max(12, baseHsl.s - 15), 88, 'Tom 100'),
        makeFromHsl(baseHsl.h, baseHsl.s, 68, 'Tom 300'),
        buildColorSwatch(baseHex, 'Cor Base'),
        makeFromHsl(baseHsl.h, baseHsl.s, Math.max(18, baseHsl.l - 18), 'Tom 700'),
        makeFromHsl(baseHsl.h, Math.min(100, baseHsl.s + 5), 14, 'Tom 900'),
      ];
  }
}

export function quantizePixelsToPalette(
  rgbaPixels: Uint8ClampedArray,
  maxColors = 6
): ColorSwatch[] {
  const buckets = new Map<
    string,
    { rSum: number; gSum: number; bSum: number; count: number }
  >();
  let totalVisible = 0;

  // Step through pixels (stride 4 bytes per pixel; sample every 2nd pixel if large)
  const pixelCount = Math.floor(rgbaPixels.length / 4);
  const step = pixelCount > 40000 ? 4 : 1;

  for (let i = 0; i < pixelCount; i += step) {
    const idx = i * 4;
    const a = rgbaPixels[idx + 3];
    if (a < 32) continue;

    const r = rgbaPixels[idx];
    const g = rgbaPixels[idx + 1];
    const b = rgbaPixels[idx + 2];

    // Quantize to 24-level buckets per channel (10-unit steps ~ 255/24)
    const rq = Math.floor(r / 24);
    const gq = Math.floor(g / 24);
    const bq = Math.floor(b / 24);
    const key = `${rq}_${gq}_${bq}`;

    const entry = buckets.get(key) || { rSum: 0, gSum: 0, bSum: 0, count: 0 };
    entry.rSum += r;
    entry.gSum += g;
    entry.bSum += b;
    entry.count += 1;
    buckets.set(key, entry);
    totalVisible += 1;
  }

  if (totalVisible === 0) return [];

  // Sort buckets by population descending and merge very close colors
  const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count);
  const picked: Array<{ r: number; g: number; b: number; count: number }> = [];

  for (const b of sorted) {
    const avgR = Math.round(b.rSum / b.count);
    const avgG = Math.round(b.gSum / b.count);
    const avgB = Math.round(b.bSum / b.count);

    const tooClose = picked.some((p) => {
      const dist = Math.sqrt(
        (p.r - avgR) ** 2 + (p.g - avgG) ** 2 + (p.b - avgB) ** 2
      );
      return dist < 42;
    });

    if (!tooClose) {
      picked.push({ r: avgR, g: avgG, b: avgB, count: b.count });
    }
    if (picked.length >= maxColors) break;
  }

  return picked.map((p, idx) =>
    buildColorSwatch(
      rgbToHex({ r: p.r, g: p.g, b: p.b }),
      `Cor #${idx + 1}`,
      Number(((p.count / totalVisible) * 100).toFixed(1))
    )
  );
}

export interface GradientStop {
  color: string;
  position: number; // 0..100
}

export function buildCssGradient(
  type: 'linear' | 'radial',
  angleDeg: number,
  stops: GradientStop[]
): string {
  const ordered = [...stops].sort((a, b) => a.position - b.position);
  const stopStr = ordered
    .map((s) => `${normalizeHex(s.color)} ${Math.max(0, Math.min(100, s.position))}%`)
    .join(', ');
  if (type === 'radial') {
    return `radial-gradient(circle at center, ${stopStr})`;
  }
  return `linear-gradient(${Math.round(angleDeg)}deg, ${stopStr})`;
}

export async function renderGradientToPngBlob(options: {
  width: number;
  height: number;
  type: 'linear' | 'radial';
  angleDeg: number;
  stops: GradientStop[];
}): Promise<Blob> {
  const w = Math.max(32, Math.min(4096, Math.round(options.width)));
  const h = Math.max(32, Math.min(4096, Math.round(options.height)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D não disponível.');

  const ordered = [...options.stops].sort((a, b) => a.position - b.position);
  let grad: CanvasGradient;

  if (options.type === 'radial') {
    const r = Math.max(w, h) * 0.65;
    grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, r);
  } else {
    const rad = ((options.angleDeg - 90) * Math.PI) / 180;
    const halfDiag = Math.sqrt(w * w + h * h) / 2;
    const cx = w / 2;
    const cy = h / 2;
    const x0 = cx - Math.cos(rad) * halfDiag;
    const y0 = cy - Math.sin(rad) * halfDiag;
    const x1 = cx + Math.cos(rad) * halfDiag;
    const y1 = cy + Math.sin(rad) * halfDiag;
    grad = ctx.createLinearGradient(x0, y0, x1, y1);
  }

  for (const s of ordered) {
    grad.addColorStop(Math.max(0, Math.min(1, s.position / 100)), normalizeHex(s.color));
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Falha ao exportar PNG.'))),
      'image/png'
    );
  });
}
