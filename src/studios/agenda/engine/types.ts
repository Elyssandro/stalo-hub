export type AgendaModel = 'daily' | 'weekly' | 'monthly' | 'permanent';

export type PaperFormatKey = 'A4' | 'A5' | 'A6' | 'A3' | 'SRA3' | 'custom';

export type SheetFormatKey = 'A4' | 'A3' | 'SRA3' | 'A5' | 'A6' | 'single' | 'custom';

export type SheetOrientation = 'auto' | 'landscape' | 'portrait';

export type ImpositionMode = 'simple' | 'duplex' | 'booklet';

export type LineStyle = 'solid' | 'dashed' | 'dotted';

export type LineSpacingPreset = 'auto' | 'compact' | 'regular' | 'wide';

export type NavSection =
  | 'inicio'
  | 'criar'
  | 'modelos'
  | 'configuracoes'
  | 'personalizacao'
  | 'montagem'
  | 'exportar';

export interface WatermarkImageData {
  name: string;
  w: number;
  h: number;
  bitmap: HTMLCanvasElement;
  previewUrl: string;
  hex: string;
}

export interface AgendaConfig {
  year: number;
  model: AgendaModel;
  size: PaperFormatKey;
  customWidthMm: number;
  customHeightMm: number;
  sheet: SheetFormatKey;
  customSheetWidthMm: number;
  customSheetHeightMm: number;
  sheetOrientation: SheetOrientation;
  startMonth: number;
  endMonth: number;
  weekendCombined: boolean;
  includePersonalData: boolean;
  includeGoals: boolean;
  includeAnnualCalendar: boolean;
  includeMonthlyPlan: boolean;
  cropMarks: boolean;
  color: string;
  opacity: number;
  watermarkText: string;
  showWatermarkText: boolean;
  image: WatermarkImageData | null;
  footer: string;
  showPageNumbers: boolean;
  binding: number;
  imposition: ImpositionMode;
  duplicateOnSheet: boolean;
  lineStyle: LineStyle;
  lineSpacing: LineSpacingPreset;
  lineThickness: number;
  showTimeSlots: boolean;
}

export type PageKind =
  | { kind: 'intro'; title: string }
  | { kind: 'goals'; title: string }
  | { kind: 'annual'; year: number }
  | { kind: 'month'; d: Date }
  | { kind: 'day'; d: Date }
  | { kind: 'weekend'; d: Date; e: Date }
  | { kind: 'week'; d: Date; e: Date }
  | { kind: 'blank'; n: number };

export interface SheetLayout {
  W: number;
  H: number;
  w: number;
  h: number;
  nx: number;
  ny: number;
  n: number;
  x: number;
  y: number;
}

export interface ImposedEntry {
  p: PageKind;
  num: number;
}

export type SheetSide = Array<ImposedEntry | null>;

export interface GraphicsDriver {
  line(
    x: number,
    y: number,
    X: number,
    Y: number,
    color: [number, number, number],
    thickness: number,
    dash?: number[]
  ): void;
  rect(
    x: number,
    y: number,
    w: number,
    h: number,
    color: [number, number, number]
  ): void;
  text(
    text: string,
    x: number,
    y: number,
    size: number,
    color: [number, number, number],
    bold?: boolean,
    align?: 'left' | 'center' | 'right'
  ): void;
  image(
    img: WatermarkImageData,
    x: number,
    y: number,
    w: number,
    h: number,
    opacity: number
  ): void;
}

export interface AgendaTemplatePreset {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  specs: string;
  patch: Partial<AgendaConfig>;
}

export const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTHS_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
] as const;

export const DAYS_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export const STANDARD_SIZES: Record<Exclude<PaperFormatKey, 'custom'>, [number, number]> = {
  A4: [210, 297],
  A5: [148, 210],
  A6: [105, 148],
  A3: [297, 420],
  SRA3: [320, 450],
};

export const AGENDA_COLOR_SWATCHES = [
  { name: 'Verde Clássico', hex: '#26873A' },
  { name: 'Azul Marinho', hex: '#1E3A5F' },
  { name: 'Roxo Editorial', hex: '#5B21B6' },
  { name: 'Grafite Neutro', hex: '#334155' },
  { name: 'Bordô Executivo', hex: '#881337' },
  { name: 'Terracota', hex: '#9A3412' },
  { name: 'Azul Petróleo', hex: '#0F766E' },
  { name: 'Preto Puro', hex: '#18181B' },
] as const;

export const DEFAULT_CONFIG: AgendaConfig = {
  year: 2027,
  model: 'daily',
  size: 'A5',
  customWidthMm: 148,
  customHeightMm: 210,
  sheet: 'A4',
  customSheetWidthMm: 297,
  customSheetHeightMm: 210,
  sheetOrientation: 'auto',
  startMonth: 0,
  endMonth: 11,
  weekendCombined: true,
  includePersonalData: true,
  includeGoals: true,
  includeAnnualCalendar: false,
  includeMonthlyPlan: true,
  cropMarks: true,
  color: '#26873A',
  opacity: 20,
  watermarkText: 'STALO',
  showWatermarkText: true,
  image: null,
  footer: '',
  showPageNumbers: true,
  binding: 15,
  imposition: 'simple',
  duplicateOnSheet: false,
  lineStyle: 'solid',
  lineSpacing: 'auto',
  lineThickness: 0.18,
  showTimeSlots: true,
};

export const TEMPLATE_PRESETS: AgendaTemplatePreset[] = [
  {
    id: 'diaria-2027-padrao',
    name: 'Diária A5 Padrão 2027',
    subtitle: 'Modelo clássico de produção gráfica',
    description:
      'Configuração oficial de alta produtividade: miolo A5 em folha A4 horizontal (2 páginas por lado), fins de semana conjugados e grade horária completa.',
    specs: 'A5 · A4 horizontal · 15 mm encadernação',
    patch: {
      year: 2027,
      model: 'daily',
      size: 'A5',
      sheet: 'A4',
      sheetOrientation: 'auto',
      startMonth: 0,
      endMonth: 11,
      weekendCombined: true,
      includePersonalData: true,
      includeGoals: true,
      includeAnnualCalendar: false,
      includeMonthlyPlan: true,
      color: '#26873A',
      opacity: 20,
      binding: 15,
      imposition: 'simple',
      lineStyle: 'solid',
      lineSpacing: 'auto',
      lineThickness: 0.18,
      showTimeSlots: true,
    },
  },
  {
    id: 'diaria-executiva-duplex',
    name: 'Diária Executiva Frente e Verso',
    subtitle: 'Pronta para espiral e wire-o',
    description:
      'Sábado e domingo em páginas individuais com imposição frente e verso espelhada para corte ao meio em guilhotina, acompanhada de calendário anual.',
    specs: 'A5 · Frente e verso · 1 dia por página',
    patch: {
      year: 2027,
      model: 'daily',
      size: 'A5',
      sheet: 'A4',
      sheetOrientation: 'auto',
      weekendCombined: false,
      includePersonalData: true,
      includeGoals: true,
      includeAnnualCalendar: true,
      includeMonthlyPlan: true,
      color: '#1E3A5F',
      binding: 15,
      imposition: 'duplex',
      lineStyle: 'solid',
      showTimeSlots: true,
    },
  },
  {
    id: 'semanal-livreto-a5',
    name: 'Planner Semanal em Livreto',
    subtitle: 'Imposição dobrada (saddle-stitch)',
    description:
      'Visão semanal objetiva montada em caderno dobrado com preenchimento múltiplo de 4 páginas, ideal para encadernação com grampo canoa ou costura.',
    specs: 'A5 · Livreto dobrado · Semanal',
    patch: {
      year: 2027,
      model: 'weekly',
      size: 'A5',
      sheet: 'A4',
      sheetOrientation: 'auto',
      includePersonalData: true,
      includeGoals: true,
      includeAnnualCalendar: true,
      includeMonthlyPlan: true,
      color: '#5B21B6',
      binding: 12,
      imposition: 'booklet',
      lineStyle: 'solid',
    },
  },
  {
    id: 'mensal-a4-mesa',
    name: 'Planejador Mensal A4',
    subtitle: 'Visão ampla de prioridades do mês',
    description:
      'Calendário mensal em página inteira A4 com grade quadriculada generosa e bloco dedicado para metas e prioridades mensais.',
    specs: 'A4 · Individual · Mensal',
    patch: {
      year: 2027,
      model: 'monthly',
      size: 'A4',
      sheet: 'single',
      sheetOrientation: 'auto',
      includePersonalData: true,
      includeGoals: true,
      includeAnnualCalendar: true,
      includeMonthlyPlan: true,
      color: '#0F766E',
      binding: 15,
      imposition: 'simple',
    },
  },
  {
    id: 'permanente-a6-bolso',
    name: 'Caderno Permanente A6 de Bolso',
    subtitle: '4 páginas por lado em A4',
    description:
      'Páginas permanentes sem data fixa com campo manual de data, excelente aproveitamento de 4 unidades por folha A4 ou 8 em A3.',
    specs: 'A6 · 4 por lado em A4 · Permanente',
    patch: {
      year: 2027,
      model: 'permanent',
      size: 'A6',
      sheet: 'A4',
      sheetOrientation: 'auto',
      startMonth: 0,
      endMonth: 5,
      includePersonalData: true,
      includeGoals: true,
      includeAnnualCalendar: false,
      includeMonthlyPlan: false,
      color: '#334155',
      binding: 12,
      imposition: 'duplex',
      lineStyle: 'dotted',
    },
  },
  {
    id: 'sra3-grafica-industrial',
    name: 'Tiragem Gráfica SRA3 (4× A5)',
    subtitle: 'Máximo aproveitamento com marcas de corte',
    description:
      'Configurado para formato gráfico SRA3 (320 × 450 mm) comportando 4 páginas A5 por lado com sobra real para marcas de corte precisas.',
    specs: 'A5 · SRA3 (320 × 450 mm) · Marcas de corte',
    patch: {
      year: 2027,
      model: 'daily',
      size: 'A5',
      sheet: 'SRA3',
      sheetOrientation: 'auto',
      weekendCombined: true,
      includePersonalData: true,
      includeGoals: true,
      includeAnnualCalendar: false,
      includeMonthlyPlan: true,
      cropMarks: true,
      color: '#881337',
      binding: 15,
      imposition: 'duplex',
    },
  },
];
