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

// 6. Real QR Code Vector SVG & PNG Generator
export async function generateQrCodeAssets(
  payload: string,
  options: {
    darkColor: string;
    lightColor: string;
    errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H';
    margin: number;
    widthPx?: number;
  }
): Promise<{ svgString: string; pngDataUrl: string }> {
  const text = payload.trim();
  if (!text) {
    throw new Error('Informe o texto, link ou configuração para gerar o QR Code.');
  }

  const opts = {
    errorCorrectionLevel: options.errorCorrectionLevel,
    margin: Math.max(0, Math.min(8, Math.round(options.margin))),
    color: {
      dark: options.darkColor,
      light: options.lightColor,
    },
    width: options.widthPx || 512,
  };

  const svgString = await QRCode.toString(text, { ...opts, type: 'svg' });
  const pngDataUrl = await QRCode.toDataURL(text, { ...opts, type: 'image/png' });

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
