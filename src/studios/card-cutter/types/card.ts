export type CardOrientation = 'vertical' | 'horizontal' | 'square';

export type PaperSize = 'A4' | 'A3' | 'A3+' | 'SRA3' | 'Carta' | 'Ofício' | 'Personalizado';

export type SheetOrientation = 'auto' | 'portrait' | 'landscape';

export type DuplexFlip = 'long-edge' | 'short-edge';

export type ExportDpi = 72 | 150 | 300 | 600;

export type AutoCropStrategy = 'smart-card' | 'artwork-only' | 'aspect-safe';

export type LayoutOptimizationMode = 'duplex-smart' | 'hybrid' | 'grid';

export interface CardPdfSource {
  pdfBytes: ArrayBuffer;
  pageIndex: number; // 0-indexed page in the original PDF
  originalPageWidthPt?: number;
  originalPageHeightPt?: number;
}

export interface CropBox {
  x: number; // 0 to 1 normalized
  y: number;
  width: number;
  height: number;
}

export interface CardItem {
  id: string;
  name: string;
  category: string;
  fileBlob: Blob;
  originalUrl: string;
  thumbnailUrl: string;
  originalWidth: number;
  originalHeight: number;
  cropBox: CropBox;
  cropMode: 'none' | 'auto' | 'manual';
  rotation: number; // 0, 90, 180, 270
  quantity: number;
  detectedOrientation: CardOrientation;
  backCardId?: string; // Optional custom back image id
  isBackOnly?: boolean; // When true, this card is only used as a card back
  pdfSource?: CardPdfSource; // Original PDF binary & page index when imported from PDF
  isVector?: boolean; // Flag if card artwork came from a vector-capable PDF
  createdAt: number;
}

export interface SheetSettings {
  paperSize: PaperSize;
  paperWidthMm: number;
  paperHeightMm: number;
  sheetOrientation: SheetOrientation;
  
  cardWidthMm: number;
  cardHeightMm: number;
  
  marginTopMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  marginRightMm: number;
  marginsLinked: boolean;
  
  spacingMm: number;
  bleedMm: number;
  
  cutMarks: boolean;
  cutMarkLengthMm: number;
  cutMarkThicknessMm: number;
  cutMarkDistanceMm: number;
  
  duplexMode: boolean;
  duplexFlip: DuplexFlip;
  commonBackCardId?: string;
  backMarginMm: number; // Extra margin on card back for duplex registration (default 2 mm = +4 mm total width and height)
  backCutMarks: boolean; // Whether to print cut marks on back pages (default false: never print on back)
  duplexAutoSpacing?: boolean; // Auto-expand spacing when heterogeneous backs would overlap due to backMarginMm
  duplexRotateBack180?: boolean; // Rotate back artwork 180° when mirror axis is vertical (short-edge / notepad flip)
  
  layoutOptimizationMode?: LayoutOptimizationMode; // 'duplex-smart' | 'hybrid' | 'grid'
  autoCropStrategy?: AutoCropStrategy; // 'smart-card' | 'artwork-only' | 'aspect-safe'
  
  exportDpi: ExportDpi; // 72, 150, 300, 600 DPI for PDF export and canvas rendering
  preservePdfVectors: boolean; // Keep PDF vector curves and fonts intact in the exported PDF
  
  centerLayout: boolean;
}

export interface CardPlacement {
  id: string;
  cardId: string;
  instanceIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  heightMm: number;
  rotated: boolean; // rotated 90 degrees to optimize paper space
  rotationDeg?: number; // exact layout-imposed rotation in degrees (0, 90, 180, 270)
  isBack: boolean;
}

export interface SheetPage {
  pageNumber: number;
  isBackPage: boolean;
  placements: CardPlacement[];
  sheetWidthMm: number;
  sheetHeightMm: number;
  columns: number;
  rows: number;
  totalCardsOnSheet: number;
}

export interface DuplexAlignmentStatus {
  flipAxis: 'horizontal' | 'vertical';
  hasOverlapRisk: boolean;
  overlapMm: number;
  edgeMarginWarning: boolean;
  isMarginSymmetric: boolean;
  backRotationDeg: number;
  heterogeneousBacks: boolean;
  effectiveSpacingMm: number;
}

export interface ImpositionResult {
  pages: SheetPage[];
  totalCardsWithCopies: number;
  cardsPerSheet: number;
  totalPagesNeeded: number;
  paperYieldPercentage: number;
  effectiveCols: number;
  effectiveRows: number;
  fitOrientation: 'portrait' | 'landscape';
  layoutStrategyUsed?: 'uniform-upright' | 'uniform-rotated' | 'hybrid-guillotine';
  baselineGridYield?: number;
  yieldGainPercent?: number;
  duplexAlignmentStatus?: DuplexAlignmentStatus;
}

export interface ProgressState {
  active: boolean;
  title: string;
  current: number;
  total: number;
  message?: string;
}
