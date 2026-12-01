import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  Check,
  Copy,
  DollarSign,
  Info,
  Percent,
  RotateCw,
  Square,
} from 'lucide-react';
import {
  calculateGraphicArea,
  calculatePaperMetrics,
  calculatePrintCost,
  calculateSpineAndCover,
  compareMaterialUtilization,
  MotherSheetSpec,
  STANDARD_MOTHER_SHEETS,
} from '../../lib/graficaCalculators';
import { useHub } from '../../context/HubContext';

export type GraficaCalcId =
  | 'papel'
  | 'custo'
  | 'lombada'
  | 'area'
  | 'aproveitamento_material';

interface GraficaCalculatorsToolProps {
  calcId: GraficaCalcId;
  toolId: string;
}

const CALC_TABS: Array<{
  id: GraficaCalcId;
  toolId: string;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'papel', toolId: 'grafica_calc_papel', label: 'Papel e Resma', icon: Calculator },
  { id: 'custo', toolId: 'grafica_calc_custo', label: 'Custo de Impressão', icon: DollarSign },
  { id: 'lombada', toolId: 'grafica_calc_lombada', label: 'Lombada e Capa', icon: BookOpen },
  { id: 'area', toolId: 'grafica_calc_area', label: 'Área Gráfica (m²)', icon: Square },
  {
    id: 'aproveitamento_material',
    toolId: 'grafica_calc_aproveitamento_material',
    label: 'Comparativo de Folhas',
    icon: Percent,
  },
];

const PAPER_FORMAT_PRESETS = [
  { label: 'BB (660×960)', w: 660, h: 960 },
  { label: 'AA (760×1120)', w: 760, h: 1120 },
  { label: 'Germânico (640×880)', w: 640, h: 880 },
  { label: 'SRA3 (320×450)', w: 320, h: 450 },
  { label: 'A3+ (330×483)', w: 330, h: 483 },
  { label: 'A3 (297×420)', w: 297, h: 420 },
  { label: 'A4 (210×297)', w: 210, h: 297 },
];

const GSM_PRESETS = [75, 90, 115, 150, 250, 300];

const SPINE_PAPER_PRESETS = [
  { label: 'Offset 75g (0,095 mm)', caliper: 0.095 },
  { label: 'Offset 90g (0,112 mm)', caliper: 0.112 },
  { label: 'Pólen Soft 80g (0,110 mm)', caliper: 0.11 },
  { label: 'Couchê 90g (0,078 mm)', caliper: 0.078 },
  { label: 'Couchê 115g (0,098 mm)', caliper: 0.098 },
  { label: 'Couchê 150g (0,128 mm)', caliper: 0.128 },
];

const SPINE_ALLOWANCE_PRESETS = [
  { label: 'Brochura PUR (+0,8 mm)', value: 0.8 },
  { label: 'Lombada EVA (+1,2 mm)', value: 1.2 },
  { label: 'Capa Dura (+4,0 mm)', value: 4.0 },
  { label: 'Sem acréscimo (0 mm)', value: 0 },
];

const INTERIOR_SIZE_PRESETS = [
  { label: '140×210 mm', w: 140, h: 210 },
  { label: 'A5 (148×210)', w: 148, h: 210 },
  { label: '160×230 mm', w: 160, h: 230 },
  { label: 'A4 (210×297)', w: 210, h: 297 },
];

const AREA_PRESETS = [
  { label: 'Banner 80×120 cm', w: 80, h: 120, unit: 'cm' as const },
  { label: 'Faixa 300×70 cm', w: 300, h: 70, unit: 'cm' as const },
  { label: 'Adesivo A3 30×42 cm', w: 30, h: 42, unit: 'cm' as const },
  { label: 'Chapa ACM 200×100 cm', w: 200, h: 100, unit: 'cm' as const },
];

const PIECE_PRESETS = [
  { label: 'Cartão 90×50', w: 90, h: 50 },
  { label: 'Panfleto 100×140', w: 100, h: 140 },
  { label: 'A5 (148×210)', w: 148, h: 210 },
  { label: 'A4 (210×297)', w: 210, h: 297 },
  { label: 'Rótulo 80×40', w: 80, h: 40 },
];

const formatCurrency = (val: number) =>
  val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const GraficaCalculatorsTool: React.FC<GraficaCalculatorsToolProps> = ({
  calcId,
  toolId,
}) => {
  const { openTool, recordToolActivity } = useHub();
  const [activeCalc, setActiveCalc] = useState<GraficaCalcId>(calcId);
  const [copiedReport, setCopiedReport] = useState(false);

  useEffect(() => {
    setActiveCalc(calcId);
    setCopiedReport(false);
  }, [calcId]);

  // 1. Papel state
  const [sheetWidthMm, setSheetWidthMm] = useState<number>(660);
  const [sheetHeightMm, setSheetHeightMm] = useState<number>(960);
  const [gsm, setGsm] = useState<number>(115);
  const [packSheets, setPackSheets] = useState<number>(500);
  const [targetSheets, setTargetSheets] = useState<number>(1000);
  const [spoilagePercent, setSpoilagePercent] = useState<number>(5);
  const [subPieceW, setSubPieceW] = useState<number>(210);
  const [subPieceH, setSubPieceH] = useState<number>(297);

  // 2. Custo state
  const [costQty, setCostQty] = useState<number>(1000);
  const [costPoses, setCostPoses] = useState<number>(4);
  const [costSetupSheets, setCostSetupSheets] = useState<number>(15);
  const [costPaperPerSheet, setCostPaperPerSheet] = useState<number>(0.45);
  const [costProcessType, setCostProcessType] = useState<'digital' | 'offset'>('digital');
  const [costDuplex, setCostDuplex] = useState<boolean>(true);
  const [costDigitalClick, setCostDigitalClick] = useState<number>(0.35);
  const [costOffsetPlates, setCostOffsetPlates] = useState<number>(4);
  const [costOffsetPlatePrice, setCostOffsetPlatePrice] = useState<number>(35);
  const [costOffsetPerThousand, setCostOffsetPerThousand] = useState<number>(120);
  const [costFinishingFixed, setCostFinishingFixed] = useState<number>(25);
  const [costFinishingUnit, setCostFinishingUnit] = useState<number>(0.02);
  const [costMarkup, setCostMarkup] = useState<number>(60);

  // 3. Lombada state
  const [spinePages, setSpinePages] = useState<number>(160);
  const [spineCaliper, setSpineCaliper] = useState<number>(0.098);
  const [spineAllowance, setSpineAllowance] = useState<number>(0.8);
  const [spineIntW, setSpineIntW] = useState<number>(160);
  const [spineIntH, setSpineIntH] = useState<number>(230);
  const [spineBleed, setSpineBleed] = useState<number>(5);

  // 4. Área state
  const [areaW, setAreaW] = useState<number>(80);
  const [areaH, setAreaH] = useState<number>(120);
  const [areaUnit, setAreaUnit] = useState<'cm' | 'mm' | 'm'>('cm');
  const [areaQty, setAreaQty] = useState<number>(2);
  const [areaPriceM2, setAreaPriceM2] = useState<number>(65);
  const [areaExtraMarginCm, setAreaExtraMarginCm] = useState<number>(0);
  const [areaMinM2, setAreaMinM2] = useState<number>(0);

  // 5. Comparativo de material state
  const [matPieceW, setMatPieceW] = useState<number>(90);
  const [matPieceH, setMatPieceH] = useState<number>(50);
  const [matSpacing, setMatSpacing] = useState<number>(3);
  const [matMargin, setMatMargin] = useState<number>(8);
  const [matQtyNeeded, setMatQtyNeeded] = useState<number>(1000);
  const [matAllowRot, setMatAllowRot] = useState<boolean>(true);
  const [useCustomSheet, setUseCustomSheet] = useState<boolean>(false);
  const [customSheetName, setCustomSheetName] = useState<string>('Bobina / Chapa Especial');
  const [customSheetW, setCustomSheetW] = useState<number>(500);
  const [customSheetH, setCustomSheetH] = useState<number>(700);

  // Computed results
  const paperResult = useMemo(
    () =>
      calculatePaperMetrics({
        sheetWidthMm,
        sheetHeightMm,
        gsm,
        packSheets,
        targetSheets,
        spoilagePercent,
        pieceWidthMm: subPieceW,
        pieceHeightMm: subPieceH,
      }),
    [sheetWidthMm, sheetHeightMm, gsm, packSheets, targetSheets, spoilagePercent, subPieceW, subPieceH]
  );

  const costResult = useMemo(
    () =>
      calculatePrintCost({
        quantity: costQty,
        posesPerSheet: costPoses,
        setupSheets: costSetupSheets,
        paperCostPerSheet: costPaperPerSheet,
        processType: costProcessType,
        duplex: costDuplex,
        digitalClickCost: costDigitalClick,
        offsetPlatesCount: costOffsetPlates,
        offsetPlateCost: costOffsetPlatePrice,
        offsetPerThousandCost: costOffsetPerThousand,
        finishingFixedCost: costFinishingFixed,
        finishingUnitCost: costFinishingUnit,
        markupPercent: costMarkup,
      }),
    [
      costQty,
      costPoses,
      costSetupSheets,
      costPaperPerSheet,
      costProcessType,
      costDuplex,
      costDigitalClick,
      costOffsetPlates,
      costOffsetPlatePrice,
      costOffsetPerThousand,
      costFinishingFixed,
      costFinishingUnit,
      costMarkup,
    ]
  );

  const spineResult = useMemo(
    () =>
      calculateSpineAndCover({
        totalPages: spinePages,
        sheetThicknessMm: spineCaliper,
        coverAllowanceMm: spineAllowance,
        interiorWidthMm: spineIntW,
        interiorHeightMm: spineIntH,
        bleedMm: spineBleed,
      }),
    [spinePages, spineCaliper, spineAllowance, spineIntW, spineIntH, spineBleed]
  );

  const areaResult = useMemo(
    () =>
      calculateGraphicArea({
        width: areaW,
        height: areaH,
        unit: areaUnit,
        quantity: areaQty,
        pricePerM2: areaPriceM2,
        extraMarginCm: areaExtraMarginCm,
        minimumM2PerUnit: areaMinM2,
      }),
    [areaW, areaH, areaUnit, areaQty, areaPriceM2, areaExtraMarginCm, areaMinM2]
  );

  const materialRows = useMemo(() => {
    const sheets: MotherSheetSpec[] = [...STANDARD_MOTHER_SHEETS];
    if (useCustomSheet && customSheetW > 0 && customSheetH > 0) {
      sheets.push({
        id: 'custom',
        name: `${customSheetName || 'Personalizado'} (${customSheetW}×${customSheetH} mm)`,
        widthMm: customSheetW,
        heightMm: customSheetH,
      });
    }
    return compareMaterialUtilization({
      pieceWidthMm: matPieceW,
      pieceHeightMm: matPieceH,
      spacingMm: matSpacing,
      marginMm: matMargin,
      allowRotation: matAllowRot,
      quantityNeeded: matQtyNeeded,
      sheets,
    });
  }, [
    matPieceW,
    matPieceH,
    matSpacing,
    matMargin,
    matAllowRot,
    matQtyNeeded,
    useCustomSheet,
    customSheetName,
    customSheetW,
    customSheetH,
  ]);

  const activeFormulas: string[] = useMemo(() => {
    if (activeCalc === 'papel') return paperResult.formulas;
    if (activeCalc === 'custo') return costResult.formulas;
    if (activeCalc === 'lombada') return spineResult.formulas;
    if (activeCalc === 'area') return areaResult.formulas;
    const best = materialRows.find((r) => r.poses > 0);
    return [
      `Área útil da folha = (Largura − 2 × ${matMargin} mm) × (Altura − 2 × ${matMargin} mm)`,
      `Colunas = ⌊(Área útil Larg + ${matSpacing}) / (Peça L + ${matSpacing})⌋ | Linhas = ⌊(Área útil Alt + ${matSpacing}) / (Peça A + ${matSpacing})⌋`,
      `Aproveitamento (%) = ((Poses × ${matPieceW} × ${matPieceH}) / (Folha L × Folha A)) × 100`,
      best
        ? `Melhor formato atual: ${best.sheetName} com ${best.poses} poses (${best.cols}×${best.rows}${best.rotated ? ', rotacionado 90°' : ''}) = ${best.utilizationPercent.toFixed(1)}% de aproveitamento`
        : 'Nenhuma folha mãe comporta a peça com as margens informadas.',
    ];
  }, [
    activeCalc,
    paperResult.formulas,
    costResult.formulas,
    spineResult.formulas,
    areaResult.formulas,
    materialRows,
    matMargin,
    matSpacing,
    matPieceW,
    matPieceH,
  ]);

  const handleCopyMemorial = async () => {
    const title = CALC_TABS.find((t) => t.id === activeCalc)?.label || 'Cálculo Gráfico';
    const text = [`STALO HUB · ${title}`, ...activeFormulas].join('\n');
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedReport(true);
      recordToolActivity(toolId, 0, 'sucesso', `Memorial copiado (${title})`);
      setTimeout(() => setCopiedReport(false), 2200);
    } catch {
      recordToolActivity(toolId, 0, 'sucesso', `Cálculo registrado (${title})`);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2200);
    }
  };

  const handleSwitchCalc = (tab: (typeof CALC_TABS)[number]) => {
    setActiveCalc(tab.id);
    openTool(tab.toolId);
  };

  // Input base class
  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';
  const cardCls =
    'rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5';

  // Cost proportion percentages
  const costTotal = Math.max(0.0001, costResult.productionCostTotal);
  const paperShare = (costResult.paperCostTotal / costTotal) * 100;
  const impShare = (costResult.impressionCostTotal / costTotal) * 100;
  const finShare = (costResult.finishingCostTotal / costTotal) * 100;

  // Top material row for visual diagram
  const bestMaterial = materialRows.find((r) => r.poses > 0) || materialRows[0];

  return (
    <div className="space-y-5">
      {/* Quick Calculator Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CALC_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeCalc === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchCalc(tab)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-white/90 dark:bg-[#0e192d]/90 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleCopyMemorial}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          {copiedReport ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-emerald-600 dark:text-emerald-400">Memorial copiado</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-blue-500" />
              <span>Copiar memorial</span>
            </>
          )}
        </button>
      </div>

      {/* ======================================================= */}
      {/* 1. CALCULADORA DE PAPEL                                  */}
      {/* ======================================================= */}
      {activeCalc === 'papel' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Parâmetros da Folha e Tiragem
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calcule peso por folha, peso da resma, quebra e corte em formato derivado.
              </p>
            </div>

            <div>
              <span className={labelCls}>Formatos de folha padrão (mm)</span>
              <div className="flex flex-wrap gap-1.5">
                {PAPER_FORMAT_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setSheetWidthMm(p.w);
                      setSheetHeightMm(p.h);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                      sheetWidthMm === p.w && sheetHeightMm === p.h
                        ? 'bg-blue-600/10 border-blue-500/50 text-blue-600 dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-blue-500/40'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Largura da folha (mm)</label>
                <input
                  type="number"
                  min={10}
                  value={sheetWidthMm}
                  onChange={(e) => setSheetWidthMm(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Altura da folha (mm)</label>
                <input
                  type="number"
                  min={10}
                  value={sheetHeightMm}
                  onChange={(e) => setSheetHeightMm(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Gramatura (g/m²)
                </label>
                <div className="flex gap-1">
                  {GSM_PRESETS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGsm(g)}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-mono border cursor-pointer ${
                        gsm === g
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {g}g
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                min={20}
                value={gsm}
                onChange={(e) => setGsm(Number(e.target.value) || 0)}
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Folhas / pacote</label>
                <input
                  type="number"
                  min={1}
                  value={packSheets}
                  onChange={(e) => setPackSheets(Number(e.target.value) || 1)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Folhas úteis</label>
                <input
                  type="number"
                  min={1}
                  value={targetSheets}
                  onChange={(e) => setTargetSheets(Number(e.target.value) || 1)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Quebra (%)</label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={spoilagePercent}
                  onChange={(e) => setSpoilagePercent(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                Sub-corte em formato derivado (opcional)
              </span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Largura peça (mm)</label>
                  <input
                    type="number"
                    min={0}
                    value={subPieceW}
                    onChange={(e) => setSubPieceW(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Altura peça (mm)</label>
                  <input
                    type="number"
                    min={0}
                    value={subPieceH}
                    onChange={(e) => setSubPieceH(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Área de 1 folha
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {paperResult.sheetAreaM2.toFixed(4)} m²
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Peso de 1 folha
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1">
                  {paperResult.singleSheetWeightG.toFixed(2)} g
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Peso pacote ({packSheets} fls)
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {paperResult.packWeightKg.toFixed(2)} kg
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Folhas c/ quebra
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
                  {paperResult.effectiveSheetsWithSpoilage.toLocaleString('pt-BR')} fls
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Peso total do lote
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                  {paperResult.totalWeightKg.toFixed(2)} kg
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Área total do lote
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {paperResult.totalAreaM2.toFixed(2)} m²
                </p>
              </div>
            </div>

            {subPieceW > 0 && subPieceH > 0 && (
              <div className={cardCls}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Rendimento em formato derivado ({subPieceW}×{subPieceH} mm)
                    </h4>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                      Melhor corte: <span className="font-mono text-blue-600 dark:text-blue-400">{paperResult.piecesPerSheetBest} peças por folha</span>{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        (Normal: {paperResult.piecesPerSheetNormal} · Rotacionado 90°: {paperResult.piecesPerSheetRotated})
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      Total no lote c/ quebra
                    </span>
                    <span className="text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {(paperResult.piecesPerSheetBest * paperResult.effectiveSheetsWithSpoilage).toLocaleString('pt-BR')} peças
                    </span>
                  </div>
                </div>
              </div>
            )}

            <FormulasPanel formulas={activeFormulas} />
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* 2. CALCULADORA DE CUSTO DE IMPRESSÃO                     */}
      {/* ======================================================= */}
      {activeCalc === 'custo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Estrutura de Custos e Margem
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Formação exata de orçamento para impressão digital (clique) ou offset.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCostProcessType('digital')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  costProcessType === 'digital'
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Digital (Clique)
              </button>
              <button
                type="button"
                onClick={() => setCostProcessType('offset')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  costProcessType === 'offset'
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                Offset (Chapas)
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Tiragem (un)</label>
                <input
                  type="number"
                  min={1}
                  value={costQty}
                  onChange={(e) => setCostQty(Number(e.target.value) || 1)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Poses / folha</label>
                <input
                  type="number"
                  min={1}
                  value={costPoses}
                  onChange={(e) => setCostPoses(Number(e.target.value) || 1)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Fls acerto</label>
                <input
                  type="number"
                  min={0}
                  value={costSetupSheets}
                  onChange={(e) => setCostSetupSheets(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Papel / folha (R$)</label>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={costPaperPerSheet}
                  onChange={(e) => setCostPaperPerSheet(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Markup / Margem (%)</label>
                <input
                  type="number"
                  min={0}
                  step={5}
                  value={costMarkup}
                  onChange={(e) => setCostMarkup(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>

            {costProcessType === 'digital' ? (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div>
                  <label className={labelCls}>Custo clique / lado (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    value={costDigitalClick}
                    onChange={(e) => setCostDigitalClick(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={costDuplex}
                      onChange={(e) => setCostDuplex(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Frente e verso (4×4)</span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div>
                  <label className={labelCls}>Nº chapas</label>
                  <input
                    type="number"
                    min={0}
                    value={costOffsetPlates}
                    onChange={(e) => setCostOffsetPlates(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Chapa (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={costOffsetPlatePrice}
                    onChange={(e) => setCostOffsetPlatePrice(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Milheiro (R$)</label>
                  <input
                    type="number"
                    min={0}
                    step={5}
                    value={costOffsetPerThousand}
                    onChange={(e) => setCostOffsetPerThousand(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div>
                <label className={labelCls}>Acabamento fixo (R$)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={costFinishingFixed}
                  onChange={(e) => setCostFinishingFixed(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Acabamento unit. (R$)</label>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={costFinishingUnit}
                  onChange={(e) => setCostFinishingUnit(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Folhas necessárias
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {costResult.totalSheets} fls
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {costResult.productionSheets} líq. + {costSetupSheets} acerto
                </span>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Custo de produção
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {formatCurrency(costResult.productionCostTotal)}
                </p>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {formatCurrency(costResult.unitCost)} / un
                </span>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Venda sugerida (+{costMarkup}%)
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                  {formatCurrency(costResult.suggestedSaleTotal)}
                </p>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {formatCurrency(costResult.suggestedSaleUnit)} / un
                </span>
              </div>
            </div>

            {/* Breakdown Bar */}
            <div className={cardCls}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Composição do custo de produção
                </h4>
                <span className="text-xs font-semibold font-mono text-blue-600 dark:text-blue-400">
                  Lucro estimado: {formatCurrency(costResult.estimatedProfit)}
                </span>
              </div>
              <div className="h-3 w-full rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 flex">
                <div
                  style={{ width: `${paperShare}%` }}
                  className="bg-blue-500 h-full"
                  title="Papel"
                />
                <div
                  style={{ width: `${impShare}%` }}
                  className="bg-indigo-500 h-full"
                  title="Impressão"
                />
                <div
                  style={{ width: `${finShare}%` }}
                  className="bg-violet-500 h-full"
                  title="Acabamento"
                />
              </div>
              <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 shrink-0" />
                  <span className="text-slate-600 dark:text-slate-400">
                    Papel: <strong className="font-mono text-slate-900 dark:text-white">{formatCurrency(costResult.paperCostTotal)}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 shrink-0" />
                  <span className="text-slate-600 dark:text-slate-400">
                    Impressão: <strong className="font-mono text-slate-900 dark:text-white">{formatCurrency(costResult.impressionCostTotal)}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-sm bg-violet-500 shrink-0" />
                  <span className="text-slate-600 dark:text-slate-400">
                    Acabam.: <strong className="font-mono text-slate-900 dark:text-white">{formatCurrency(costResult.finishingCostTotal)}</strong>
                  </span>
                </div>
              </div>
            </div>

            <FormulasPanel formulas={activeFormulas} />
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* 3. CALCULADORA DE LOMBADA E CAPA ABERTA                  */}
      {/* ======================================================= */}
      {activeCalc === 'lombada' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Especificação do Livro / Revista
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Calcule espessura exata da lombada e medidas da capa aberta com sangria.
              </p>
            </div>

            <div>
              <label className={labelCls}>Total de páginas do miolo</label>
              <input
                type="number"
                min={4}
                step={2}
                value={spinePages}
                onChange={(e) => setSpinePages(Number(e.target.value) || 4)}
                className={inputCls}
              />
            </div>

            <div>
              <span className={labelCls}>Espessura por folha (caliper do papel)</span>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {SPINE_PAPER_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setSpineCaliper(p.caliper)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      Math.abs(spineCaliper - p.caliper) < 0.001
                        ? 'bg-blue-600/10 border-blue-500/50 text-blue-600 dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={0.02}
                step={0.005}
                value={spineCaliper}
                onChange={(e) => setSpineCaliper(Number(e.target.value) || 0.08)}
                className={inputCls}
              />
            </div>

            <div>
              <span className={labelCls}>Acréscimo de cola / encadernação (mm)</span>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {SPINE_ALLOWANCE_PRESETS.map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => setSpineAllowance(a.value)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      Math.abs(spineAllowance - a.value) < 0.05
                        ? 'bg-blue-600/10 border-blue-500/50 text-blue-600 dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={0}
                step={0.1}
                value={spineAllowance}
                onChange={(e) => setSpineAllowance(Number(e.target.value) || 0)}
                className={inputCls}
              />
            </div>

            <div>
              <span className={labelCls}>Formato do miolo fechado (mm)</span>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {INTERIOR_SIZE_PRESETS.map((s) => (
                  <button
                    key={s.label}
                    type="button"
                    onClick={() => {
                      setSpineIntW(s.w);
                      setSpineIntH(s.h);
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      spineIntW === s.w && spineIntH === s.h
                        ? 'bg-blue-600/10 border-blue-500/50 text-blue-600 dark:text-blue-300'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Largura (mm)</label>
                  <input
                    type="number"
                    min={40}
                    value={spineIntW}
                    onChange={(e) => setSpineIntW(Number(e.target.value) || 40)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Altura (mm)</label>
                  <input
                    type="number"
                    min={40}
                    value={spineIntH}
                    onChange={(e) => setSpineIntH(Number(e.target.value) || 40)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Sangria (mm)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={spineBleed}
                    onChange={(e) => setSpineBleed(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Folhas miolo
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {spineResult.sheetCount}
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Lombada final
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1">
                  {spineResult.spineWidthMm.toFixed(2)} mm
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Capa limpa
                </span>
                <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {spineResult.openCoverWidthMm.toFixed(1)}×{spineResult.openCoverHeightMm.toFixed(0)}
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Capa c/ sangria
                </span>
                <p className="text-base font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
                  {spineResult.openCoverWidthWithBleedMm.toFixed(1)}×{spineResult.openCoverHeightWithBleedMm.toFixed(0)}
                </p>
              </div>
            </div>

            {/* SVG Open Cover Diagram */}
            <div className={cardCls}>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Diagrama Técnico da Capa Aberta (mm)
                </h4>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Sangria: {spineBleed} mm por lado
                </span>
              </div>
              <OpenCoverSvg
                interiorW={spineIntW}
                interiorH={spineIntH}
                spineW={spineResult.spineWidthMm}
                bleed={spineBleed}
              />
            </div>

            <FormulasPanel formulas={activeFormulas} />
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* 4. CALCULADORA DE ÁREA GRÁFICA (M²)                      */}
      {/* ======================================================= */}
      {activeCalc === 'area' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Medidas para Lona, Adesivo e Comunicação Visual
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Cálculo automático em m², metros lineares de perímetro e preço final.
              </p>
            </div>

            <div>
              <span className={labelCls}>Exemplos rápidos</span>
              <div className="flex flex-wrap gap-1.5">
                {AREA_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setAreaW(p.w);
                      setAreaH(p.h);
                      setAreaUnit(p.unit);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-blue-500/40 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={labelCls}>Largura</label>
                <input
                  type="number"
                  min={0.01}
                  step={0.1}
                  value={areaW}
                  onChange={(e) => setAreaW(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Altura</label>
                <input
                  type="number"
                  min={0.01}
                  step={0.1}
                  value={areaH}
                  onChange={(e) => setAreaH(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Unidade</label>
                <select
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value as 'cm' | 'mm' | 'm')}
                  className={inputCls}
                >
                  <option value="cm">cm</option>
                  <option value="mm">mm</option>
                  <option value="m">m</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Quantidade</label>
                <input
                  type="number"
                  min={1}
                  value={areaQty}
                  onChange={(e) => setAreaQty(Number(e.target.value) || 1)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Valor por m² (R$)</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={areaPriceM2}
                  onChange={(e) => setAreaPriceM2(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
              <div>
                <label className={labelCls}>Borda / bainha extra por lado (cm)</label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={areaExtraMarginCm}
                  onChange={(e) => setAreaExtraMarginCm(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Cobrança mínima por peça (m²)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={areaMinM2}
                  onChange={(e) => setAreaMinM2(Number(e.target.value) || 0)}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Medida final (m)
                </span>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {areaResult.widthM.toFixed(2)} × {areaResult.heightM.toFixed(2)} m
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Área unitária
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1">
                  {areaResult.unitAreaM2.toFixed(4)} m²
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Área total ({areaQty} un)
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
                  {areaResult.totalAreaM2.toFixed(4)} m²
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Perímetro total
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {areaResult.totalPerimeterM.toFixed(2)} m
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Valor unitário
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {formatCurrency(areaResult.unitPrice)}
                </p>
              </div>
              <div className={cardCls}>
                <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total estimado
                </span>
                <p className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                  {formatCurrency(areaResult.totalPrice)}
                </p>
              </div>
            </div>

            <FormulasPanel formulas={activeFormulas} />
          </div>
        </div>
      )}

      {/* ======================================================= */}
      {/* 5. CALCULADORA COMPARATIVA DE APROVEITAMENTO DE MATERIAL  */}
      {/* ======================================================= */}
      {activeCalc === 'aproveitamento_material' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Dimensões da Peça e Parâmetros de Corte
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Compara automaticamente AA, BB, Germânico, SRA3, A3+, A3 e A4 para apontar o menor desperdício.
                </p>
              </div>

              <div>
                <span className={labelCls}>Formatos de peça comuns (mm)</span>
                <div className="flex flex-wrap gap-1.5">
                  {PIECE_PRESETS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setMatPieceW(p.w);
                        setMatPieceH(p.h);
                      }}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                        matPieceW === p.w && matPieceH === p.h
                          ? 'bg-blue-600/10 border-blue-500/50 text-blue-600 dark:text-blue-300'
                          : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Largura peça c/ sangria (mm)</label>
                  <input
                    type="number"
                    min={5}
                    value={matPieceW}
                    onChange={(e) => setMatPieceW(Number(e.target.value) || 5)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Altura peça c/ sangria (mm)</label>
                  <input
                    type="number"
                    min={5}
                    value={matPieceH}
                    onChange={(e) => setMatPieceH(Number(e.target.value) || 5)}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Espaço corte (mm)</label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={matSpacing}
                    onChange={(e) => setMatSpacing(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Margem folha (mm)</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={matMargin}
                    onChange={(e) => setMatMargin(Number(e.target.value) || 0)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tiragem (un)</label>
                  <input
                    type="number"
                    min={1}
                    value={matQtyNeeded}
                    onChange={(e) => setMatQtyNeeded(Number(e.target.value) || 1)}
                    className={inputCls}
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={matAllowRot}
                  onChange={(e) => setMatAllowRot(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <RotateCw className="w-3.5 h-3.5 text-blue-500" />
                <span>Permitir rotação automática 90° para maior rendimento</span>
              </label>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useCustomSheet}
                    onChange={(e) => setUseCustomSheet(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Incluir formato personalizado na comparação</span>
                </label>

                {useCustomSheet && (
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={customSheetName}
                      onChange={(e) => setCustomSheetName(e.target.value)}
                      placeholder="Nome"
                      className={inputCls}
                    />
                    <input
                      type="number"
                      min={20}
                      value={customSheetW}
                      onChange={(e) => setCustomSheetW(Number(e.target.value) || 20)}
                      placeholder="Larg mm"
                      className={inputCls}
                    />
                    <input
                      type="number"
                      min={20}
                      value={customSheetH}
                      onChange={(e) => setCustomSheetH(Number(e.target.value) || 20)}
                      placeholder="Alt mm"
                      className={inputCls}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Best Sheet SVG Preview */}
            <div className={`lg:col-span-7 space-y-4 ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Melhor aproveitamento encontrado
                  </span>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {bestMaterial && bestMaterial.poses > 0
                      ? `${bestMaterial.sheetName} · ${bestMaterial.poses} poses (${bestMaterial.utilizationPercent.toFixed(1)}%)`
                      : 'Peça excede área útil disponível'}
                  </h4>
                </div>
                {bestMaterial && bestMaterial.poses > 0 && (
                  <div className="text-right">
                    <span className="text-xs text-slate-500 dark:text-slate-400 block">
                      Folhas para {matQtyNeeded.toLocaleString('pt-BR')} un.
                    </span>
                    <span className="text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {bestMaterial.sheetsNeeded} folhas
                    </span>
                  </div>
                )}
              </div>

              {bestMaterial && (
                <BestSheetSvg
                  row={bestMaterial}
                  pieceW={matPieceW}
                  pieceH={matPieceH}
                  marginMm={matMargin}
                  spacingMm={matSpacing}
                />
              )}
            </div>
          </div>

          {/* Ranking Table */}
          <div className={cardCls}>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Ranking comparativo de folhas mãe
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-semibold">Formato</th>
                    <th className="py-2.5 px-3 font-semibold">Poses / fl</th>
                    <th className="py-2.5 px-3 font-semibold">Grade</th>
                    <th className="py-2.5 px-3 font-semibold">Orientação</th>
                    <th className="py-2.5 px-3 font-semibold w-44">Aproveitamento</th>
                    <th className="py-2.5 px-3 font-semibold">Desperdício</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">Folhas p/ tiragem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {materialRows.map((row, idx) => (
                    <tr
                      key={row.sheetId}
                      className={
                        idx === 0 && row.poses > 0
                          ? 'bg-emerald-500/5 dark:bg-emerald-500/10'
                          : ''
                      }
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">
                        {row.sheetName}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold tabular-nums text-blue-600 dark:text-blue-400">
                        {row.poses}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {row.poses > 0 ? `${row.cols}×${row.rows}` : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                        {row.poses === 0 ? 'Não cabe' : row.rotated ? 'Rotac. 90°' : 'Normal'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${row.utilizationPercent}%` }}
                              className={`h-full ${
                                idx === 0 && row.poses > 0 ? 'bg-emerald-500' : 'bg-blue-500'
                              }`}
                            />
                          </div>
                          <span className="font-mono tabular-nums w-11 text-right font-semibold text-slate-900 dark:text-white">
                            {row.utilizationPercent.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {row.wastePercent.toFixed(1)}%
                      </td>
                      <td className="py-2.5 pl-3 font-mono tabular-nums text-right font-semibold text-slate-900 dark:text-white">
                        {row.poses > 0 ? `${row.sheetsNeeded} fls` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <FormulasPanel formulas={activeFormulas} />
        </div>
      )}
    </div>
  );
};

const FormulasPanel: React.FC<{ formulas: string[] }> = ({ formulas }) => (
  <div className="rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5 space-y-2.5">
    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
      <Info className="w-3.5 h-3.5 text-blue-500" />
      <span>Fórmulas aplicadas e conferência</span>
    </div>
    <ul className="space-y-1.5">
      {formulas.map((f, i) => (
        <li
          key={i}
          className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-[#091224] border border-slate-200/80 dark:border-slate-800/80 rounded-lg px-3 py-2"
        >
          {f}
        </li>
      ))}
    </ul>
  </div>
);

const OpenCoverSvg: React.FC<{
  interiorW: number;
  interiorH: number;
  spineW: number;
  bleed: number;
}> = ({ interiorW, interiorH, spineW, bleed }) => {
  const totalW = Math.max(40, interiorW * 2 + spineW + bleed * 2);
  const totalH = Math.max(40, interiorH + bleed * 2);
  const vbW = 540;
  const vbH = 220;
  const pad = 22;
  const scale = Math.min((vbW - pad * 2) / totalW, (vbH - pad * 2) / totalH);

  const drawW = totalW * scale;
  const drawH = totalH * scale;
  const startX = (vbW - drawW) / 2;
  const startY = (vbH - drawH) / 2;

  const bPx = bleed * scale;
  const intWPx = interiorW * scale;
  const spineWPx = Math.max(4, spineW * scale);
  const intHPx = interiorH * scale;

  const cleanX = startX + bPx;
  const cleanY = startY + bPx;
  const spineX = cleanX + intWPx;
  const frontX = spineX + spineWPx;

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className="w-full h-52 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800"
    >
      {/* Bleed Outer Box */}
      <rect
        x={startX}
        y={startY}
        width={drawW}
        height={drawH}
        fill="none"
        stroke="#ef4444"
        strokeDasharray="4 3"
        strokeWidth={1.2}
      />
      {/* Contracapa */}
      <rect
        x={cleanX}
        y={cleanY}
        width={intWPx}
        height={intHPx}
        fill="rgba(59,130,246,0.10)"
        stroke="#3b82f6"
        strokeWidth={1.2}
      />
      {/* Lombada */}
      <rect
        x={spineX}
        y={cleanY}
        width={spineWPx}
        height={intHPx}
        fill="rgba(99,102,241,0.28)"
        stroke="#6366f1"
        strokeWidth={1.4}
      />
      {/* Capa Frente */}
      <rect
        x={frontX}
        y={cleanY}
        width={intWPx}
        height={intHPx}
        fill="rgba(59,130,246,0.10)"
        stroke="#3b82f6"
        strokeWidth={1.2}
      />
      <text
        x={cleanX + intWPx / 2}
        y={cleanY + intHPx / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-slate-700 dark:fill-slate-200 text-[10px] font-semibold"
      >
        Contracapa ({interiorW} mm)
      </text>
      <text
        x={frontX + intWPx / 2}
        y={cleanY + intHPx / 2}
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-slate-700 dark:fill-slate-200 text-[10px] font-semibold"
      >
        Capa ({interiorW} mm)
      </text>
      <text
        x={spineX + spineWPx / 2}
        y={startY - 6}
        textAnchor="middle"
        className="fill-indigo-600 dark:fill-indigo-400 text-[10px] font-mono font-bold"
      >
        Lombada {spineW.toFixed(2)} mm
      </text>
    </svg>
  );
};

const BestSheetSvg: React.FC<{
  row: {
    sheetWidthMm: number;
    sheetHeightMm: number;
    cols: number;
    rows: number;
    poses: number;
    rotated: boolean;
  };
  pieceW: number;
  pieceH: number;
  marginMm: number;
  spacingMm: number;
}> = ({ row, pieceW, pieceH, marginMm, spacingMm }) => {
  const vbW = 500;
  const vbH = 220;
  const pad = 16;
  const scale = Math.min(
    (vbW - pad * 2) / Math.max(1, row.sheetWidthMm),
    (vbH - pad * 2) / Math.max(1, row.sheetHeightMm)
  );
  const sw = row.sheetWidthMm * scale;
  const sh = row.sheetHeightMm * scale;
  const ox = (vbW - sw) / 2;
  const oy = (vbH - sh) / 2;

  const itemW = (row.rotated ? pieceH : pieceW) * scale;
  const itemH = (row.rotated ? pieceW : pieceH) * scale;
  const mg = marginMm * scale;
  const sp = spacingMm * scale;

  const rects: Array<{ x: number; y: number }> = [];
  if (row.poses > 0) {
    for (let r = 0; r < row.rows; r++) {
      for (let c = 0; c < row.cols; c++) {
        rects.push({
          x: ox + mg + c * (itemW + sp),
          y: oy + mg + r * (itemH + sp),
        });
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className="w-full h-52 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800"
    >
      <rect
        x={ox}
        y={oy}
        width={sw}
        height={sh}
        fill="rgba(148,163,184,0.08)"
        stroke="#64748b"
        strokeWidth={1.2}
      />
      {mg > 0 && (
        <rect
          x={ox + mg}
          y={oy + mg}
          width={Math.max(0, sw - mg * 2)}
          height={Math.max(0, sh - mg * 2)}
          fill="none"
          stroke="#94a3b8"
          strokeDasharray="3 3"
          strokeWidth={0.8}
        />
      )}
      {rects.map((pt, idx) => (
        <rect
          key={idx}
          x={pt.x}
          y={pt.y}
          width={Math.max(1, itemW)}
          height={Math.max(1, itemH)}
          fill="rgba(59,130,246,0.22)"
          stroke="#3b82f6"
          strokeWidth={0.9}
        />
      ))}
    </svg>
  );
};
