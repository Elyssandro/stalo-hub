export type MoldCategory = 'caixas' | 'papelaria_pdv';

export type MoldId =
  | 'maleta_trava'
  | 'fundo_automatico'
  | 'gaveta_luva'
  | 'travesseiro'
  | 'cubo_tampa_fundo'
  | 'caixa_milk'
  | 'piramide'
  | 'hexagonal'
  | 'sushi_trapezio'
  | 'caixa_visor'
  | 'caixa_alca'
  | 'envelope_reta'
  | 'envelope_bico'
  | 'envelope_saco'
  | 'pasta_bolsa'
  | 'sacola_papel'
  | 'tag_furo'
  | 'display_mesa'
  | 'cinta_luva';

export interface MoldTemplateMeta {
  id: MoldId;
  name: string;
  shortName: string;
  category: MoldCategory;
  badge: string;
  description: string;
  defaultDims: {
    length: number; // C (mm)
    width: number;  // L (mm)
    height: number; // A (mm)
  };
  requiresHeight?: boolean;
  supportsWindow?: boolean;
}

export interface MoldParams {
  moldId: MoldId;
  length: number;        // mm
  width: number;         // mm
  height: number;        // mm
  bleed: number;         // mm
  glueFlap: number;      // mm
  paperThickness: number;// mm (compensação de dobra)
  cornerRadius: number;  // mm
  windowMargin: number;  // mm (para caixa visor)
  tagHoleRadius: number; // mm (para tag)
  customText: string;    // rótulo / referência na peça
}

export interface Point2D {
  x: number;
  y: number;
}

export interface LineSegment2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  layer: 'cut' | 'crease' | 'bleed' | 'guide';
  dashed?: boolean;
}

export interface Polygon2D {
  points: Point2D[];
  layer: 'cut' | 'crease' | 'bleed' | 'panel';
  fill?: string;
  stroke?: string;
  dashed?: boolean;
  label?: string;
}

export interface MoldGeometry2D {
  moldId: MoldId;
  moldName: string;
  widthMm: number;
  heightMm: number;
  minX: number;
  minY: number;
  lines: LineSegment2D[];
  polygons: Polygon2D[];
  annotations: Array<{ x: number; y: number; text: string; small?: boolean }>;
}

export interface SheetFitInfo {
  sheetName: string;
  sheetW: number;
  sheetH: number;
  fitsNormal: boolean;
  fitsRotated: boolean;
  cols: number;
  rows: number;
  totalPerSheet: number;
}
