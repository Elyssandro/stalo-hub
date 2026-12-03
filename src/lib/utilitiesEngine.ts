import QRCode from 'qrcode';

// 1. Safe Recursive-Descent Math Expression Evaluator (no eval / Function)
export function evaluateMathExpression(expr: string): number {
  const sanitized = expr
    .replace(/,/g, '.')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '');

  if (!sanitized) throw new Error('Expressão vazia.');
  if (!/^[0-9+\-*/%^().a-zA-Z]+$/.test(sanitized)) {
    throw new Error('Caracteres inválidos na expressão.');
  }

  let pos = 0;

  const peek = () => sanitized[pos] || '';
  const consume = () => sanitized[pos++] || '';

  const parseExpression = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') val *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Divisão por zero.');
        val /= right;
      } else {
        if (right === 0) throw new Error('Divisão por zero.');
        val %= right;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Parêntese não fechado.');
      return val;
    }

    if (/[a-zA-Z]/.test(peek())) {
      let ident = '';
      while (/[a-zA-Z]/.test(peek())) ident += consume();
      const lower = ident.toLowerCase();
      if (lower === 'pi') return Math.PI;
      if (lower === 'e') return Math.E;

      if (consume() !== '(') {
        throw new Error(`Função desconhecida: ${ident}`);
      }
      const arg = parseExpression();
      if (consume() !== ')') throw new Error('Parêntese de função não fechado.');

      switch (lower) {
        case 'sqrt':
          if (arg < 0) throw new Error('Raiz quadrada de número negativo.');
          return Math.sqrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'log':
          if (arg <= 0) throw new Error('Logaritmo requer valor > 0.');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Logaritmo natural requer valor > 0.');
          return Math.log(arg);
        default:
          throw new Error(`Função não suportada: ${ident}`);
      }
    }

    let numStr = '';
    let hasDot = false;
    while (/[0-9.]/.test(peek())) {
      const ch = consume();
      if (ch === '.') {
        if (hasDot) throw new Error('Número malformado.');
        hasDot = true;
      }
      numStr += ch;
    }

    if (!numStr) throw new Error(`Token inesperado próximo a "${peek()}"`);
    const parsed = Number(numStr);
    if (!Number.isFinite(parsed)) throw new Error('Resultado numérico inválido.');
    return parsed;
  };

  const result = parseExpression();
  if (pos < sanitized.length) {
    throw new Error(`Símbolo inesperado: "${sanitized.slice(pos)}"`);
  }
  return result;
}

// 2. Unit Converter
export type UnitCategoryId =
  | 'comprimento'
  | 'massa'
  | 'temperatura'
  | 'armazenamento'
  | 'tempo';

export interface UnitSpec {
  id: string;
  label: string;
  toBaseFactor: number; // ignored for temperatura
}

export const UNIT_CATEGORIES: Record<
  UnitCategoryId,
  { label: string; units: UnitSpec[] }
> = {
  comprimento: {
    label: 'Comprimento',
    units: [
      { id: 'mm', label: 'Milímetros (mm)', toBaseFactor: 0.001 },
      { id: 'cm', label: 'Centímetros (cm)', toBaseFactor: 0.01 },
      { id: 'm', label: 'Metros (m)', toBaseFactor: 1 },
      { id: 'km', label: 'Quilômetros (km)', toBaseFactor: 1000 },
      { id: 'in', label: 'Polegadas (in)', toBaseFactor: 0.0254 },
      { id: 'ft', label: 'Pés (ft)', toBaseFactor: 0.3048 },
    ],
  },
  massa: {
    label: 'Peso / Massa',
    units: [
      { id: 'mg', label: 'Miligramas (mg)', toBaseFactor: 0.000001 },
      { id: 'g', label: 'Gramas (g)', toBaseFactor: 0.001 },
      { id: 'kg', label: 'Quilogramas (kg)', toBaseFactor: 1 },
      { id: 't', label: 'Toneladas (t)', toBaseFactor: 1000 },
      { id: 'oz', label: 'Onças (oz)', toBaseFactor: 0.028349523125 },
      { id: 'lb', label: 'Libras (lb)', toBaseFactor: 0.45359237 },
    ],
  },
  temperatura: {
    label: 'Temperatura',
    units: [
      { id: 'C', label: 'Celsius (°C)', toBaseFactor: 1 },
      { id: 'F', label: 'Fahrenheit (°F)', toBaseFactor: 1 },
      { id: 'K', label: 'Kelvin (K)', toBaseFactor: 1 },
    ],
  },
  armazenamento: {
    label: 'Armazenamento Digital',
    units: [
      { id: 'B', label: 'Bytes (B)', toBaseFactor: 1 },
      { id: 'KB', label: 'Kilobytes (KB - 1024)', toBaseFactor: 1024 },
      { id: 'MB', label: 'Megabytes (MB - 1024²)', toBaseFactor: 1024 ** 2 },
      { id: 'GB', label: 'Gigabytes (GB - 1024³)', toBaseFactor: 1024 ** 3 },
      { id: 'TB', label: 'Terabytes (TB - 1024⁴)', toBaseFactor: 1024 ** 4 },
    ],
  },
  tempo: {
    label: 'Tempo',
    units: [
      { id: 's', label: 'Segundos (s)', toBaseFactor: 1 },
      { id: 'min', label: 'Minutos (min)', toBaseFactor: 60 },
      { id: 'h', label: 'Horas (h)', toBaseFactor: 3600 },
      { id: 'd', label: 'Dias (d)', toBaseFactor: 86400 },
    ],
  },
};

export function convertUnitValue(
  value: number,
  category: UnitCategoryId,
  fromId: string,
  toId: string
): number {
  if (!Number.isFinite(value)) return 0;
  if (fromId === toId) return value;

  if (category === 'temperatura') {
    let celsius = value;
    if (fromId === 'F') celsius = ((value - 32) * 5) / 9;
    else if (fromId === 'K') celsius = value - 273.15;

    if (toId === 'C') return celsius;
    if (toId === 'F') return (celsius * 9) / 5 + 32;
    return celsius + 273.15;
  }

  const list = UNIT_CATEGORIES[category].units;
  const from = list.find((u) => u.id === fromId);
  const to = list.find((u) => u.id === toId);
  if (!from || !to) return value;

  const baseVal = value * from.toBaseFactor;
  return baseVal / to.toBaseFactor;
}

// 3. Percentage Calculator
export type PercentageMode = 'of' | 'change' | 'adjust' | 'rule3';

export function calculatePercentageMode(
  mode: PercentageMode,
  a: number,
  b: number,
  c = 0
): { value: number; secondaryLabel?: string; formula: string } {
  if (mode === 'of') {
    const val = (a / 100) * b;
    return {
      value: val,
      formula: `${a}% de ${b} = (${a} / 100) × ${b} = ${val.toFixed(4)}`,
    };
  }
  if (mode === 'change') {
    if (a === 0) {
      return {
        value: 0,
        formula: 'Valor inicial igual a 0 não permite divisão percentual.',
      };
    }
    const diff = b - a;
    const pct = (diff / Math.abs(a)) * 100;
    return {
      value: pct,
      secondaryLabel: `Diferença absoluta: ${diff >= 0 ? '+' : ''}${diff.toFixed(2)}`,
      formula: `Variação = ((${b} − ${a}) / |${a}|) × 100 = ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`,
    };
  }
  if (mode === 'adjust') {
    const withIncrease = a * (1 + b / 100);
    const withDiscount = a * (1 - b / 100);
    return {
      value: withIncrease,
      secondaryLabel: `Com desconto (−${b}%): ${withDiscount.toFixed(2)}`,
      formula: `Acréscimo: ${a} × (1 + ${b}/100) = ${withIncrease.toFixed(2)} | Desconto: ${a} × (1 − ${b}/100) = ${withDiscount.toFixed(2)}`,
    };
  }
  // rule3: A -> B ; C -> X  => X = (B * C) / A
  if (a === 0) {
    return { value: 0, formula: 'O termo A não pode ser zero na Regra de 3.' };
  }
  const x = (b * c) / a;
  return {
    value: x,
    formula: `Se ${a} está para ${b}, então ${c} está para X = (${b} × ${c}) / ${a} = ${x.toFixed(4)}`,
  };
}

// 4. Geometry Area Calculator
export type GeometryShape = 'retangulo' | 'circulo' | 'triangulo' | 'trapezio';

export function calculateGeometryArea(
  shape: GeometryShape,
  dims: { a: number; b?: number; c?: number; unit: 'mm' | 'cm' | 'm' }
): { areaUnitSq: number; areaM2: number; perimeterUnit: number; formula: string } {
  const factorToM = dims.unit === 'm' ? 1 : dims.unit === 'cm' ? 0.01 : 0.001;
  const a = Math.max(0, dims.a);
  const b = Math.max(0, dims.b ?? 0);
  const c = Math.max(0, dims.c ?? 0);

  let areaUnitSq = 0;
  let perimeterUnit = 0;
  let formula = '';

  if (shape === 'retangulo') {
    areaUnitSq = a * b;
    perimeterUnit = 2 * (a + b);
    formula = `Área = ${a} × ${b} = ${areaUnitSq.toFixed(2)} ${dims.unit}²`;
  } else if (shape === 'circulo') {
    // a = raio
    areaUnitSq = Math.PI * a * a;
    perimeterUnit = 2 * Math.PI * a;
    formula = `Área = π × ${a}² = ${areaUnitSq.toFixed(2)} ${dims.unit}²`;
  } else if (shape === 'triangulo') {
    // a = base, b = altura
    areaUnitSq = (a * b) / 2;
    perimeterUnit = a + b + Math.sqrt(a * a + b * b);
    formula = `Área = (${a} × ${b}) / 2 = ${areaUnitSq.toFixed(2)} ${dims.unit}²`;
  } else {
    // trapezio: a = base maior, b = base menor, c = altura
    areaUnitSq = ((a + b) * c) / 2;
    perimeterUnit = a + b + 2 * c;
    formula = `Área = ((${a} + ${b}) × ${c}) / 2 = ${areaUnitSq.toFixed(2)} ${dims.unit}²`;
  }

  const areaM2 = areaUnitSq * factorToM * factorToM;
  return { areaUnitSq, areaM2, perimeterUnit, formula };
}

// 5. Volume & Packaging Cubage Calculator
export function calculateVolumeAndCubage(params: {
  shape: 'caixa' | 'cilindro';
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  radiusCm: number;
  quantity: number;
  cubicFactorKgPerM3: number;
}): {
  unitVolumeCm3: number;
  unitVolumeLiters: number;
  totalVolumeM3: number;
  totalCubicWeightKg: number;
  formula: string;
} {
  const qty = Math.max(1, Math.round(params.quantity));
  const factor = Math.max(1, params.cubicFactorKgPerM3);

  let unitCm3 = 0;
  let formula = '';

  if (params.shape === 'caixa') {
    const l = Math.max(0, params.lengthCm);
    const w = Math.max(0, params.widthCm);
    const h = Math.max(0, params.heightCm);
    unitCm3 = l * w * h;
    formula = `Volume unitário = ${l} × ${w} × ${h} = ${unitCm3.toFixed(1)} cm³`;
  } else {
    const r = Math.max(0, params.radiusCm);
    const h = Math.max(0, params.heightCm);
    unitCm3 = Math.PI * r * r * h;
    formula = `Volume cilindro = π × ${r}² × ${h} = ${unitCm3.toFixed(1)} cm³`;
  }

  const unitVolumeLiters = unitCm3 / 1000;
  const totalVolumeM3 = (unitCm3 * qty) / 1_000_000;
  const totalCubicWeightKg = totalVolumeM3 * factor;

  return {
    unitVolumeCm3: unitCm3,
    unitVolumeLiters,
    totalVolumeM3,
    totalCubicWeightKg,
    formula,
  };
}

// 6. Real QR Code Vector SVG & PNG Generator with Central Logo Support
export async function generateQrCodeAssets(
  payload: string,
  options: {
    darkColor: string;
    lightColor: string;
    errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
    margin: number;
    widthPx?: number;
    logoDataUrl?: string | null;
  }
): Promise<{ svgString: string; pngDataUrl: string }> {
  const text = payload.trim();
  if (!text) {
    throw new Error('Informe o texto, link ou configuração para gerar o QR Code.');
  }

  const ecc = options.logoDataUrl && (options.errorCorrectionLevel === 'L' || options.errorCorrectionLevel === 'M')
    ? 'H'
    : options.errorCorrectionLevel;

  const opts = {
    errorCorrectionLevel: ecc,
    margin: Math.max(0, Math.min(8, Math.round(options.margin))),
    color: {
      dark: options.darkColor,
      light: options.lightColor,
    },
    width: options.widthPx || 512,
  };

  let svgString = await QRCode.toString(text, { ...opts, type: 'svg' });
  let pngDataUrl = await QRCode.toDataURL(text, { ...opts, type: 'image/png' });

  if (options.logoDataUrl) {
    // Inject logo into SVG string
    const viewBoxMatch = svgString.match(/viewBox="0 0 (\d+) (\d+)"/);
    if (viewBoxMatch) {
      const w = parseInt(viewBoxMatch[1], 10);
      const h = parseInt(viewBoxMatch[2], 10);
      const logoW = Math.round(w * 0.22);
      const logoH = Math.round(h * 0.22);
      const logoX = (w - logoW) / 2;
      const logoY = (h - logoH) / 2;
      const pad = 3;

      const logoGroup = `
        <g id="central-logo-group">
          <rect x="${logoX - pad}" y="${logoY - pad}" width="${logoW + pad * 2}" height="${logoH + pad * 2}" rx="4" fill="${options.lightColor}" stroke="${options.darkColor}" stroke-width="1.5" />
          <image href="${options.logoDataUrl}" x="${logoX}" y="${logoY}" width="${logoW}" height="${logoH}" preserveAspectRatio="xMidYMid meet" />
        </g>
      `;
      svgString = svgString.replace('</svg>', `${logoGroup}</svg>`);
    }

    // Compose PNG with logo using HTML Canvas
    try {
      pngDataUrl = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas context not available'));
            return;
          }
          ctx.drawImage(img, 0, 0);

          const logoImg = new Image();
          logoImg.crossOrigin = 'anonymous';
          logoImg.onload = () => {
            const size = Math.round(canvas.width * 0.22);
            const x = (canvas.width - size) / 2;
            const y = (canvas.height - size) / 2;
            const pad = 6;

            ctx.fillStyle = options.lightColor;
            ctx.strokeStyle = options.darkColor;
            ctx.lineWidth = 3;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') {
              ctx.roundRect(x - pad, y - pad, size + pad * 2, size + pad * 2, 8);
            } else {
              ctx.rect(x - pad, y - pad, size + pad * 2, size + pad * 2);
            }
            ctx.fill();
            ctx.stroke();

            ctx.drawImage(logoImg, x, y, size, size);
            resolve(canvas.toDataURL('image/png'));
          };
          logoImg.onerror = () => resolve(pngDataUrl);
          logoImg.src = options.logoDataUrl!;
        };
        img.onerror = () => reject(new Error('Failed to load QR PNG'));
        img.src = pngDataUrl;
      });
    } catch {
      // ignore
    }
  }

  return { svgString, pngDataUrl };
}

// 7. Standard Paper Sizes Reference Table
export interface PaperSizeSpec {
  id: string;
  series: 'ISO A' | 'ISO B' | 'SRA / Gráfica' | 'Americano / Offset';
  name: string;
  widthMm: number;
  heightMm: number;
  usage: string;
}

export const PAPER_SIZES_REFERENCE: PaperSizeSpec[] = [
  { id: 'a0', series: 'ISO A', name: 'A0', widthMm: 841, heightMm: 1189, usage: 'Plotagens técnicas, pôsteres gigantes' },
  { id: 'a1', series: 'ISO A', name: 'A1', widthMm: 594, heightMm: 841, usage: 'Plantas baixas, mapas e cartazes' },
  { id: 'a2', series: 'ISO A', name: 'A2', widthMm: 420, heightMm: 594, usage: 'Cartazes médios, calendários de parede' },
  { id: 'a3', series: 'ISO A', name: 'A3', widthMm: 297, heightMm: 420, usage: 'Cardápios, plantas, livretos A4 abertos' },
  { id: 'a4', series: 'ISO A', name: 'A4', widthMm: 210, heightMm: 297, usage: 'Documentos padrão, apostilas, papel timbrado' },
  { id: 'a5', series: 'ISO A', name: 'A5', widthMm: 148, heightMm: 210, usage: 'Panfletos, blocos, livros compactos' },
  { id: 'a6', series: 'ISO A', name: 'A6', widthMm: 105, heightMm: 148, usage: 'Cartões postais, filipetas, etiquetas' },
  { id: 'b4', series: 'ISO B', name: 'B4', widthMm: 250, heightMm: 353, usage: 'Envelopes, revistas amplas' },
  { id: 'b5', series: 'ISO B', name: 'B5', widthMm: 176, heightMm: 250, usage: 'Livros editoriais, cadernos' },
  { id: 'sra3', series: 'SRA / Gráfica', name: 'SRA3', widthMm: 320, heightMm: 450, usage: 'Impressão digital com sangria A3' },
  { id: 'sra4', series: 'SRA / Gráfica', name: 'SRA4', widthMm: 225, heightMm: 320, usage: 'A4 com margem de sangria e marcas' },
  { id: 'a3plus', series: 'SRA / Gráfica', name: 'A3+ (Super B)', widthMm: 330, heightMm: 483, usage: 'Jato de tinta e digital larga' },
  { id: 'letter', series: 'Americano / Offset', name: 'Carta (Letter)', widthMm: 215.9, heightMm: 279.4, usage: 'Padrão norte-americano de escritório' },
  { id: 'legal', series: 'Americano / Offset', name: 'Ofício (Legal)', widthMm: 215.9, heightMm: 355.6, usage: 'Contratos e formulários longos' },
  { id: 'tabloid', series: 'Americano / Offset', name: 'Tablóide (Ledger)', widthMm: 279.4, heightMm: 431.8, usage: 'Jornais compactos e pranchas' },
  { id: 'bb', series: 'Americano / Offset', name: 'Folha BB (66×96)', widthMm: 660, heightMm: 960, usage: 'Folha mãe Offset comercial' },
  { id: 'aa', series: 'Americano / Offset', name: 'Folha AA (76×112)', widthMm: 760, heightMm: 1120, usage: 'Folha mãe Offset grande formato' },
  { id: 'germ', series: 'Americano / Offset', name: 'Germânico (64×88)', widthMm: 640, heightMm: 880, usage: 'Folha mãe editorial e livros' },
];

// =========================================================
// =========================================================
// 8. COLOR CONVERTER, SAMPLER & PANTONE MATCHER ENGINE
// =========================================================

export interface PantoneSwatch {
  name: string;
  code: string;
  hex: string;
  rgb: { r: number; g: number; b: number };
  cmyk: { c: number; m: number; y: number; k: number };
}

export interface PantoneMatchResult extends PantoneSwatch {
  deltaE: number;
  similarity: number;
}

export const PANTONE_REFERENCE_LIBRARY: PantoneSwatch[] = [
  // Process & Basics
  { name: 'Pantone Process Cyan C', code: 'Process Cyan C', hex: '#0085CA', rgb: { r: 0, g: 133, b: 202 }, cmyk: { c: 100, m: 0, y: 0, k: 0 } },
  { name: 'Pantone Process Magenta C', code: 'Process Magenta C', hex: '#D6006E', rgb: { r: 214, g: 0, b: 110 }, cmyk: { c: 0, m: 100, y: 0, k: 0 } },
  { name: 'Pantone Process Yellow C', code: 'Process Yellow C', hex: '#F7E000', rgb: { r: 247, g: 224, b: 0 }, cmyk: { c: 0, m: 0, y: 100, k: 0 } },
  { name: 'Pantone Process Black C', code: 'Process Black C', hex: '#27251F', rgb: { r: 39, g: 37, b: 31 }, cmyk: { c: 0, m: 0, y: 0, k: 100 } },
  { name: 'Pantone Black 6 C', code: 'Black 6 C', hex: '#101820', rgb: { r: 16, g: 24, b: 32 }, cmyk: { c: 100, m: 79, y: 54, k: 93 } },
  { name: 'Pantone Black C', code: 'Black C', hex: '#2D2926', rgb: { r: 45, g: 41, b: 38 }, cmyk: { c: 63, m: 62, y: 59, k: 94 } },

  // Yellows & Golds
  { name: 'Pantone Yellow C', code: 'Yellow C', hex: '#FEDD00', rgb: { r: 254, g: 221, b: 0 }, cmyk: { c: 0, m: 1, y: 100, k: 0 } },
  { name: 'Pantone Yellow 012 C', code: 'Yellow 012 C', hex: '#FFD700', rgb: { r: 255, g: 215, b: 0 }, cmyk: { c: 0, m: 10, y: 100, k: 0 } },
  { name: 'Pantone 102 C', code: '102 C', hex: '#FCE300', rgb: { r: 252, g: 227, b: 0 }, cmyk: { c: 0, m: 2, y: 99, k: 0 } },
  { name: 'Pantone 109 C', code: '109 C', hex: '#FFD100', rgb: { r: 255, g: 209, b: 0 }, cmyk: { c: 0, m: 14, y: 100, k: 0 } },
  { name: 'Pantone 116 C', code: '116 C', hex: '#FFCD00', rgb: { r: 255, g: 205, b: 0 }, cmyk: { c: 0, m: 16, y: 100, k: 0 } },
  { name: 'Pantone 123 C', code: '123 C', hex: '#FFC72C', rgb: { r: 255, g: 199, b: 44 }, cmyk: { c: 0, m: 22, y: 91, k: 0 } },
  { name: 'Pantone 130 C', code: '130 C', hex: '#F2A900', rgb: { r: 242, g: 169, b: 0 }, cmyk: { c: 0, m: 32, y: 100, k: 0 } },
  { name: 'Pantone 137 C', code: '137 C', hex: '#FFA300', rgb: { r: 255, g: 163, b: 0 }, cmyk: { c: 0, m: 38, y: 100, k: 0 } },
  { name: 'Pantone 7406 C', code: '7406 C', hex: '#F1C400', rgb: { r: 241, g: 196, b: 0 }, cmyk: { c: 0, m: 18, y: 100, k: 0 } },
  { name: 'Pantone Gold 871 C', code: '871 C', hex: '#84754E', rgb: { r: 132, g: 117, b: 78 }, cmyk: { c: 38, m: 40, y: 74, k: 22 } },

  // Oranges
  { name: 'Pantone Orange 021 C', code: 'Orange 021 C', hex: '#FE5000', rgb: { r: 254, g: 80, b: 0 }, cmyk: { c: 0, m: 65, y: 100, k: 0 } },
  { name: 'Pantone 151 C', code: '151 C', hex: '#FF8200', rgb: { r: 255, g: 130, b: 0 }, cmyk: { c: 0, m: 53, y: 100, k: 0 } },
  { name: 'Pantone 158 C', code: '158 C', hex: '#E87722', rgb: { r: 232, g: 119, b: 34 }, cmyk: { c: 0, m: 62, y: 95, k: 0 } },
  { name: 'Pantone 165 C', code: '165 C', hex: '#FF671F', rgb: { r: 255, g: 103, b: 31 }, cmyk: { c: 0, m: 68, y: 97, k: 0 } },
  { name: 'Pantone 1665 C', code: '1665 C', hex: '#DC4405', rgb: { r: 220, g: 68, b: 5 }, cmyk: { c: 0, m: 78, y: 100, k: 0 } },
  { name: 'Pantone 172 C', code: '172 C', hex: '#FA4616', rgb: { r: 250, g: 70, b: 22 }, cmyk: { c: 0, m: 79, y: 98, k: 0 } },

  // Reds & Corals
  { name: 'Pantone Warm Red C', code: 'Warm Red C', hex: '#F9423A', rgb: { r: 249, g: 66, b: 58 }, cmyk: { c: 0, m: 83, y: 80, k: 0 } },
  { name: 'Pantone Red 032 C', code: 'Red 032 C', hex: '#EF3340', rgb: { r: 239, g: 51, b: 64 }, cmyk: { c: 0, m: 89, y: 74, k: 0 } },
  { name: 'Pantone 185 C', code: '185 C', hex: '#E4002B', rgb: { r: 228, g: 0, b: 43 }, cmyk: { c: 0, m: 100, y: 81, k: 0 } },
  { name: 'Pantone 186 C', code: '186 C', hex: '#C8102E', rgb: { r: 200, g: 16, b: 46 }, cmyk: { c: 2, m: 100, y: 85, k: 6 } },
  { name: 'Pantone 199 C', code: '199 C', hex: '#D50032', rgb: { r: 213, g: 0, b: 50 }, cmyk: { c: 0, m: 100, y: 72, k: 0 } },
  { name: 'Pantone 200 C', code: '200 C', hex: '#BA0C2F', rgb: { r: 186, g: 12, b: 47 }, cmyk: { c: 16, m: 100, y: 86, k: 7 } },
  { name: 'Pantone 202 C', code: '202 C', hex: '#862633', rgb: { r: 134, g: 38, b: 51 }, cmyk: { c: 24, m: 94, y: 65, k: 34 } },
  { name: 'Pantone 485 C', code: '485 C', hex: '#DA291C', rgb: { r: 218, g: 41, b: 28 }, cmyk: { c: 0, m: 95, y: 100, k: 0 } },
  { name: 'Pantone 1788 C', code: '1788 C', hex: '#EE2737', rgb: { r: 238, g: 39, b: 55 }, cmyk: { c: 0, m: 91, y: 78, k: 0 } },

  // Pinks, Magentas & Purples
  { name: 'Pantone Rubine Red C', code: 'Rubine Red C', hex: '#CE0058', rgb: { r: 206, g: 0, b: 88 }, cmyk: { c: 0, m: 100, y: 31, k: 4 } },
  { name: 'Pantone Rhodamine Red C', code: 'Rhodamine Red C', hex: '#E10098', rgb: { r: 225, g: 0, b: 152 }, cmyk: { c: 5, m: 96, y: 0, k: 0 } },
  { name: 'Pantone 213 C', code: '213 C', hex: '#E31C79', rgb: { r: 227, g: 28, b: 121 }, cmyk: { c: 0, m: 96, y: 20, k: 0 } },
  { name: 'Pantone 219 C', code: '219 C', hex: '#DA1884', rgb: { r: 218, g: 24, b: 132 }, cmyk: { c: 6, m: 97, y: 0, k: 0 } },
  { name: 'Pantone 226 C', code: '226 C', hex: '#D0006F', rgb: { r: 208, g: 0, b: 111 }, cmyk: { c: 3, m: 100, y: 16, k: 0 } },
  { name: 'Pantone Purple C', code: 'Purple C', hex: '#BB29BB', rgb: { r: 187, g: 41, b: 187 }, cmyk: { c: 35, m: 87, y: 0, k: 0 } },
  { name: 'Pantone 2587 C', code: '2587 C', hex: '#8246AF', rgb: { r: 130, g: 70, b: 175 }, cmyk: { c: 62, m: 78, y: 0, k: 0 } },
  { name: 'Pantone 2607 C', code: '2607 C', hex: '#500778', rgb: { r: 80, g: 7, b: 120 }, cmyk: { c: 82, m: 100, y: 0, k: 12 } },
  { name: 'Pantone 266 C', code: '266 C', hex: '#753BBD', rgb: { r: 117, g: 59, b: 189 }, cmyk: { c: 68, m: 84, y: 0, k: 0 } },
  { name: 'Pantone Violet C', code: 'Violet C', hex: '#440099', rgb: { r: 68, g: 0, b: 153 }, cmyk: { c: 91, m: 100, y: 0, k: 0 } },
  { name: 'Pantone 2725 C', code: '2725 C', hex: '#685BC7', rgb: { r: 104, g: 91, b: 199 }, cmyk: { c: 70, m: 70, y: 0, k: 0 } },

  // Blues & Navies
  { name: 'Pantone Reflex Blue C', code: 'Reflex Blue C', hex: '#001489', rgb: { r: 0, g: 20, b: 137 }, cmyk: { c: 100, m: 89, y: 0, k: 5 } },
  { name: 'Pantone Blue 072 C', code: 'Blue 072 C', hex: '#10069F', rgb: { r: 16, g: 6, b: 159 }, cmyk: { c: 100, m: 94, y: 0, k: 0 } },
  { name: 'Pantone 280 C', code: '280 C', hex: '#012169', rgb: { r: 1, g: 33, b: 105 }, cmyk: { c: 100, m: 85, y: 5, k: 22 } },
  { name: 'Pantone 286 C', code: '286 C', hex: '#0033A0', rgb: { r: 0, g: 51, b: 160 }, cmyk: { c: 100, m: 75, y: 0, k: 0 } },
  { name: 'Pantone 293 C', code: '293 C', hex: '#003DA5', rgb: { r: 0, g: 61, b: 165 }, cmyk: { c: 100, m: 69, y: 0, k: 4 } },
  { name: 'Pantone 300 C', code: '300 C', hex: '#005EB8', rgb: { r: 0, g: 94, b: 184 }, cmyk: { c: 99, m: 50, y: 0, k: 0 } },
  { name: 'Pantone 299 C', code: '299 C', hex: '#00A3E0', rgb: { r: 0, g: 163, b: 224 }, cmyk: { c: 86, m: 8, y: 0, k: 0 } },
  { name: 'Pantone 2915 C', code: '2915 C', hex: '#62B5E5', rgb: { r: 98, g: 181, b: 229 }, cmyk: { c: 59, m: 7, y: 0, k: 0 } },
  { name: 'Pantone 2757 C', code: '2757 C', hex: '#00205B', rgb: { r: 0, g: 32, b: 91 }, cmyk: { c: 100, m: 83, y: 12, k: 45 } },

  // Teals, Cyans & Greens
  { name: 'Pantone 3125 C', code: '3125 C', hex: '#00AEC7', rgb: { r: 0, g: 174, b: 199 }, cmyk: { c: 86, m: 0, y: 18, k: 0 } },
  { name: 'Pantone 320 C', code: '320 C', hex: '#009CA6', rgb: { r: 0, g: 156, b: 166 }, cmyk: { c: 96, m: 0, y: 31, k: 2 } },
  { name: 'Pantone 3272 C', code: '3272 C', hex: '#00A499', rgb: { r: 0, g: 164, b: 153 }, cmyk: { c: 94, m: 0, y: 42, k: 0 } },
  { name: 'Pantone Green C', code: 'Green C', hex: '#00AB84', rgb: { r: 0, g: 171, b: 132 }, cmyk: { c: 93, m: 0, y: 58, k: 0 } },
  { name: 'Pantone 347 C', code: '347 C', hex: '#009A44', rgb: { r: 0, g: 154, b: 68 }, cmyk: { c: 93, m: 0, y: 100, k: 0 } },
  { name: 'Pantone 348 C', code: '348 C', hex: '#00843D', rgb: { r: 0, g: 132, b: 61 }, cmyk: { c: 96, m: 2, y: 100, k: 12 } },
  { name: 'Pantone 355 C', code: '355 C', hex: '#009639', rgb: { r: 0, g: 150, b: 57 }, cmyk: { c: 91, m: 0, y: 100, k: 0 } },
  { name: 'Pantone 361 C', code: '361 C', hex: '#43B02A', rgb: { r: 67, g: 176, b: 42 }, cmyk: { c: 77, m: 0, y: 100, k: 0 } },
  { name: 'Pantone 368 C', code: '368 C', hex: '#78BE20', rgb: { r: 120, g: 190, b: 32 }, cmyk: { c: 65, m: 0, y: 100, k: 0 } },
  { name: 'Pantone 375 C', code: '375 C', hex: '#97D700', rgb: { r: 151, g: 215, b: 0 }, cmyk: { c: 46, m: 0, y: 100, k: 0 } },
  { name: 'Pantone 3435 C', code: '3435 C', hex: '#154734', rgb: { r: 21, g: 71, b: 52 }, cmyk: { c: 93, m: 24, y: 85, k: 68 } },

  // Browns, Warm Earth & Neutrals
  { name: 'Pantone 469 C', code: '469 C', hex: '#693F23', rgb: { r: 105, g: 63, b: 35 }, cmyk: { c: 34, m: 73, y: 94, k: 49 } },
  { name: 'Pantone 476 C', code: '476 C', hex: '#4E3629', rgb: { r: 78, g: 54, b: 41 }, cmyk: { c: 49, m: 69, y: 76, k: 62 } },
  { name: 'Pantone 7501 C', code: '7501 C', hex: '#D9C89E', rgb: { r: 217, g: 200, b: 158 }, cmyk: { c: 11, m: 14, y: 36, k: 2 } },
  { name: 'Pantone Warm Gray 5 C', code: 'Warm Gray 5 C', hex: '#ACA39A', rgb: { r: 172, g: 163, b: 154 }, cmyk: { c: 22, m: 23, y: 27, k: 13 } },
  { name: 'Pantone Cool Gray 3 C', code: 'Cool Gray 3 C', hex: '#C8C9C7', rgb: { r: 200, g: 201, b: 199 }, cmyk: { c: 12, m: 8, y: 9, k: 10 } },
  { name: 'Pantone Cool Gray 7 C', code: 'Cool Gray 7 C', hex: '#97999B', rgb: { r: 151, g: 153, b: 155 }, cmyk: { c: 20, m: 14, y: 12, k: 40 } },
  { name: 'Pantone Cool Gray 10 C', code: 'Cool Gray 10 C', hex: '#63666A', rgb: { r: 99, g: 102, b: 106 }, cmyk: { c: 40, m: 30, y: 20, k: 66 } },
  { name: 'Pantone Silver 877 C', code: '877 C', hex: '#8A8D8F', rgb: { r: 138, g: 141, b: 143 }, cmyk: { c: 24, m: 17, y: 16, k: 42 } },
];

export function rgbToCmyk(r: number, g: number, b: number): { c: number; m: number; y: number; k: number } {
  let c = 1 - r / 255;
  let m = 1 - g / 255;
  let y = 1 - b / 255;
  const k = Math.min(c, Math.min(m, y));

  if (k >= 0.999) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }

  c = Math.round(((c - k) / (1 - k)) * 100);
  m = Math.round(((m - k) / (1 - k)) * 100);
  y = Math.round(((y - k) / (1 - k)) * 100);
  const kPct = Math.round(k * 100);

  return { c, m, y, k: kPct };
}

export function cmykToRgb(c: number, m: number, y: number, k: number): { r: number; g: number; b: number } {
  const cc = Math.max(0, Math.min(100, c)) / 100;
  const mm = Math.max(0, Math.min(100, m)) / 100;
  const yy = Math.max(0, Math.min(100, y)) / 100;
  const kk = Math.max(0, Math.min(100, k)) / 100;

  const r = Math.round(255 * (1 - cc) * (1 - kk));
  const g = Math.round(255 * (1 - mm) * (1 - kk));
  const b = Math.round(255 * (1 - yy) * (1 - kk));

  return {
    r: Math.max(0, Math.min(255, r)),
    g: Math.max(0, Math.min(255, g)),
    b: Math.max(0, Math.min(255, b)),
  };
}

/**
 * Simulates how CMYK ink densities visually look when printed on coated offset paper
 * (approximating ISO Coated v2 / FOGRA39 primaries and ink trapping).
 * Demonstrates out-of-gamut shift compared to glowing RGB screens.
 */
export function simulateCmykPrintRgb(
  cPct: number,
  mPct: number,
  yPct: number,
  kPct: number
): { r: number; g: number; b: number; hex: string } {
  const c = Math.max(0, Math.min(100, cPct)) / 100;
  const m = Math.max(0, Math.min(100, mPct)) / 100;
  const y = Math.max(0, Math.min(100, yPct)) / 100;
  const k = Math.max(0, Math.min(100, kPct)) / 100;

  // Approximate FOGRA39 / Coated offset primaries in linear-ish RGB reflectance space
  // Paper white (slightly warm bright coated stock ~250, 249, 246)
  // Cyan ink absorbs R strongly, slight G/B absorption
  // Magenta ink absorbs G strongly, slight B absorption
  // Yellow ink absorbs B strongly, tiny G absorption
  const rRef =
    (1 - c * 0.92 - m * 0.08 - y * 0.01) *
    (1 - k * 0.87);
  const gRef =
    (1 - c * 0.34 - m * 0.89 - y * 0.07) *
    (1 - k * 0.88);
  const bRef =
    (1 - c * 0.14 - m * 0.45 - y * 0.91) *
    (1 - k * 0.89);

  const clamp255 = (val: number) => Math.max(0, Math.min(255, Math.round(val)));

  const r = clamp255(250 * Math.max(0.06, rRef));
  const g = clamp255(249 * Math.max(0.06, gRef));
  const b = clamp255(246 * Math.max(0.06, bRef));

  return { r, g, b, hex: rgbToHex(r, g, b) };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(n)));
    const hex = clamped.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  let clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    switch (max) {
      case rn:
        h = ((gn - bn) / d) % 6;
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    v: Math.round(v * 100),
  };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hn = ((h % 360) + 360) % 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const vn = Math.max(0, Math.min(100, v)) / 100;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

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
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      case bn:
        h = (rn - gn) / d + 4;
        break;
    }
    h /= 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function rgbToLab(r: number, g: number, b: number): { l: number; a: number; b: number } {
  const linearize = (ch: number) => {
    const n = ch / 255;
    return n > 0.04045 ? Math.pow((n + 0.055) / 1.055, 2.4) : n / 12.92;
  };

  const rl = linearize(r);
  const gl = linearize(g);
  const bl = linearize(b);

  // sRGB to XYZ (D65)
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

function calculateDeltaE(
  rgbA: { r: number; g: number; b: number },
  rgbB: { r: number; g: number; b: number }
): number {
  const labA = rgbToLab(rgbA.r, rgbA.g, rgbA.b);
  const labB = rgbToLab(rgbB.r, rgbB.g, rgbB.b);
  const dl = labA.l - labB.l;
  const da = labA.a - labB.a;
  const db = labA.b - labB.b;
  return Math.sqrt(dl * dl + da * da + db * db);
}

export function findNearestPantones(r: number, g: number, b: number, count = 4): PantoneMatchResult[] {
  const scored = PANTONE_REFERENCE_LIBRARY.map((p) => {
    const de = calculateDeltaE({ r, g, b }, p.rgb);
    const similarity = Math.max(0, Math.min(100, Math.round(100 - de * 1.45)));
    return {
      ...p,
      deltaE: Number(de.toFixed(1)),
      similarity,
    };
  });

  scored.sort((a, b) => a.deltaE - b.deltaE);
  return scored.slice(0, count);
}

export function findNearestPantone(r: number, g: number, b: number): PantoneMatchResult {
  return findNearestPantones(r, g, b, 1)[0];
}

export function analyzePrintCompatibility(
  r: number,
  g: number,
  b: number,
  c: number,
  m: number,
  y: number,
  k: number
) {
  const tac = c + m + y + k;
  const warnings: string[] = [];
  let recommendation = 'Cor segura para impressão offset (couchê/offset) e impressão digital CMYK.';
  let isGamutSafe = true;

  const proof = simulateCmykPrintRgb(c, m, y, k);
  const proofDeltaE = calculateDeltaE({ r, g, b }, proof);

  if (tac > 320) {
    warnings.push(
      `TAC (Cobertura Total de Tinta) de ${tac}% excede o limite de 300–320% para offset. Risco de decalque e secagem lenta.`
    );
    isGamutSafe = false;
    recommendation = 'Reduza os canais CMYK (especialmente excesso de C/M/Y sob preto alto) para ficar abaixo de 300%.';
  } else if (tac > 300) {
    warnings.push(
      `TAC de ${tac}% está no limite superior para papel couchê e acima do ideal para papel offset não revestido (máx. 260–280%).`
    );
  }

  const maxChannel = Math.max(r, g, b);
  const minChannel = Math.min(r, g, b);
  const saturation = maxChannel === 0 ? 0 : (maxChannel - minChannel) / maxChannel;

  if (proofDeltaE > 16 || (saturation > 0.82 && maxChannel > 210)) {
    isGamutSafe = false;
    warnings.push(
      `Desvio perceptível de gama RGB → CMYK (ΔE ≈ ${proofDeltaE.toFixed(1)}). Cores muito luminosas/neon perdem brilho na quadricromia.`
    );
    recommendation =
      'Compare a amostra CMYK simulada ao lado. Para manter vibração fiel, utilize tinta especial Pantone (Spot Color).';
  }

  if (k > 90 && (c > 0 || m > 0 || y > 0)) {
    recommendation =
      'Preto Rico (Rich Black) ideal para chapados e fundos escuros. Para textos pequenos (< 10pt), prefira C:0 M:0 Y:0 K:100.';
  } else if (k === 100 && c === 0 && m === 0 && y === 0) {
    recommendation = 'Preto 100% K puro (overprint seguro) ideal para textos, códigos de barras e linhas finas.';
  }

  return {
    tac,
    warnings,
    recommendation,
    isGamutSafe,
    proofDeltaE: Number(proofDeltaE.toFixed(1)),
  };
}

