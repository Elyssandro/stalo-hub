export interface PaperCalcInput {
  sheetWidthMm: number;
  sheetHeightMm: number;
  gsm: number; // g/m²
  packSheets: number; // default 500 (resma)
  targetSheets: number;
  spoilagePercent: number; // quebra / acerto %
  pieceWidthMm?: number;
  pieceHeightMm?: number;
}

export interface PaperCalcResult {
  sheetAreaM2: number;
  singleSheetWeightG: number;
  packWeightKg: number;
  effectiveSheetsWithSpoilage: number;
  totalAreaM2: number;
  totalWeightKg: number;
  piecesPerSheetBest: number;
  piecesPerSheetNormal: number;
  piecesPerSheetRotated: number;
  formulas: string[];
}

export function calculatePaperMetrics(input: PaperCalcInput): PaperCalcResult {
  const w = Math.max(1, input.sheetWidthMm);
  const h = Math.max(1, input.sheetHeightMm);
  const gsm = Math.max(1, input.gsm);
  const packSheets = Math.max(1, Math.round(input.packSheets));
  const targetSheets = Math.max(1, Math.round(input.targetSheets));
  const spoilage = Math.max(0, input.spoilagePercent);

  const sheetAreaM2 = (w * h) / 1_000_000;
  const singleSheetWeightG = sheetAreaM2 * gsm;
  const packWeightKg = (singleSheetWeightG * packSheets) / 1000;

  const effectiveSheetsWithSpoilage = Math.ceil(targetSheets * (1 + spoilage / 100));
  const totalAreaM2 = sheetAreaM2 * effectiveSheetsWithSpoilage;
  const totalWeightKg = (singleSheetWeightG * effectiveSheetsWithSpoilage) / 1000;

  let piecesPerSheetNormal = 0;
  let piecesPerSheetRotated = 0;
  if (input.pieceWidthMm && input.pieceHeightMm && input.pieceWidthMm > 0 && input.pieceHeightMm > 0) {
    piecesPerSheetNormal =
      Math.floor(w / input.pieceWidthMm) * Math.floor(h / input.pieceHeightMm);
    piecesPerSheetRotated =
      Math.floor(w / input.pieceHeightMm) * Math.floor(h / input.pieceWidthMm);
  }
  const piecesPerSheetBest = Math.max(piecesPerSheetNormal, piecesPerSheetRotated);

  return {
    sheetAreaM2,
    singleSheetWeightG,
    packWeightKg,
    effectiveSheetsWithSpoilage,
    totalAreaM2,
    totalWeightKg,
    piecesPerSheetBest,
    piecesPerSheetNormal,
    piecesPerSheetRotated,
    formulas: [
      `Área da folha = (${w} × ${h}) / 1.000.000 = ${sheetAreaM2.toFixed(4)} m²`,
      `Peso de 1 folha = ${sheetAreaM2.toFixed(4)} m² × ${gsm} g/m² = ${singleSheetWeightG.toFixed(2)} g`,
      `Peso do pacote (${packSheets} fls) = (${singleSheetWeightG.toFixed(2)} × ${packSheets}) / 1000 = ${packWeightKg.toFixed(2)} kg`,
      `Folhas com quebra = ⌈${targetSheets} × (1 + ${spoilage}/100)⌉ = ${effectiveSheetsWithSpoilage} folhas`,
      `Peso total do lote = (${singleSheetWeightG.toFixed(2)} × ${effectiveSheetsWithSpoilage}) / 1000 = ${totalWeightKg.toFixed(2)} kg`,
    ],
  };
}

export interface PrintCostInput {
  quantity: number; // tiragem
  posesPerSheet: number;
  setupSheets: number; // folhas de acerto
  paperCostPerSheet: number;
  processType: 'digital' | 'offset';
  duplex: boolean;
  digitalClickCost: number;
  offsetPlatesCount: number;
  offsetPlateCost: number;
  offsetPerThousandCost: number;
  finishingFixedCost: number;
  finishingUnitCost: number;
  markupPercent: number;
}

export interface PrintCostResult {
  productionSheets: number;
  totalSheets: number;
  paperCostTotal: number;
  impressionCostTotal: number;
  finishingCostTotal: number;
  productionCostTotal: number;
  unitCost: number;
  suggestedSaleTotal: number;
  suggestedSaleUnit: number;
  estimatedProfit: number;
  formulas: string[];
}

export function calculatePrintCost(input: PrintCostInput): PrintCostResult {
  const qty = Math.max(1, Math.round(input.quantity));
  const poses = Math.max(1, Math.round(input.posesPerSheet));
  const setup = Math.max(0, Math.round(input.setupSheets));
  const paperUnit = Math.max(0, input.paperCostPerSheet);

  const productionSheets = Math.ceil(qty / poses);
  const totalSheets = productionSheets + setup;
  const paperCostTotal = totalSheets * paperUnit;

  let impressionCostTotal = 0;
  let impFormula = '';
  if (input.processType === 'digital') {
    const sides = input.duplex ? 2 : 1;
    const click = Math.max(0, input.digitalClickCost);
    impressionCostTotal = totalSheets * sides * click;
    impFormula = `Impressão Digital = ${totalSheets} fls × ${sides} lado(s) × R$ ${click.toFixed(2)} = R$ ${impressionCostTotal.toFixed(2)}`;
  } else {
    const plates = Math.max(0, Math.round(input.offsetPlatesCount));
    const plateCost = Math.max(0, input.offsetPlateCost);
    const thousandCost = Math.max(0, input.offsetPerThousandCost);
    const thousands = Math.max(1, Math.ceil(totalSheets / 1000));
    impressionCostTotal = plates * plateCost + thousands * thousandCost;
    impFormula = `Offset = (${plates} chapas × R$ ${plateCost.toFixed(2)}) + (${thousands} milheiro(s) × R$ ${thousandCost.toFixed(2)}) = R$ ${impressionCostTotal.toFixed(2)}`;
  }

  const finishingCostTotal =
    Math.max(0, input.finishingFixedCost) + qty * Math.max(0, input.finishingUnitCost);

  const productionCostTotal = paperCostTotal + impressionCostTotal + finishingCostTotal;
  const unitCost = productionCostTotal / qty;
  const markup = Math.max(0, input.markupPercent);
  const suggestedSaleTotal = productionCostTotal * (1 + markup / 100);
  const suggestedSaleUnit = suggestedSaleTotal / qty;
  const estimatedProfit = suggestedSaleTotal - productionCostTotal;

  return {
    productionSheets,
    totalSheets,
    paperCostTotal,
    impressionCostTotal,
    finishingCostTotal,
    productionCostTotal,
    unitCost,
    suggestedSaleTotal,
    suggestedSaleUnit,
    estimatedProfit,
    formulas: [
      `Folhas líquidas = ⌈${qty} / ${poses}⌉ = ${productionSheets} fls (+ ${setup} acerto = ${totalSheets} fls)`,
      `Custo papel = ${totalSheets} × R$ ${paperUnit.toFixed(2)} = R$ ${paperCostTotal.toFixed(2)}`,
      impFormula,
      `Acabamento = R$ ${Math.max(0, input.finishingFixedCost).toFixed(2)} + (${qty} × R$ ${Math.max(0, input.finishingUnitCost).toFixed(2)}) = R$ ${finishingCostTotal.toFixed(2)}`,
      `Custo Total = R$ ${productionCostTotal.toFixed(2)} | Unitário = R$ ${unitCost.toFixed(4)}`,
      `Preço Sugerido (+${markup}%) = R$ ${suggestedSaleTotal.toFixed(2)} | Unitário = R$ ${suggestedSaleUnit.toFixed(4)}`,
    ],
  };
}

export interface SpineCalcInput {
  totalPages: number; // total pages in interior
  sheetThicknessMm: number; // single sheet caliper in mm (2 pages)
  coverAllowanceMm: number; // glue / cover board allowance in mm
  interiorWidthMm: number;
  interiorHeightMm: number;
  bleedMm: number;
}

export interface SpineCalcResult {
  sheetCount: number;
  interiorThicknessMm: number;
  spineWidthMm: number;
  openCoverWidthMm: number;
  openCoverHeightMm: number;
  openCoverWidthWithBleedMm: number;
  openCoverHeightWithBleedMm: number;
  formulas: string[];
}

export function calculateSpineAndCover(input: SpineCalcInput): SpineCalcResult {
  const pages = Math.max(2, Math.round(input.totalPages));
  const sheetCount = Math.ceil(pages / 2);
  const thickness = Math.max(0.02, input.sheetThicknessMm);
  const allowance = Math.max(0, input.coverAllowanceMm);
  const intW = Math.max(20, input.interiorWidthMm);
  const intH = Math.max(20, input.interiorHeightMm);
  const bleed = Math.max(0, input.bleedMm);

  const interiorThicknessMm = sheetCount * thickness;
  const spineWidthMm = interiorThicknessMm + allowance;
  const openCoverWidthMm = intW * 2 + spineWidthMm;
  const openCoverHeightMm = intH;
  const openCoverWidthWithBleedMm = openCoverWidthMm + bleed * 2;
  const openCoverHeightWithBleedMm = openCoverHeightMm + bleed * 2;

  return {
    sheetCount,
    interiorThicknessMm,
    spineWidthMm,
    openCoverWidthMm,
    openCoverHeightMm,
    openCoverWidthWithBleedMm,
    openCoverHeightWithBleedMm,
    formulas: [
      `Folhas do miolo = ⌈${pages} / 2⌉ = ${sheetCount} folhas`,
      `Miolo = ${sheetCount} × ${thickness.toFixed(3)} mm = ${interiorThicknessMm.toFixed(2)} mm`,
      `Lombada final = ${interiorThicknessMm.toFixed(2)} + ${allowance.toFixed(2)} mm = ${spineWidthMm.toFixed(2)} mm`,
      `Capa aberta (limpa) = (2 × ${intW}) + ${spineWidthMm.toFixed(2)} = ${openCoverWidthMm.toFixed(2)} × ${openCoverHeightMm.toFixed(1)} mm`,
      `Capa aberta com sangria (${bleed} mm) = ${openCoverWidthWithBleedMm.toFixed(2)} × ${openCoverHeightWithBleedMm.toFixed(1)} mm`,
    ],
  };
}

export interface AreaCalcInput {
  width: number;
  height: number;
  unit: 'cm' | 'mm' | 'm';
  quantity: number;
  pricePerM2: number;
  extraMarginCm?: number;
  minimumM2PerUnit?: number;
}

export interface AreaCalcResult {
  widthM: number;
  heightM: number;
  unitAreaM2: number;
  billableUnitAreaM2: number;
  totalAreaM2: number;
  totalPerimeterM: number;
  unitPrice: number;
  totalPrice: number;
  formulas: string[];
}

export function calculateGraphicArea(input: AreaCalcInput): AreaCalcResult {
  const factorToM = input.unit === 'm' ? 1 : input.unit === 'cm' ? 0.01 : 0.001;
  const extraM = Math.max(0, input.extraMarginCm || 0) * 0.01 * 2;
  const widthM = Math.max(0.001, input.width * factorToM + extraM);
  const heightM = Math.max(0.001, input.height * factorToM + extraM);
  const qty = Math.max(1, Math.round(input.quantity));
  const priceM2 = Math.max(0, input.pricePerM2);
  const minM2 = Math.max(0, input.minimumM2PerUnit || 0);

  const unitAreaM2 = widthM * heightM;
  const billableUnitAreaM2 = minM2 > 0 ? Math.max(minM2, unitAreaM2) : unitAreaM2;
  const totalAreaM2 = billableUnitAreaM2 * qty;
  const totalPerimeterM = 2 * (widthM + heightM) * qty;
  const unitPrice = billableUnitAreaM2 * priceM2;
  const totalPrice = unitPrice * qty;

  return {
    widthM,
    heightM,
    unitAreaM2,
    billableUnitAreaM2,
    totalAreaM2,
    totalPerimeterM,
    unitPrice,
    totalPrice,
    formulas: [
      `Dimensão em metros = ${widthM.toFixed(3)} m × ${heightM.toFixed(3)} m`,
      `Área unitária = ${widthM.toFixed(3)} × ${heightM.toFixed(3)} = ${unitAreaM2.toFixed(4)} m²`,
      `Área total (${qty} unid.) = ${billableUnitAreaM2.toFixed(4)} × ${qty} = ${totalAreaM2.toFixed(4)} m²`,
      `Perímetro total = 2 × (${widthM.toFixed(3)} + ${heightM.toFixed(3)}) × ${qty} = ${totalPerimeterM.toFixed(2)} m lineares`,
      `Valor total = ${totalAreaM2.toFixed(4)} m² × R$ ${priceM2.toFixed(2)} = R$ ${totalPrice.toFixed(2)}`,
    ],
  };
}

export interface MotherSheetSpec {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
}

export const STANDARD_MOTHER_SHEETS: MotherSheetSpec[] = [
  { id: 'bb', name: 'Folha BB (660×960 mm)', widthMm: 660, heightMm: 960 },
  { id: 'aa', name: 'Folha AA (760×1120 mm)', widthMm: 760, heightMm: 1120 },
  { id: 'germ', name: 'Germânico (640×880 mm)', widthMm: 640, heightMm: 880 },
  { id: 'sra3', name: 'SRA3 (320×450 mm)', widthMm: 320, heightMm: 450 },
  { id: 'a3plus', name: 'A3+ (330×483 mm)', widthMm: 330, heightMm: 483 },
  { id: 'a3', name: 'A3 (297×420 mm)', widthMm: 297, heightMm: 420 },
  { id: 'a4', name: 'A4 (210×297 mm)', widthMm: 210, heightMm: 297 },
];

export interface MaterialComparisonRow {
  sheetId: string;
  sheetName: string;
  sheetWidthMm: number;
  sheetHeightMm: number;
  poses: number;
  cols: number;
  rows: number;
  rotated: boolean;
  utilizationPercent: number;
  wastePercent: number;
  sheetsNeeded: number;
}

export function compareMaterialUtilization(params: {
  pieceWidthMm: number;
  pieceHeightMm: number;
  spacingMm: number;
  marginMm: number;
  allowRotation: boolean;
  quantityNeeded: number;
  sheets?: MotherSheetSpec[];
}): MaterialComparisonRow[] {
  const pw = Math.max(1, params.pieceWidthMm);
  const ph = Math.max(1, params.pieceHeightMm);
  const sp = Math.max(0, params.spacingMm);
  const mg = Math.max(0, params.marginMm);
  const qty = Math.max(1, Math.round(params.quantityNeeded));
  const sheets = params.sheets || STANDARD_MOTHER_SHEETS;

  const pieceArea = pw * ph;

  const rows: MaterialComparisonRow[] = sheets.map((s) => {
    const usableW = Math.max(0, s.widthMm - mg * 2);
    const usableH = Math.max(0, s.heightMm - mg * 2);

    const calcGrid = (w: number, h: number) => {
      if (usableW < w || usableH < h) return { cols: 0, rows: 0, count: 0 };
      const cols = Math.floor((usableW + sp) / (w + sp));
      const rCount = Math.floor((usableH + sp) / (h + sp));
      return { cols, rows: rCount, count: cols * rCount };
    };

    const normal = calcGrid(pw, ph);
    const rotated = params.allowRotation ? calcGrid(ph, pw) : { cols: 0, rows: 0, count: 0 };

    const useRot = rotated.count > normal.count;
    const best = useRot ? rotated : normal;
    const sheetArea = s.widthMm * s.heightMm;
    const util = sheetArea > 0 ? Math.min(100, ((best.count * pieceArea) / sheetArea) * 100) : 0;
    const waste = Math.max(0, 100 - util);
    const sheetsNeeded = best.count > 0 ? Math.ceil(qty / best.count) : 0;

    return {
      sheetId: s.id,
      sheetName: s.name,
      sheetWidthMm: s.widthMm,
      sheetHeightMm: s.heightMm,
      poses: best.count,
      cols: best.cols,
      rows: best.rows,
      rotated: useRot,
      utilizationPercent: Number(util.toFixed(1)),
      wastePercent: Number(waste.toFixed(1)),
      sheetsNeeded,
    };
  });

  return rows.sort((a, b) => {
    if (a.poses === 0 && b.poses > 0) return 1;
    if (b.poses === 0 && a.poses > 0) return -1;
    return b.utilizationPercent - a.utilizationPercent;
  });
}
