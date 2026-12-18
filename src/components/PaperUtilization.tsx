import React, { useState } from 'react';
import { 
  Grid3X3, 
  RotateCw, 
  Percent, 
  Layers, 
  Calculator, 
  AlertTriangle, 
  Sparkles,
  Printer,
  Bookmark,
  BookmarkCheck
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ZoomablePreview } from './ui/ZoomablePreview';

interface SheetPreset {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
}

const SHEET_PRESETS: SheetPreset[] = [
  { id: 'sra3', name: 'SRA3 (320 × 450 mm) - Padrão Gráfica Rápida', widthMm: 320, heightMm: 450 },
  { id: 'a3', name: 'A3 (297 × 420 mm)', widthMm: 297, heightMm: 420 },
  { id: 'a4', name: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  { id: 'f66x96', name: 'Folha 66 × 96 cm (Offset Grande)', widthMm: 660, heightMm: 960 },
  { id: 'f64x88', name: 'Folha 64 × 88 cm (Offset Média)', widthMm: 640, heightMm: 880 },
  { id: 'f76x112', name: 'Folha 76 × 112 cm (Papelão/Offset)', widthMm: 760, heightMm: 1120 },
  { id: 'custom', name: 'Personalizado', widthMm: 320, heightMm: 450 },
];

export const PaperUtilization: React.FC = () => {
  const [selectedSheetId, setSelectedSheetId] = useState<string>('sra3');
  const [sheetW, setSheetW] = useState<number>(320);
  const [sheetH, setSheetH] = useState<number>(450);

  // Piece dimensions
  const [pieceW, setPieceW] = useState<number>(90);
  const [pieceH, setPieceH] = useState<number>(50);
  const [sangriaMm, setSangriaMm] = useState<number>(2);
  const [espacoMm, setEspacoMm] = useState<number>(0);
  const [pincaMm, setPincaMm] = useState<number>(10);

  // Quantity / Tiragem calculator
  const [qtdDesejada, setQtdDesejada] = useState<number>(1000);
  const [quebraPorcento, setQuebraPorcento] = useState<number>(5);
  const [custoPorFolha, setCustoPorFolha] = useState<string>('1.50');
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [showSavePrompt, setShowSavePrompt] = useState<boolean>(false);
  const [saveTitleInput, setSaveTitleInput] = useState<string>('');

  const { saveCalculation } = useAuth();

  // Handle Sheet selection
  const handleSheetChange = (id: string) => {
    setSelectedSheetId(id);
    const p = SHEET_PRESETS.find((x) => x.id === id);
    if (p && id !== 'custom') {
      setSheetW(p.widthMm);
      setSheetH(p.heightMm);
    }
  };

  // Dimensions of each unit on the sheet (including bleed and gutter)
  const unitW = pieceW + 2 * sangriaMm + espacoMm;
  const unitH = pieceH + 2 * sangriaMm + espacoMm;

  // Available printable area (discounting gripper margin on height, and 5mm edge margins)
  const sideMarginMm = 5;
  const usableW = Math.max(0, sheetW - 2 * sideMarginMm);
  const usableH = Math.max(0, sheetH - pincaMm - sideMarginMm);

  // Layout 1: Portrait orientation
  const cols1 = Math.floor(usableW / unitW);
  const rows1 = Math.floor(usableH / unitH);
  const total1 = Math.max(0, cols1 * rows1);

  // Layout 2: Rotated 90 degrees
  const cols2 = Math.floor(usableW / unitH);
  const rows2 = Math.floor(usableH / unitW);
  const total2 = Math.max(0, cols2 * rows2);

  // Layout 3: Hybrid / Mixed (check if remaining strip can fit rotated units)
  // Check remaining height in Layout 1
  const remainingH1 = usableH - rows1 * unitH;
  const extraRows1 = Math.floor(remainingH1 / unitW);
  const extraCols1 = Math.floor(usableW / unitH);
  const totalMixed1 = total1 + Math.max(0, extraRows1 * extraCols1);

  // Check remaining height in Layout 2
  const remainingH2 = usableH - rows2 * unitW;
  const extraRows2 = Math.floor(remainingH2 / unitH);
  const extraCols2 = Math.floor(usableW / unitW);
  const totalMixed2 = total2 + Math.max(0, extraRows2 * extraCols2);

  // Pick best layout
  interface LayoutResult {
    total: number;
    name: string;
    cols: number;
    rows: number;
    itemW: number;
    itemH: number;
    rotated: boolean;
    mixed?: {
      extraCols: number;
      extraRows: number;
      extraItemW: number;
      extraItemH: number;
      startX: number;
      startY: number;
    };
  }

  let best: LayoutResult = {
    total: total1,
    name: 'Disposição em Pé',
    cols: cols1,
    rows: rows1,
    itemW: unitW,
    itemH: unitH,
    rotated: false,
  };

  if (total2 > best.total) {
    best = {
      total: total2,
      name: 'Disposição Deitada',
      cols: cols2,
      rows: rows2,
      itemW: unitH,
      itemH: unitW,
      rotated: true,
    };
  }

  if (totalMixed1 > best.total && extraRows1 > 0 && extraCols1 > 0) {
    best = {
      total: totalMixed1,
      name: `Mista (Horizontal + ${extraRows1 * extraCols1} em Pé na sobra)`,
      cols: cols1,
      rows: rows1,
      itemW: unitW,
      itemH: unitH,
      rotated: false,
      mixed: {
        extraCols: extraCols1,
        extraRows: extraRows1,
        extraItemW: unitH,
        extraItemH: unitW,
        startX: 0,
        startY: rows1 * unitH,
      },
    };
  } else if (totalMixed2 > best.total && extraRows2 > 0 && extraCols2 > 0) {
    best = {
      total: totalMixed2,
      name: `Mista (Vertical + ${extraRows2 * extraCols2} Deitadas na sobra)`,
      cols: cols2,
      rows: rows2,
      itemW: unitH,
      itemH: unitW,
      rotated: true,
      mixed: {
        extraCols: extraCols2,
        extraRows: extraRows2,
        extraItemW: unitW,
        extraItemH: unitH,
        startX: 0,
        startY: rows2 * unitW,
      },
    };
  }

  // Paper surface utilization percentage
  const sheetArea = sheetW * sheetH;
  const utilizedArea = best.total * (pieceW * pieceH);
  const utilizationPercent = sheetArea > 0 ? Math.min(100, Math.round((utilizedArea / sheetArea) * 100)) : 0;

  // Tiragem calculation
  const folhasExatas = best.total > 0 ? Math.ceil(qtdDesejada / best.total) : 0;
  const quebraFolhas = Math.ceil(folhasExatas * (quebraPorcento / 100));
  const totalFolhasComQuebra = folhasExatas + quebraFolhas;
  const custoUnitarioNum = parseFloat(custoPorFolha.replace(',', '.')) || 0;
  const custoTotal = totalFolhasComQuebra * custoUnitarioNum;

  // Diagram scaling for SVG
  const svgMaxDim = 380;
  const svgScale = Math.min(svgMaxDim / sheetW, svgMaxDim / sheetH);
  const svgW = sheetW * svgScale;
  const svgH = sheetH * svgScale;

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight">
          Aproveitamento de Folha & Tiragem
        </h1>
        <p className="text-sm text-[#8b93a4] mt-1">
          Calcule quantas poses cabem na sua folha de impressão (SRA3, A3, 66×96 cm ou personalizada) com análise automática de giro e layout misto para evitar desperdício de papel.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Settings Panel */}
        <div className="lg:col-span-5 space-y-5">
          {/* Sheet Selection */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-3">
            <label className="block text-xs font-semibold text-[var(--mt)] uppercase tracking-wider">
              1. Formato da Folha de Impressão
            </label>
            <select
              value={selectedSheetId}
              onChange={(e) => handleSheetChange(e.target.value)}
              className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-3"
            >
              {SHEET_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-[11px] text-[var(--mt)]">Largura da Folha (mm)</label>
                <input
                  type="number"
                  value={sheetW}
                  onChange={(e) => {
                    setSheetW(Math.max(50, Number(e.target.value)));
                    setSelectedSheetId('custom');
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5 mt-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-[var(--mt)]">Altura da Folha (mm)</label>
                <input
                  type="number"
                  value={sheetH}
                  onChange={(e) => {
                    setSheetH(Math.max(50, Number(e.target.value)));
                    setSelectedSheetId('custom');
                  }}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5 mt-1"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-[var(--mt)] flex items-center justify-between">
                <span>Margem de Pinça da Impressora (mm)</span>
                <span className="text-[#60a5fa]">{pincaMm} mm</span>
              </label>
              <input
                type="number"
                value={pincaMm}
                onChange={(e) => setPincaMm(Math.max(0, Number(e.target.value)))}
                className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5 mt-1"
              />
            </div>
          </div>

          {/* Piece Dimensions */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-3">
            <label className="block text-xs font-semibold text-[var(--mt)] uppercase tracking-wider">
              2. Medidas da Peça / Produto (mm)
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[var(--mt)]">Largura da Peça (mm)</label>
                <input
                  type="number"
                  value={pieceW}
                  onChange={(e) => setPieceW(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-bold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5 mt-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-[var(--mt)]">Altura da Peça (mm)</label>
                <input
                  type="number"
                  value={pieceH}
                  onChange={(e) => setPieceH(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-bold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5 mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[var(--bd)]">
              <div>
                <label className="text-[11px] text-[var(--mt)]">Sangria (cada lado)</label>
                <select
                  value={sangriaMm}
                  onChange={(e) => setSangriaMm(Number(e.target.value))}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5 mt-1"
                >
                  <option value={0}>Sem sangria (0 mm)</option>
                  <option value={1}>1 mm</option>
                  <option value={2}>2 mm (cartões)</option>
                  <option value={3}>3 mm (padrão)</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-[var(--mt)]">Espaço de Corte (mm)</label>
                <input
                  type="number"
                  value={espacoMm}
                  onChange={(e) => setEspacoMm(Math.max(0, Number(e.target.value)))}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5 mt-1"
                />
              </div>
            </div>
          </div>

          {/* Print Run (Tiragem) Calculator */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 space-y-3">
            <label className="block text-xs font-semibold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Calculator className="w-4 h-4" />
              <span>3. Calculadora de Tiragem & Folhas</span>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[var(--mt)]">Tiragem Desejada (peças)</label>
                <input
                  type="number"
                  min="1"
                  step="100"
                  value={qtdDesejada}
                  onChange={(e) => setQtdDesejada(Math.max(1, Number(e.target.value)))}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-bold border border-[var(--bd)] focus:border-emerald-500 focus:outline-hidden rounded-xl p-2.5 mt-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-[var(--mt)]">Quebra / Acerto (%)</label>
                <select
                  value={quebraPorcento}
                  onChange={(e) => setQuebraPorcento(Number(e.target.value))}
                  className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs border border-[var(--bd)] focus:border-emerald-500 focus:outline-hidden rounded-xl p-2.5 mt-1"
                >
                  <option value={0}>0% (exato)</option>
                  <option value={3}>3% (digital)</option>
                  <option value={5}>5% (recomendado)</option>
                  <option value={10}>10% (offset/verniz)</option>
                  <option value={15}>15% (acabamentos complexos)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-[#8b93a4]">Custo estimado por folha impressa (R$)</label>
              <input
                type="text"
                value={custoPorFolha}
                onChange={(e) => setCustoPorFolha(e.target.value)}
                placeholder="1.50"
                className="w-full bg-black text-white text-xs border border-[#1d2029] focus:border-emerald-500 focus:outline-hidden rounded-xl p-2.5 mt-1"
              />
            </div>
          </div>
        </div>

        {/* Right Output & Diagram */}
        <div className="lg:col-span-7 space-y-5">
          {/* Main Results Banner */}
          <div className="bg-[#0b0c10] border border-[#0067f4]/40 rounded-2xl p-5 md:p-6 space-y-4 shadow-[0_0_20px_rgba(0,103,244,0.15)]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1d2029]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#60a5fa] bg-[#001b4a] px-2.5 py-0.5 rounded-full border border-[#0067f4]/30">
                  Melhor Configuração Encontrada
                </span>
                <h2 className="text-2xl font-black text-white tracking-tight mt-1 flex items-baseline gap-2">
                  <span>{best.total}</span>
                  <span className="text-sm font-semibold text-[#8b93a4]">peças por folha</span>
                </h2>
              </div>

              <div className="flex items-center gap-3 bg-black px-4 py-2 rounded-xl border border-[#1d2029]">
                <Percent className="w-4 h-4 text-emerald-400" />
                <div>
                  <p className="text-[10px] text-[#8b93a4]">Aproveitamento</p>
                  <p className="text-sm font-bold text-emerald-400">{utilizationPercent}% da folha</p>
                </div>
              </div>
            </div>

            {/* Layout Comparison */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-xl bg-black border border-[#1d2029]">
                <p className="text-[10px] text-[#8b93a4]">Em Pé (Normal)</p>
                <p className="font-bold text-white mt-0.5">{total1} peças ({cols1} × {rows1})</p>
              </div>
              <div className="p-2.5 rounded-xl bg-black border border-[#1d2029]">
                <p className="text-[10px] text-[#8b93a4]">Deitado (Giro 90°)</p>
                <p className="font-bold text-white mt-0.5">{total2} peças ({cols2} × {rows2})</p>
              </div>
              <div className="col-span-2 sm:col-span-1 p-2.5 rounded-xl bg-black border border-[#1d2029]">
                <p className="text-[10px] text-[#8b93a4]">Estratégia Escolhida</p>
                <p className="font-bold text-[#60a5fa] mt-0.5 truncate">{best.name}</p>
              </div>
            </div>

            {/* Tiragem Output Cards */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-[#001b4a]/60 to-[#0b0c10] border border-[#0067f4]/30 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <p className="text-[10px] text-[#8b93a4]">Folhas Líquidas</p>
                <p className="text-base font-bold text-white">{folhasExatas}</p>
                <p className="text-[10px] text-[#8b93a4]">{qtdDesejada} peças</p>
              </div>
              <div>
                <p className="text-[10px] text-[#8b93a4]">Quebra (+{quebraPorcento}%)</p>
                <p className="text-base font-bold text-amber-400">+{quebraFolhas}</p>
                <p className="text-[10px] text-[#8b93a4]">acerto de máquina</p>
              </div>
              <div>
                <p className="text-[10px] text-[#8b93a4]">Total a Imprimir</p>
                <p className="text-base font-bold text-[#60a5fa]">{totalFolhasComQuebra}</p>
                <p className="text-[10px] text-[#8b93a4]">folhas de {selectedSheetId.toUpperCase()}</p>
              </div>
              <div>
                <p className="text-[10px] text-[#8b93a4]">Custo Estimado</p>
                <p className="text-base font-bold text-emerald-400">
                  {custoTotal > 0 ? `R$ ${custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                </p>
                <p className="text-[10px] text-[#8b93a4]">R$ {custoPorFolha}/folha</p>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              {showSavePrompt ? (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={saveTitleInput}
                    onChange={(e) => setSaveTitleInput(e.target.value)}
                    placeholder="Nome do cálculo..."
                    className="bg-[var(--bg)] border border-[#0067f4] rounded-xl px-2.5 py-1.5 text-xs text-[var(--tx)] w-56 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (saveTitleInput.trim()) {
                        saveCalculation({
                          title: saveTitleInput.trim(),
                          sheetName: selectedSheetId.toUpperCase(),
                          sheetW,
                          sheetH,
                          pieceW,
                          pieceH,
                          totalPoses: best.total,
                          utilizationPercent: Number(utilizationPercent),
                          qtdDesejada,
                          folhasNecessarias: totalFolhasComQuebra,
                        });
                        setSavedSuccess(true);
                        setShowSavePrompt(false);
                        setTimeout(() => setSavedSuccess(false), 2500);
                      }
                    }}
                    className="text-xs px-3 py-1.5 rounded-xl bg-[#0067f4] text-white font-semibold cursor-pointer"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSavePrompt(false)}
                    className="text-xs px-2 py-1.5 rounded-xl bg-[var(--sf2)] text-[var(--mt)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSaveTitleInput(`${pieceW}x${pieceH} mm em ${selectedSheetId.toUpperCase()} (${best.total} poses)`);
                    setShowSavePrompt(true);
                  }}
                  className="text-xs px-3.5 py-1.5 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-[var(--tx)] flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {savedSuccess ? (
                    <>
                      <BookmarkCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400 font-semibold">Cálculo Salvo no Perfil!</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3.5 h-3.5 text-[#0067f4]" />
                      <span>Salvar Cálculo no Perfil</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Interactive Sheet Diagram */}
          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-4 md:p-5 flex flex-col items-center">
            <div className="w-full flex items-center justify-between pb-3 mb-3 border-b border-[var(--bd)] text-xs">
              <span className="font-bold text-[var(--tx)] flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#0067f4]" />
                Diagrama da Folha de Impressão ({sheetW} × {sheetH} mm)
              </span>
              <span className="text-[11px] text-[var(--mt)] font-mono">
                {best.total} peças posicionadas
              </span>
            </div>

            {/* SVG Sheet Render with Pinch-to-Zoom & Fullscreen */}
            <div className="w-full">
              <ZoomablePreview
                title={`Folha ${sheetW} × ${sheetH} mm`}
                subtitle={`${best.total} peças · ${utilizationPercent}% aproveitamento`}
              >
                <svg
                  width={svgW}
                  height={svgH}
                  viewBox={`0 0 ${sheetW} ${sheetH}`}
                  className="max-w-full h-auto rounded-sm border border-[var(--bd)] bg-[#0B1930] shadow-inner"
                >
                {/* Gripper margin (Pinça) on bottom */}
                <rect
                  x={0}
                  y={sheetH - pincaMm}
                  width={sheetW}
                  height={pincaMm}
                  fill="rgba(239, 68, 68, 0.2)"
                  stroke="#ef4444"
                  strokeWidth={0.5}
                  strokeDasharray="2,2"
                />
                <text
                  x={sheetW / 2}
                  y={sheetH - pincaMm / 2 + 1.5}
                  textAnchor="middle"
                  fill="#ef4444"
                  fontSize={Math.max(4, pincaMm * 0.55)}
                  fontFamily="sans-serif"
                >
                  Pinça {pincaMm}mm
                </text>

                {/* Printable border */}
                <rect
                  x={sideMarginMm}
                  y={sideMarginMm}
                  width={usableW}
                  height={usableH}
                  fill="none"
                  stroke="rgba(220, 232, 242, 0.2)"
                  strokeWidth={0.5}
                />

                {/* Main grid pieces */}
                {Array.from({ length: best.rows }).map((_, r) =>
                  Array.from({ length: best.cols }).map((_, c) => {
                    const x = sideMarginMm + c * best.itemW;
                    const y = sideMarginMm + r * best.itemH;
                    const index = r * best.cols + c + 1;
                    return (
                      <g key={`main-${r}-${c}`}>
                        <rect
                          x={x}
                          y={y}
                          width={best.itemW - (espacoMm > 0 ? espacoMm : 0.4)}
                          height={best.itemH - (espacoMm > 0 ? espacoMm : 0.4)}
                          fill="rgba(0, 103, 244, 0.2)"
                          stroke="#0067f4"
                          strokeWidth={0.5}
                          rx={1}
                        />
                        <text
                          x={x + best.itemW / 2}
                          y={y + best.itemH / 2 + 2}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize={Math.min(10, Math.min(best.itemW, best.itemH) * 0.35)}
                          fontWeight="bold"
                          fontFamily="sans-serif"
                        >
                          {index}
                        </text>
                      </g>
                    );
                  })
                )}

                {/* Mixed layout pieces (in the residual space) */}
                {(() => {
                  const mixed = best.mixed;
                  if (!mixed) return null;
                  return Array.from({ length: mixed.extraRows }).map((_, er) =>
                    Array.from({ length: mixed.extraCols }).map((_, ec) => {
                      const mx = sideMarginMm + mixed.startX + ec * mixed.extraItemW;
                      const my = sideMarginMm + mixed.startY + er * mixed.extraItemH;
                      const index = best.cols * best.rows + er * mixed.extraCols + ec + 1;
                      return (
                        <g key={`extra-${er}-${ec}`}>
                          <rect
                            x={mx}
                            y={my}
                            width={mixed.extraItemW - (espacoMm > 0 ? espacoMm : 0.4)}
                            height={mixed.extraItemH - (espacoMm > 0 ? espacoMm : 0.4)}
                            fill="rgba(16, 185, 129, 0.2)"
                            stroke="#10b981"
                            strokeWidth={0.5}
                            rx={1}
                          />
                          <text
                            x={mx + mixed.extraItemW / 2}
                            y={my + mixed.extraItemH / 2 + 2}
                            textAnchor="middle"
                            fill="#10b981"
                            fontSize={Math.min(9, Math.min(mixed.extraItemW, mixed.extraItemH) * 0.35)}
                            fontWeight="bold"
                            fontFamily="sans-serif"
                          >
                            {index}
                          </text>
                        </g>
                      );
                    })
                  );
                })()}
                </svg>
              </ZoomablePreview>
            </div>

            {/* Diagram Legend */}
            <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-[var(--mt)] pt-3">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#0067f4]/40 border border-[#0067f4]" />
                Peça Padrão ({best.itemW.toFixed(0)} × {best.itemH.toFixed(0)}mm)
              </span>
              {best.mixed && (
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-xs bg-emerald-500/40 border border-emerald-500" />
                  Peça em Aproveitamento Misto
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-rose-500/30 border border-dashed border-rose-500" />
                Área de Pinça ({pincaMm}mm)
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
