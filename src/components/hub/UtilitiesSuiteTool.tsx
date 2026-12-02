import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Box,
  Calculator,
  Check,
  Copy,
  Delete,
  Download,
  FileText,
  Percent,
  Plus,
  QrCode,
  Ruler,
  Square,
  Trash2,
} from 'lucide-react';
import {
  calculateGeometryArea,
  calculatePercentageMode,
  calculateVolumeAndCubage,
  convertUnitValue,
  evaluateMathExpression,
  generateQrCodeAssets,
  GeometryShape,
  PAPER_SIZES_REFERENCE,
  PercentageMode,
  UNIT_CATEGORIES,
  UnitCategoryId,
  rgbToCmyk,
  cmykToRgb,
  rgbToHex,
  hexToRgb,
  rgbToHsl,
  findNearestPantone,
  analyzePrintCompatibility,
  PANTONE_REFERENCE_LIBRARY,
} from '../../lib/utilitiesEngine';
import JSZip from 'jszip';
import { UtilityToolMode } from '../../types/hub';
import { useHub } from '../../context/HubContext';

interface UtilitiesSuiteToolProps {
  mode: UtilityToolMode;
  toolId: string;
}

export const UtilitiesSuiteTool: React.FC<UtilitiesSuiteToolProps> = ({
  mode,
  toolId,
}) => {
  const { recordToolActivity, registerSessionArtifact } = useHub();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // 1. Calculator state
  const [calcExpr, setCalcExpr] = useState<string>('1250 * 0.85');
  const [calcMemory, setCalcMemory] = useState<number>(0);
  const [calcLog, setCalcLog] = useState<Array<{ expr: string; result: string }>>([]);

  // 2. Unit converter state
  const [unitCat, setUnitCat] = useState<UnitCategoryId>('comprimento');
  const [unitVal, setUnitVal] = useState<number>(100);
  const [fromUnit, setFromUnit] = useState<string>('cm');
  const [toUnit, setToUnit] = useState<string>('mm');

  // 3. Percentage state
  const [pctMode, setPctMode] = useState<PercentageMode>('of');
  const [pctA, setPctA] = useState<number>(15);
  const [pctB, setPctB] = useState<number>(480);
  const [pctC, setPctC] = useState<number>(1000);

  // 4. Area geometry state
  const [geoShape, setGeoShape] = useState<GeometryShape>('retangulo');
  const [geoUnit, setGeoUnit] = useState<'mm' | 'cm' | 'm'>('cm');
  const [geoA, setGeoA] = useState<number>(50);
  const [geoB, setGeoB] = useState<number>(80);
  const [geoC, setGeoC] = useState<number>(40);
  const [compositeAreas, setCompositeAreas] = useState<
    Array<{ id: string; label: string; areaM2: number }>
  >([]);

  // 5. Volume state
  const [volShape, setVolShape] = useState<'caixa' | 'cilindro'>('caixa');
  const [volL, setVolL] = useState<number>(40);
  const [volW, setVolW] = useState<number>(30);
  const [volH, setVolH] = useState<number>(25);
  const [volR, setVolR] = useState<number>(15);
  const [volQty, setVolQty] = useState<number>(10);
  const [volCubicFactor, setVolCubicFactor] = useState<number>(300); // padrão rodoviário 300 kg/m³

  // 6. QR Code state
  const [qrMode, setQrMode] = useState<'texto' | 'wifi' | 'whatsapp'>('texto');
  const [qrText, setQrText] = useState<string>('https://stalohub.app');
  const [wifiSsid, setWifiSsid] = useState<string>('STALO_GRAFICA');
  const [wifiPass, setWifiPass] = useState<string>('senha1234');
  const [wifiSec, setWifiSec] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [waPhone, setWaPhone] = useState<string>('5511999999999');
  const [waMsg, setWaMsg] = useState<string>('Olá! Gostaria de solicitar um orçamento.');
  const [qrDark, setQrDark] = useState<string>('#0f172a');
  const [qrLight, setQrLight] = useState<string>('#ffffff');
  const [qrEcc, setQrEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [qrMargin, setQrMargin] = useState<number>(2);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [qrPngUrl, setQrPngUrl] = useState<string>('');
  const [qrErr, setQrErr] = useState<string | null>(null);
  const [qrGenMode, setQrGenMode] = useState<'single' | 'batch'>('single');
  const [qrLogoUrl, setQrLogoUrl] = useState<string | null>(null);
  const [qrBatchText, setQrBatchText] = useState<string>('https://stalohub.app/item-1\nhttps://stalohub.app/item-2\nhttps://stalohub.app/item-3');
  const [isGeneratingBatch, setIsGeneratingBatch] = useState<boolean>(false);

  // 7. Ruler state
  const [rulerPpi, setRulerPpi] = useState<number>(96);
  const [rulerOrientation, setRulerOrientation] = useState<'cm' | 'in'>('cm');

  // Color Converter & Sampler state
  const [colorR, setColorR] = useState<number>(30);
  const [colorG, setColorG] = useState<number>(130);
  const [colorB, setColorB] = useState<number>(240);
  const [sampledImageSrc, setSampledImageSrc] = useState<string | null>(null);
  const [sampledImageName, setSampledImageName] = useState<string | null>(null);
  const [isAnalyzingImage, setIsAnalyzingImage] = useState<boolean>(false);
  const [extractedPalette, setExtractedPalette] = useState<Array<{ r: number; g: number; b: number; hex: string; name: string }>>([]);

  // 8. Paper sizes reference state
  const [paperFilter, setPaperFilter] = useState<string>('todos');
  const [paperUnitView, setPaperUnitView] = useState<'mm' | 'cm' | 'in'>('mm');
  const [compareA, setCompareA] = useState<string>('a4');
  const [compareB, setCompareB] = useState<string>('sra3');

  const copyText = async (id: string, val: string) => {
    try {
      await navigator.clipboard?.writeText(val);
    } catch {
      // Ignore clipboard failures
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  // Sync units when category changes
  useEffect(() => {
    const list = UNIT_CATEGORIES[unitCat].units;
    setFromUnit(list[0].id);
    setToUnit(list[Math.min(1, list.length - 1)].id);
  }, [unitCat]);

  // Effective QR payload
  const qrPayload = useMemo(() => {
    if (qrMode === 'wifi') {
      return `WIFI:T:${wifiSec};S:${wifiSsid};P:${wifiPass};;`;
    }
    if (qrMode === 'whatsapp') {
      const digits = waPhone.replace(/\D/g, '');
      return `https://wa.me/${digits}?text=${encodeURIComponent(waMsg)}`;
    }
    return qrText;
  }, [qrMode, qrText, wifiSec, wifiSsid, wifiPass, waPhone, waMsg]);

  useEffect(() => {
    if (mode !== 'qrcode' || qrGenMode !== 'single') return;
    let active = true;
    setQrErr(null);
    generateQrCodeAssets(qrPayload, {
      darkColor: qrDark,
      lightColor: qrLight,
      errorCorrectionLevel: qrLogoUrl ? 'H' : qrEcc,
      margin: qrMargin,
      logoDataUrl: qrLogoUrl,
    })
      .then((res) => {
        if (!active) return;
        setQrSvg(res.svgString);
        setQrPngUrl(res.pngDataUrl);
      })
      .catch((err) => {
        if (!active) return;
        setQrErr(err instanceof Error ? err.message : 'Erro ao gerar QR Code.');
      });
    return () => {
      active = false;
    };
  }, [mode, qrGenMode, qrPayload, qrDark, qrLight, qrEcc, qrMargin, qrLogoUrl]);

  const cardCls =
    'rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5';
  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';

  // =========================================================
  // 1. CALCULADORA
  // =========================================================
  if (mode === 'calculator') {
    let livePreview = '';
    let liveError = '';
    try {
      const val = evaluateMathExpression(calcExpr);
      livePreview = Number.isInteger(val) ? String(val) : Number(val.toFixed(6)).toString();
    } catch (e) {
      liveError = e instanceof Error ? e.message : 'Expressão inválida';
    }

    const commitEval = () => {
      if (liveError || !livePreview) return;
      setCalcLog((prev) => [{ expr: calcExpr, result: livePreview }, ...prev].slice(0, 15));
      setCalcExpr(livePreview);
      recordToolActivity(toolId, 0, 'sucesso', `${calcExpr} = ${livePreview}`);
    };

    const appendToken = (t: string) => setCalcExpr((prev) => prev + t);

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-7 space-y-4 ${cardCls}`}>
          <div className="rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
            <input
              type="text"
              value={calcExpr}
              onChange={(e) => setCalcExpr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEval();
              }}
              aria-label="Expressão matemática"
              className="w-full bg-transparent text-right text-lg font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none"
            />
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-400">Memória: {calcMemory}</span>
              <span
                className={
                  liveError
                    ? 'text-rose-500'
                    : 'text-xl font-bold text-blue-600 dark:text-blue-400'
                }
              >
                {liveError ? liveError : `= ${livePreview}`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'MC', act: () => setCalcMemory(0) },
              { label: 'MR', act: () => appendToken(String(calcMemory)) },
              {
                label: 'M+',
                act: () => {
                  if (!liveError && livePreview) setCalcMemory((m) => m + Number(livePreview));
                },
              },
              {
                label: 'C',
                act: () => setCalcExpr(''),
              },
              { label: '(', act: () => appendToken('(') },
              { label: ')', act: () => appendToken(')') },
              { label: 'sqrt(', act: () => appendToken('sqrt(') },
              { label: '÷', act: () => appendToken('/') },
              { label: '7', act: () => appendToken('7') },
              { label: '8', act: () => appendToken('8') },
              { label: '9', act: () => appendToken('9') },
              { label: '×', act: () => appendToken('*') },
              { label: '4', act: () => appendToken('4') },
              { label: '5', act: () => appendToken('5') },
              { label: '6', act: () => appendToken('6') },
              { label: '−', act: () => appendToken('-') },
              { label: '1', act: () => appendToken('1') },
              { label: '2', act: () => appendToken('2') },
              { label: '3', act: () => appendToken('3') },
              { label: '+', act: () => appendToken('+') },
              { label: '0', act: () => appendToken('0') },
              { label: '.', act: () => appendToken('.') },
              { label: '⌫', act: () => setCalcExpr((p) => p.slice(0, -1)) },
              { label: '=', act: commitEval, primary: true },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={b.act}
                className={`py-3 rounded-xl font-mono text-sm font-bold border transition-colors cursor-pointer ${
                  b.primary
                    ? 'bg-blue-600 border-blue-600 hover:bg-blue-500 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 hover:border-blue-500/40 text-slate-900 dark:text-white'
                }`}
              >
                {b.label === '⌫' ? <Delete className="w-4 h-4 mx-auto" /> : b.label}
              </button>
            ))}
          </div>
        </div>

        <div className={`lg:col-span-5 space-y-3 ${cardCls}`}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Histórico da calculadora
            </h4>
            {calcLog.length > 0 && (
              <button
                type="button"
                onClick={() => setCalcLog([])}
                className="text-xs text-slate-500 hover:text-rose-500 cursor-pointer"
              >
                Limpar
              </button>
            )}
          </div>
          {calcLog.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              Pressione = ou Enter para registrar contas. Suporta sqrt(), sin(), cos(), log(), ^ e parênteses.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-80 overflow-y-auto">
              {calcLog.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCalcExpr(item.result)}
                  className="w-full py-2 text-right hover:bg-slate-50 dark:hover:bg-[#091224] px-2 rounded-lg transition-colors cursor-pointer block"
                >
                  <span className="block text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {item.expr}
                  </span>
                  <span className="block text-sm font-mono font-bold text-slate-900 dark:text-white">
                    = {item.result}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================
  // 2. CONVERSOR DE UNIDADES
  // =========================================================
  if (mode === 'units') {
    const units = UNIT_CATEGORIES[unitCat].units;
    const converted = convertUnitValue(unitVal, unitCat, fromUnit, toUnit);
    return (
      <div className={`max-w-3xl space-y-5 ${cardCls}`}>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(UNIT_CATEGORIES) as UnitCategoryId[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setUnitCat(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                unitCat === cat
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {UNIT_CATEGORIES[cat].label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-7 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className={labelCls}>Valor</label>
            <input
              type="number"
              value={unitVal}
              onChange={(e) => setUnitVal(Number(e.target.value) || 0)}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>De</label>
            <select
              value={fromUnit}
              onChange={(e) => setFromUnit(e.target.value)}
              className={inputCls}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                setFromUnit(toUnit);
                setToUnit(fromUnit);
              }}
              aria-label="Inverter unidades"
              className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-blue-600 dark:text-blue-400 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Para</label>
            <select
              value={toUnit}
              onChange={(e) => setToUnit(e.target.value)}
              className={inputCls}
            >
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-blue-600/10 border border-blue-500/30 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Resultado da conversão
          </span>
          <span className="text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-300">
            {Number(converted.toFixed(6))} {toUnit}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {units.map((u) => {
            const val = convertUnitValue(unitVal, unitCat, fromUnit, u.id);
            return (
              <div
                key={u.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800"
              >
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {u.label}
                </span>
                <span className="text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {Number(val.toFixed(4))}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // =========================================================
  // 3. CALCULADORA DE PORCENTAGEM
  // =========================================================
  if (mode === 'percentage') {
    const res = calculatePercentageMode(pctMode, pctA, pctB, pctC);
    return (
      <div className={`max-w-3xl space-y-5 ${cardCls}`}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              ['of', 'X% de Y'],
              ['change', 'Variação %'],
              ['adjust', 'Acréscimo / Desc.'],
              ['rule3', 'Regra de 3'],
            ] as Array<[PercentageMode, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPctMode(id)}
              className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                pctMode === id
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>
              {pctMode === 'of'
                ? 'Percentual (%)'
                : pctMode === 'change'
                ? 'Valor inicial'
                : pctMode === 'adjust'
                ? 'Valor base'
                : 'Se A ='}
            </label>
            <input type="number" value={pctA} onChange={(e) => setPctA(Number(e.target.value) || 0)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>
              {pctMode === 'of'
                ? 'Sobre o valor'
                : pctMode === 'change'
                ? 'Valor final'
                : pctMode === 'adjust'
                ? 'Taxa (%)'
                : 'Está para B ='}
            </label>
            <input type="number" value={pctB} onChange={(e) => setPctB(Number(e.target.value) || 0)} className={inputCls} />
          </div>
          {pctMode === 'rule3' && (
            <div>
              <label className={labelCls}>Então C =</label>
              <input type="number" value={pctC} onChange={(e) => setPctC(Number(e.target.value) || 0)} className={inputCls} />
            </div>
          )}
        </div>

        <div className="p-4 rounded-xl bg-blue-600/10 border border-blue-500/30 space-y-1">
          <span className="text-xs text-slate-600 dark:text-slate-300 block">Resultado</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-300">
            {Number(res.value.toFixed(4))}
            {pctMode === 'change' ? '%' : ''}
          </p>
          {res.secondaryLabel && (
            <p className="text-xs font-mono text-slate-700 dark:text-slate-300">
              {res.secondaryLabel}
            </p>
          )}
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-1">
            Fórmula: {res.formula}
          </p>
        </div>
      </div>
    );
  }

  // =========================================================
  // 4. CALCULADORA DE ÁREA GEOMÉTRICA
  // =========================================================
  if (mode === 'area') {
    const geoRes = calculateGeometryArea(geoShape, { a: geoA, b: geoB, c: geoC, unit: geoUnit });
    const compositeTotalM2 = compositeAreas.reduce((s, x) => s + x.areaM2, 0);
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-6 space-y-4 ${cardCls}`}>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                ['retangulo', 'Retângulo'],
                ['circulo', 'Círculo'],
                ['triangulo', 'Triângulo'],
                ['trapezio', 'Trapézio'],
              ] as Array<[GeometryShape, string]>
            ).map(([s, label]) => (
              <button
                key={s}
                type="button"
                onClick={() => setGeoShape(s)}
                className={`py-2 px-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  geoShape === s
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Unidade</label>
              <select
                value={geoUnit}
                onChange={(e) => setGeoUnit(e.target.value as 'mm' | 'cm' | 'm')}
                className={inputCls}
              >
                <option value="mm">mm</option>
                <option value="cm">cm</option>
                <option value="m">m</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>
                {geoShape === 'circulo'
                  ? 'Raio'
                  : geoShape === 'trapezio'
                  ? 'Base Maior'
                  : 'Largura / Base'}
              </label>
              <input type="number" min={0} value={geoA} onChange={(e) => setGeoA(Number(e.target.value) || 0)} className={inputCls} />
            </div>
            {geoShape !== 'circulo' && (
              <div>
                <label className={labelCls}>
                  {geoShape === 'trapezio' ? 'Base Menor' : 'Altura'}
                </label>
                <input type="number" min={0} value={geoB} onChange={(e) => setGeoB(Number(e.target.value) || 0)} className={inputCls} />
              </div>
            )}
            {geoShape === 'trapezio' && (
              <div>
                <label className={labelCls}>Altura</label>
                <input type="number" min={0} value={geoC} onChange={(e) => setGeoC(Number(e.target.value) || 0)} className={inputCls} />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Área em {geoUnit}²</span>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                {geoRes.areaUnitSq.toFixed(2)} {geoUnit}²
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">Equivalente em m²</span>
              <p className="text-lg font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                {geoRes.areaM2.toFixed(4)} m²
              </p>
            </div>
          </div>

          <p className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
            {geoRes.formula}
          </p>

          <button
            type="button"
            onClick={() =>
              setCompositeAreas((prev) => [
                ...prev,
                {
                  id: `ga_${Date.now()}`,
                  label: `${geoShape} (${geoA}${geoShape !== 'circulo' ? `×${geoB}` : ''} ${geoUnit})`,
                  areaM2: geoRes.areaM2,
                },
              ])
            }
            className="w-full py-2 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Somar à lista de área composta</span>
          </button>
        </div>

        <div className={`lg:col-span-6 space-y-3 ${cardCls}`}>
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Soma de formatos compostos
            </h4>
            <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
              Total: {compositeTotalM2.toFixed(4)} m²
            </span>
          </div>
          {compositeAreas.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center">
              Adicione formas geométricas à esquerda para calcular a área composta total em m².
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {compositeAreas.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300 capitalize">{item.label}</span>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {item.areaM2.toFixed(4)} m²
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCompositeAreas((p) => p.filter((x) => x.id !== item.id))
                      }
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================
  // 5. CALCULADORA DE VOLUME E CUBAGEM
  // =========================================================
  if (mode === 'volume') {
    const volRes = calculateVolumeAndCubage({
      shape: volShape,
      lengthCm: volL,
      widthCm: volW,
      heightCm: volH,
      radiusCm: volR,
      quantity: volQty,
      cubicFactorKgPerM3: volCubicFactor,
    });
    return (
      <div className={`max-w-3xl space-y-5 ${cardCls}`}>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setVolShape('caixa')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
              volShape === 'caixa'
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Caixa / Embalagem Retangular
          </button>
          <button
            type="button"
            onClick={() => setVolShape('cilindro')}
            className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
              volShape === 'cilindro'
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Tubo / Cilindro
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {volShape === 'caixa' ? (
            <>
              <div>
                <label className={labelCls}>Comprimento (cm)</label>
                <input type="number" min={0} value={volL} onChange={(e) => setVolL(Number(e.target.value) || 0)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Largura (cm)</label>
                <input type="number" min={0} value={volW} onChange={(e) => setVolW(Number(e.target.value) || 0)} className={inputCls} />
              </div>
            </>
          ) : (
            <div>
              <label className={labelCls}>Raio (cm)</label>
              <input type="number" min={0} value={volR} onChange={(e) => setVolR(Number(e.target.value) || 0)} className={inputCls} />
            </div>
          )}
          <div>
            <label className={labelCls}>Altura (cm)</label>
            <input type="number" min={0} value={volH} onChange={(e) => setVolH(Number(e.target.value) || 0)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Caixas / volumes</label>
            <input type="number" min={1} value={volQty} onChange={(e) => setVolQty(Number(e.target.value) || 1)} className={inputCls} />
          </div>
        </div>

        <div>
          <label className={labelCls}>Fator de cubagem transportadora (kg/m³ — padrão rodoviário = 300, aéreo = 166.7)</label>
          <input type="number" min={50} value={volCubicFactor} onChange={(e) => setVolCubicFactor(Number(e.target.value) || 300)} className={`${inputCls} max-w-xs`} />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Volume unitário</span>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {volRes.unitVolumeLiters.toFixed(2)} L
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Total em cm³</span>
            <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {Math.round(volRes.unitVolumeCm3 * volQty).toLocaleString('pt-BR')}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Cubagem total</span>
            <p className="text-base font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
              {volRes.totalVolumeM3.toFixed(4)} m³
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">Peso cubado</span>
            <p className="text-base font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {volRes.totalCubicWeightKg.toFixed(2)} kg
            </p>
          </div>
        </div>

        <p className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
          {volRes.formula}
        </p>
      </div>
    );
  }

  // =========================================================
  // 6. GERADOR DE QR CODE (SVG + PNG) COM LOGO CENTRAL E LOTE
  // =========================================================
  if (mode === 'qrcode') {
    const downloadSvg = () => {
      if (!qrSvg) return;
      const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
      const name = `qrcode_stalo_${Date.now()}.svg`;
      registerSessionArtifact({
        fileName: name,
        mimeType: 'image/svg+xml',
        sizeBytes: blob.size,
        toolId,
        blob,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
      recordToolActivity(toolId, 1, 'sucesso', 'QR Code SVG vetorial exportado');
    };

    const downloadPng = async () => {
      if (!qrPngUrl) return;
      const res = await fetch(qrPngUrl);
      const blob = await res.blob();
      const name = `qrcode_stalo_${Date.now()}.png`;
      registerSessionArtifact({
        fileName: name,
        mimeType: 'image/png',
        sizeBytes: blob.size,
        toolId,
        blob,
      });
      const a = document.createElement('a');
      a.href = qrPngUrl;
      a.download = name;
      a.click();
      recordToolActivity(toolId, 1, 'sucesso', 'QR Code PNG exportado');
    };

    const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        setQrLogoUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    };

    const handleGenerateBatch = async () => {
      const lines = qrBatchText.split('\n').map((l) => l.trim()).filter(Boolean);
      if (lines.length === 0) {
        setQrErr('Insira pelo menos um link ou texto por linha para o lote.');
        return;
      }
      setIsGeneratingBatch(true);
      setQrErr(null);
      try {
        const zip = new JSZip();
        const folder = zip.folder('qr_codes_lote') || zip;
        for (let i = 0; i < lines.length; i++) {
          const res = await generateQrCodeAssets(lines[i], {
            darkColor: qrDark,
            lightColor: qrLight,
            errorCorrectionLevel: qrLogoUrl ? 'H' : qrEcc,
            margin: qrMargin,
            logoDataUrl: qrLogoUrl,
          });
          folder.file(`qrcode_${i + 1}.svg`, res.svgString);
          const base64Data = res.pngDataUrl.split(',')[1];
          if (base64Data) {
            folder.file(`qrcode_${i + 1}.png`, base64Data, { base64: true });
          }
        }
        const content = await zip.generateAsync({ type: 'blob' });
        const name = `stalo_qr_codes_lote_${Date.now()}.zip`;
        registerSessionArtifact({
          fileName: name,
          mimeType: 'application/zip',
          sizeBytes: content.size,
          toolId,
          blob: content,
        });
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
        recordToolActivity(toolId, lines.length, 'sucesso', `Lote de ${lines.length} QR Codes gerado (ZIP)`);
      } catch (err) {
        setQrErr(err instanceof Error ? err.message : 'Erro ao gerar lote de QR Codes.');
      } finally {
        setIsGeneratingBatch(false);
      }
    };

    return (
      <div className="space-y-5">
        {/* Mode Selector & Logo Upload Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQrGenMode('single')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                qrGenMode === 'single'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              Gerador Único
            </button>
            <button
              type="button"
              onClick={() => setQrGenMode('batch')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                qrGenMode === 'batch'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              Gerador em Lote (ZIP)
            </button>
          </div>

          <div className="flex items-center gap-3">
            {qrLogoUrl ? (
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                <img src={qrLogoUrl} alt="Logo central" className="w-5 h-5 object-contain rounded" />
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">Logo Ativo (ECC H)</span>
                <button
                  type="button"
                  onClick={() => setQrLogoUrl(null)}
                  className="text-xs text-rose-500 hover:text-rose-700 font-bold ml-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer transition-colors border border-slate-200 dark:border-slate-700">
                <span>➕ Adicionar Logo Central</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
            )}
          </div>
        </div>

        {qrGenMode === 'single' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-6 space-y-4 ${cardCls}`}>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['texto', 'Link / Texto'],
                    ['wifi', 'Rede Wi-Fi'],
                    ['whatsapp', 'WhatsApp'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setQrMode(m)}
                    className={`py-2 px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                      qrMode === m
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {qrMode === 'texto' && (
                <div>
                  <label className={labelCls}>URL ou conteúdo textual</label>
                  <textarea
                    rows={3}
                    value={qrText}
                    onChange={(e) => setQrText(e.target.value)}
                    className={inputCls}
                    placeholder="https://..."
                  />
                </div>
              )}

              {qrMode === 'wifi' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={labelCls}>Nome da rede (SSID)</label>
                    <input type="text" value={wifiSsid} onChange={(e) => setWifiSsid(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Senha</label>
                    <input type="text" value={wifiPass} onChange={(e) => setWifiPass(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Segurança</label>
                    <select value={wifiSec} onChange={(e) => setWifiSec(e.target.value as 'WPA' | 'WEP' | 'nopass')} className={inputCls}>
                      <option value="WPA">WPA/WPA2</option>
                      <option value="WEP">WEP</option>
                      <option value="nopass">Aberta</option>
                    </select>
                  </div>
                </div>
              )}

              {qrMode === 'whatsapp' && (
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Telefone c/ DDI e DDD</label>
                    <input type="text" value={waPhone} onChange={(e) => setWaPhone(e.target.value)} placeholder="5511999999999" className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Mensagem automática</label>
                    <input type="text" value={waMsg} onChange={(e) => setWaMsg(e.target.value)} className={inputCls} />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div>
                  <label className={labelCls}>Cor módulos</label>
                  <input type="color" value={qrDark} onChange={(e) => setQrDark(e.target.value)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer" />
                </div>
                <div>
                  <label className={labelCls}>Cor fundo</label>
                  <input type="color" value={qrLight} onChange={(e) => setQrLight(e.target.value)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer" />
                </div>
                <div>
                  <label className={labelCls}>Correção erro</label>
                  <select value={qrEcc} onChange={(e) => setQrEcc(e.target.value as 'L' | 'M' | 'Q' | 'H')} className={inputCls}>
                    <option value="L">L (7%)</option>
                    <option value="M">M (15%)</option>
                    <option value="Q">Q (25%)</option>
                    <option value="H">H (30%)</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Margem (módulos)</label>
                  <input type="number" min={0} max={8} value={qrMargin} onChange={(e) => setQrMargin(Number(e.target.value) || 0)} className={inputCls} />
                </div>
              </div>

              {qrErr && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{qrErr}</span>
                </div>
              )}
            </div>

            <div className={`lg:col-span-6 flex flex-col items-center justify-center space-y-4 ${cardCls}`}>
              {qrPngUrl ? (
                <>
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white relative">
                    <img src={qrPngUrl} alt="QR Code gerado" className="w-56 h-56 object-contain" />
                    {qrLogoUrl && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="w-12 h-12 bg-white dark:bg-slate-900 rounded-lg shadow-md border border-slate-200 dark:border-slate-700 flex items-center justify-center p-1">
                          <img src={qrLogoUrl} alt="Logo" className="w-full h-full object-contain" />
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={downloadSvg}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Baixar SVG Vetorial</span>
                    </button>
                    <button
                      type="button"
                      onClick={downloadPng}
                      className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Baixar PNG (512 px)</span>
                    </button>
                  </div>
                </>
              ) : (
                <QrCode className="w-10 h-10 text-slate-400" />
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className={`lg:col-span-7 space-y-4 ${cardCls}`}>
              <div>
                <label className={labelCls}>Lista de links ou textos (um por linha)</label>
                <textarea
                  rows={8}
                  value={qrBatchText}
                  onChange={(e) => setQrBatchText(e.target.value)}
                  className={inputCls}
                  placeholder="https://site.com/1&#10;https://site.com/2&#10;https://site.com/3"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Cada linha gerará um arquivo SVG e PNG independente compactado dentro de um arquivo ZIP.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                <div>
                  <label className={labelCls}>Cor módulos</label>
                  <input type="color" value={qrDark} onChange={(e) => setQrDark(e.target.value)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer" />
                </div>
                <div>
                  <label className={labelCls}>Cor fundo</label>
                  <input type="color" value={qrLight} onChange={(e) => setQrLight(e.target.value)} className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-transparent cursor-pointer" />
                </div>
                <div>
                  <label className={labelCls}>Margem</label>
                  <input type="number" min={0} max={8} value={qrMargin} onChange={(e) => setQrMargin(Number(e.target.value) || 0)} className={inputCls} />
                </div>
              </div>

              {qrErr && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{qrErr}</span>
                </div>
              )}
            </div>

            <div className={`lg:col-span-5 flex flex-col items-center justify-center space-y-4 ${cardCls} text-center`}>
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                <QrCode className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Gerador em Lote de QR Codes</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Gere múltiplos QR codes com cores customizadas e logotipo central opcional em um único arquivo ZIP.
                </p>
              </div>

              <button
                type="button"
                disabled={isGeneratingBatch}
                onClick={handleGenerateBatch}
                className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-md"
              >
                {isGeneratingBatch ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Gerando ZIP em lote...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Gerar e Baixar ZIP com todos os QR Codes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================
  // 7. RÉGUA DIGITAL CALIBRÁVEL
  // =========================================================
  if (mode === 'ruler') {
    const pxPerInch = rulerPpi;
    const pxPerCm = rulerPpi / 2.54;
    const cardWidthPx = (85.6 / 25.4) * rulerPpi;
    const maxUnits = rulerOrientation === 'cm' ? 25 : 10;

    return (
      <div className={`space-y-5 ${cardCls}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Régua Digital Calibrável
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ajuste o PPI com um cartão físico (largura padrão ISO 85,6 mm) para medição real na tela.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(['cm', 'in'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setRulerOrientation(u)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                  rulerOrientation === u
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {u === 'cm' ? 'Centímetros (cm/mm)' : 'Polegadas (in)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-4 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Calibração do monitor (PPI)
              </span>
              <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                {rulerPpi} PPI ({pxPerCm.toFixed(1)} px/cm)
              </span>
            </div>
            <input
              type="range"
              min={72}
              max={180}
              value={rulerPpi}
              onChange={(e) => setRulerPpi(Number(e.target.value))}
              className="w-full"
            />
          </div>
          <div>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
              Guia de calibração (largura = 85,6 mm de um cartão padrão):
            </span>
            <div
              style={{ width: `${cardWidthPx}px` }}
              className="h-9 rounded-lg bg-blue-600/20 border-2 border-blue-500 flex items-center justify-center text-[11px] font-mono font-bold text-blue-700 dark:text-blue-300"
            >
              85,6 mm
            </div>
          </div>
        </div>

        {/* Ruler Bar */}
        <div className="overflow-x-auto pb-2">
          <div
            style={{
              width: `${maxUnits * (rulerOrientation === 'cm' ? pxPerCm : pxPerInch) + 24}px`,
            }}
            className="h-24 rounded-xl bg-amber-50 dark:bg-[#13223b] border border-amber-300 dark:border-slate-700 relative select-none"
          >
            {Array.from({ length: maxUnits + 1 }).map((_, unitIdx) => {
              const stepPx = rulerOrientation === 'cm' ? pxPerCm : pxPerInch;
              const left = 12 + unitIdx * stepPx;
              const subdivisions = rulerOrientation === 'cm' ? 10 : 8;
              return (
                <React.Fragment key={unitIdx}>
                  <div
                    style={{ left: `${left}px` }}
                    className="absolute top-0 h-10 w-px bg-slate-900 dark:bg-slate-100"
                  />
                  <span
                    style={{ left: `${left}px` }}
                    className="absolute top-11 -translate-x-1/2 text-[11px] font-mono font-bold text-slate-800 dark:text-slate-100"
                  >
                    {unitIdx}
                  </span>
                  {unitIdx < maxUnits &&
                    Array.from({ length: subdivisions - 1 }).map((__, subIdx) => {
                      const subLeft = left + ((subIdx + 1) * stepPx) / subdivisions;
                      const isHalf = subIdx + 1 === subdivisions / 2;
                      return (
                        <div
                          key={subIdx}
                          style={{ left: `${subLeft}px` }}
                          className={`absolute top-0 w-px bg-slate-500 dark:bg-slate-400 ${
                            isHalf ? 'h-7' : 'h-4'
                          }`}
                        />
                      );
                    })}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // 8. CONVERSOR E AMOSTRADOR DE CORES (CMYK / RGB / PANTONE)
  // =========================================================
  if (mode === 'color_converter') {
    const currentHex = rgbToHex(colorR, colorG, colorB);
    const currentCmyk = rgbToCmyk(colorR, colorG, colorB);
    const currentHsl = rgbToHsl(colorR, colorG, colorB);
    const nearestPantone = findNearestPantone(colorR, colorG, colorB);
    const printAnalysis = analyzePrintCompatibility(colorR, colorG, colorB, currentCmyk.c, currentCmyk.m, currentCmyk.y, currentCmyk.k);

    const handleFileUploadForSampling = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setSampledImageName(file.name);
      setIsAnalyzingImage(true);

      try {
        if (file.type === 'application/pdf') {
          const arrayBuffer = await file.arrayBuffer();
          const pdfjsLib = await import('pdfjs-dist');
          if (!pdfjsLib.GlobalWorkerOptions.workerSrc) {
            pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
          }
          const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
          const pdfDoc = await loadingTask.promise;
          const page = await pdfDoc.getPage(1);
          const viewport = page.getViewport({ scale: 1.5 });
          const canvas = document.createElement('canvas');
          const context = canvas.getContext('2d');
          canvas.height = viewport.height;
          canvas.width = viewport.width;
          if (context) {
            await page.render({ canvasContext: context, viewport, canvas }).promise;
            const dataUrl = canvas.toDataURL('image/png');
            setSampledImageSrc(dataUrl);

            const samplePalette: Array<{ r: number; g: number; b: number; hex: string; name: string }> = [];
            const imgObj = new Image();
            imgObj.src = dataUrl;
            imgObj.onload = () => {
              const pCanvas = document.createElement('canvas');
              pCanvas.width = 100;
              pCanvas.height = 100;
              const pCtx = pCanvas.getContext('2d');
              if (pCtx) {
                pCtx.drawImage(imgObj, 0, 0, 100, 100);
                for (let px = 10; px < 100; px += 20) {
                  for (let py = 10; py < 100; py += 20) {
                    const pData = pCtx.getImageData(px, py, 1, 1).data;
                    const pr = pData[0];
                    const pg = pData[1];
                    const pb = pData[2];
                    const pHex = rgbToHex(pr, pg, pb);
                    const pMatch = findNearestPantone(pr, pg, pb);
                    if (!samplePalette.some(item => item.hex === pHex)) {
                      samplePalette.push({ r: pr, g: pg, b: pb, hex: pHex, name: pMatch.name });
                    }
                  }
                }
                setExtractedPalette(samplePalette.slice(0, 12));
              }
            };
          }
        } else {
          const reader = new FileReader();
          reader.onload = (evt) => {
            const result = evt.target?.result as string;
            setSampledImageSrc(result);

            const imgObj = new Image();
            imgObj.onload = () => {
              const pCanvas = document.createElement('canvas');
              pCanvas.width = 100;
              pCanvas.height = 100;
              const pCtx = pCanvas.getContext('2d');
              if (pCtx) {
                pCtx.drawImage(imgObj, 0, 0, 100, 100);
                const samplePalette: Array<{ r: number; g: number; b: number; hex: string; name: string }> = [];
                for (let px = 10; px < 100; px += 20) {
                  for (let py = 10; py < 100; py += 20) {
                    const pData = pCtx.getImageData(px, py, 1, 1).data;
                    const pr = pData[0];
                    const pg = pData[1];
                    const pb = pData[2];
                    const pHex = rgbToHex(pr, pg, pb);
                    const pMatch = findNearestPantone(pr, pg, pb);
                    if (!samplePalette.some(item => item.hex === pHex)) {
                      samplePalette.push({ r: pr, g: pg, b: pb, hex: pHex, name: pMatch.name });
                    }
                  }
                }
                setExtractedPalette(samplePalette.slice(0, 12));
              }
            };
            imgObj.src = result;
          };
          reader.readAsDataURL(file);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsAnalyzingImage(false);
      }
    };

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-5">
            <div className={`space-y-4 ${cardCls}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Conversor e Seletor de Cores
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Insira valores HEX, RGB, CMYK ou selecione no espectro/roda de cores.
                  </p>
                </div>
                <div
                  style={{ backgroundColor: currentHex }}
                  className="w-12 h-12 rounded-xl shadow-inner border border-white/20 flex items-center justify-center"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Seletor Visual / Espectro
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="color"
                      value={currentHex}
                      onChange={(e) => {
                        const rgb = hexToRgb(e.target.value);
                        setColorR(rgb.r);
                        setColorG(rgb.g);
                        setColorB(rgb.b);
                      }}
                      className="w-14 h-11 rounded-xl cursor-pointer bg-transparent border-0 p-0"
                    />
                    <div className="flex-1">
                      <input
                        type="text"
                        value={currentHex}
                        onChange={(e) => {
                          const rgb = hexToRgb(e.target.value);
                          setColorR(rgb.r);
                          setColorG(rgb.g);
                          setColorB(rgb.b);
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Amostras Rápidas Gráficas
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {PANTONE_REFERENCE_LIBRARY.slice(0, 8).map((p) => (
                      <button
                        key={p.code}
                        type="button"
                        onClick={() => {
                          setColorR(p.rgb.r);
                          setColorG(p.rgb.g);
                          setColorB(p.rgb.b);
                        }}
                        style={{ backgroundColor: p.hex }}
                        title={p.name}
                        className="w-7 h-7 rounded-lg border border-white/30 shadow-sm cursor-pointer hover:scale-110 transition-transform"
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Valores RGB (Dispositivo / Monitor)
                </span>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-red-500 font-medium">Vermelho (R)</span>
                      <span className="font-mono">{colorR}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={colorR}
                      onChange={(e) => setColorR(Number(e.target.value))}
                      className="w-full accent-red-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-green-500 font-medium">Verde (G)</span>
                      <span className="font-mono">{colorG}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={colorG}
                      onChange={(e) => setColorG(Number(e.target.value))}
                      className="w-full accent-green-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-blue-500 font-medium">Azul (B)</span>
                      <span className="font-mono">{colorB}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={255}
                      value={colorB}
                      onChange={(e) => setColorB(Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Conversão CMYK (Offset & Digital)
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText('cmyk', `C:${currentCmyk.c} M:${currentCmyk.m} Y:${currentCmyk.y} K:${currentCmyk.k}`)}
                    className="text-[11px] text-blue-600 dark:text-blue-400 font-medium hover:underline inline-flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    {copiedId === 'cmyk' ? 'Copiado!' : 'Copiar CMYK'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20">
                    <span className="block text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400">Ciano</span>
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white">{currentCmyk.c}%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-pink-500/10 border border-pink-500/20">
                    <span className="block text-[10px] uppercase font-bold text-pink-600 dark:text-pink-400">Magenta</span>
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white">{currentCmyk.m}%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
                    <span className="block text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400">Amarelo</span>
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white">{currentCmyk.y}%</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-500/10 border border-slate-500/20">
                    <span className="block text-[10px] uppercase font-bold text-slate-600 dark:text-slate-400">Preto (K)</span>
                    <span className="text-sm font-mono font-bold text-slate-900 dark:text-white">{currentCmyk.k}%</span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-500/5 border border-blue-500/20 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div
                    style={{ backgroundColor: nearestPantone.hex }}
                    className="w-9 h-9 rounded-lg border border-white/40 shadow-sm"
                  />
                  <div>
                    <span className="block text-[10px] uppercase font-semibold text-blue-600 dark:text-blue-400">
                      Pantone Coated Mais Próximo ({nearestPantone.deltaE}% similaridade)
                    </span>
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {nearestPantone.name}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('pantone', nearestPantone.name)}
                  className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500"
                >
                  {copiedId === 'pantone' ? 'Copiado!' : 'Copiar'}
                </button>
              </div>

              <div className={`p-4 rounded-xl border ${printAnalysis.isGamutSafe ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-800 dark:text-emerald-300' : 'bg-amber-500/10 border-amber-500/30 text-amber-800 dark:text-amber-300'} space-y-2`}>
                <div className="flex items-center gap-2 font-bold text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>Alerta de Compatibilidade Offset & Digital (TAC: {printAnalysis.tac}%)</span>
                </div>
                <p className="text-xs leading-relaxed">
                  {printAnalysis.recommendation}
                </p>
                {printAnalysis.warnings.map((w, i) => (
                  <p key={i} className="text-[11px] opacity-90 font-medium">
                    • {w}
                  </p>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className={`space-y-4 ${cardCls}`}>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Amostrador de Cores por Imagem ou PDF
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Envie uma imagem ou PDF e clique em qualquer área para amostrar a cor exata.
                </p>
              </div>

              <label className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/50 dark:bg-[#091224]/50 transition-colors">
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileUploadForSampling}
                  className="hidden"
                />
                <FileText className="w-8 h-8 text-blue-500 mb-2" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                  {sampledImageName ? sampledImageName : 'Clique para enviar Imagem ou PDF'}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Suporta PNG, JPG, WebP e PDF (extração da 1ª página)
                </span>
              </label>

              {isAnalyzingImage && (
                <div className="text-center py-6">
                  <span className="inline-block w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mb-2" />
                  <p className="text-xs text-slate-500">Analisando arquivo e gerando paleta...</p>
                </div>
              )}

              {sampledImageSrc && !isAnalyzingImage && (
                <div className="space-y-3">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>Clique na imagem para amostrar a cor:</span>
                    <span className="text-[10px] text-slate-400">Conta-gotas ativo</span>
                  </div>

                  <div className="max-h-[300px] overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 flex items-center justify-center p-2">
                    <img
                      src={sampledImageSrc}
                      alt="Sampled Preview"
                      onClick={(e) => {
                        const img = e.currentTarget;
                        const canvas = document.createElement('canvas');
                        canvas.width = img.naturalWidth || img.width;
                        canvas.height = img.naturalHeight || img.height;
                        const ctx = canvas.getContext('2d');
                        if (ctx) {
                          ctx.drawImage(img, 0, 0);
                          const rect = img.getBoundingClientRect();
                          const scaleX = canvas.width / rect.width;
                          const scaleY = canvas.height / rect.height;
                          const clickX = (e.clientX - rect.left) * scaleX;
                          const clickY = (e.clientY - rect.top) * scaleY;
                          const pixel = ctx.getImageData(Math.floor(clickX), Math.floor(clickY), 1, 1).data;
                          setColorR(pixel[0]);
                          setColorG(pixel[1]);
                          setColorB(pixel[2]);
                        }
                      }}
                      className="max-w-full h-auto cursor-crosshair rounded-lg shadow-md"
                    />
                  </div>

                  {extractedPalette.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Paleta Extraída do Arquivo
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {extractedPalette.map((col, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              setColorR(col.r);
                              setColorG(col.g);
                              setColorB(col.b);
                            }}
                            className="group p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-left bg-slate-50 dark:bg-[#091224] cursor-pointer"
                          >
                            <div
                              style={{ backgroundColor: col.hex }}
                              className="w-full h-7 rounded-lg mb-1 border border-black/10 shadow-inner"
                            />
                            <span className="block text-[10px] font-mono font-bold text-slate-800 dark:text-slate-100 truncate">
                              {col.hex}
                            </span>
                            <span className="block text-[9px] text-slate-500 dark:text-slate-400 truncate">
                              {col.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================
  // 8. CONVERSOR / REFERÊNCIA DE TAMANHOS DE PAPEL
  // =========================================================
  const filteredPapers = PAPER_SIZES_REFERENCE.filter(
    (p) => paperFilter === 'todos' || p.series === paperFilter
  );
  const specA =
    PAPER_SIZES_REFERENCE.find((p) => p.id === compareA) || PAPER_SIZES_REFERENCE[4];
  const specB =
    PAPER_SIZES_REFERENCE.find((p) => p.id === compareB) || PAPER_SIZES_REFERENCE[9];
  const maxDim = Math.max(specA.widthMm, specA.heightMm, specB.widthMm, specB.heightMm, 100);
  const formatPaperDim = (mm: number) => {
    if (paperUnitView === 'cm') return `${(mm / 10).toFixed(1)} cm`;
    if (paperUnitView === 'in') return `${(mm / 25.4).toFixed(2)} in`;
    return `${mm} mm`;
  };

  return (
    <div className="space-y-5">
      {/* Side-by-side proportional overlay */}
      <div className={`grid grid-cols-1 lg:grid-cols-12 gap-5 ${cardCls}`}>
        <div className="lg:col-span-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Comparador Visual de Formatos
          </h3>
          <div>
            <label className={labelCls}>Formato A (Azul)</label>
            <select value={compareA} onChange={(e) => setCompareA(e.target.value)} className={inputCls}>
              {PAPER_SIZES_REFERENCE.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.widthMm}×{p.heightMm} mm)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Formato B (Violeta)</label>
            <select value={compareB} onChange={(e) => setCompareB(e.target.value)} className={inputCls}>
              {PAPER_SIZES_REFERENCE.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.widthMm}×{p.heightMm} mm)
                </option>
              ))}
            </select>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs font-mono space-y-1">
            <p className="text-blue-600 dark:text-blue-400">
              {specA.name}: {formatPaperDim(specA.widthMm)} × {formatPaperDim(specA.heightMm)}
            </p>
            <p className="text-violet-600 dark:text-violet-400">
              {specB.name}: {formatPaperDim(specB.widthMm)} × {formatPaperDim(specB.heightMm)}
            </p>
            <p className="text-slate-500 dark:text-slate-400">
              Proporção área B/A:{' '}
              {(((specB.widthMm * specB.heightMm) / (specA.widthMm * specA.heightMm)) * 100).toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 flex items-center justify-center rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 p-4">
          <svg viewBox="0 0 360 240" className="w-full h-56">
            {(() => {
              const scale = 200 / maxDim;
              const bW = specB.widthMm * scale;
              const bH = specB.heightMm * scale;
              const aW = specA.widthMm * scale;
              const aH = specA.heightMm * scale;
              return (
                <>
                  <rect
                    x={30}
                    y={220 - bH}
                    width={bW}
                    height={bH}
                    fill="rgba(124,58,237,0.16)"
                    stroke="#7c3aed"
                    strokeWidth={1.5}
                  />
                  <rect
                    x={30}
                    y={220 - aH}
                    width={aW}
                    height={aH}
                    fill="rgba(37,99,235,0.20)"
                    stroke="#2563eb"
                    strokeWidth={1.5}
                  />
                  <text x={36 + bW + 10} y={40} className="fill-violet-600 dark:fill-violet-400 text-[11px] font-mono">
                    {specB.name} ({specB.widthMm}×{specB.heightMm} mm)
                  </text>
                  <text x={36 + bW + 10} y={62} className="fill-blue-600 dark:fill-blue-400 text-[11px] font-mono">
                    {specA.name} ({specA.widthMm}×{specA.heightMm} mm)
                  </text>
                </>
              );
            })()}
          </svg>
        </div>
      </div>

      {/* Reference Table */}
      <div className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap gap-1.5">
            {['todos', 'ISO A', 'ISO B', 'SRA / Gráfica', 'Americano / Offset'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setPaperFilter(s)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                  paperFilter === s
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {s === 'todos' ? 'Todas as séries' : s}
              </button>
            ))}
          </div>

          <div className="flex gap-1">
            {(['mm', 'cm', 'in'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => setPaperUnitView(u)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono border cursor-pointer ${
                  paperUnitView === u
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3 font-semibold">Formato</th>
                <th className="py-2 px-3 font-semibold">Série</th>
                <th className="py-2 px-3 font-semibold">Largura</th>
                <th className="py-2 px-3 font-semibold">Altura</th>
                <th className="py-2 pl-3 font-semibold">Aplicação gráfica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filteredPapers.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 pr-3 font-bold text-slate-900 dark:text-white">{p.name}</td>
                  <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{p.series}</td>
                  <td className="py-2 px-3 font-mono tabular-nums text-blue-600 dark:text-blue-400">
                    {formatPaperDim(p.widthMm)}
                  </td>
                  <td className="py-2 px-3 font-mono tabular-nums text-blue-600 dark:text-blue-400">
                    {formatPaperDim(p.heightMm)}
                  </td>
                  <td className="py-2 pl-3 text-slate-600 dark:text-slate-300">{p.usage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
