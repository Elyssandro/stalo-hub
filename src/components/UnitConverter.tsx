import React, { useState } from 'react';
import { UnitKey, PaperSize } from '../types';
import { Copy, Check, Info, Sparkles } from 'lucide-react';

const MM_IN = 25.4;

const UNITS: { key: UnitKey; label: string; unitSymbol: string }[] = [
  { key: 'mm', label: 'Milímetros', unitSymbol: 'mm' },
  { key: 'cm', label: 'Centímetros', unitSymbol: 'cm' },
  { key: 'm', label: 'Metros', unitSymbol: 'm' },
  { key: 'in', label: 'Polegadas', unitSymbol: 'in' },
  { key: 'pt', label: 'Pontos Tipográficos', unitSymbol: 'pt' },
  { key: 'pc', label: 'Paicas', unitSymbol: 'pc' },
  { key: 'px', label: 'Pixels', unitSymbol: 'px' },
];

const FACTORS: Record<Exclude<UnitKey, 'px'>, number> = {
  mm: 1,
  cm: 10,
  m: 1000,
  in: MM_IN,
  pt: MM_IN / 72,
  pc: MM_IN / 6,
};

const PAPEL_PADRAO: PaperSize[] = [
  { name: 'A0', widthMm: 841, heightMm: 1189, category: 'iso' },
  { name: 'A1', widthMm: 594, heightMm: 841, category: 'iso' },
  { name: 'A2', widthMm: 420, heightMm: 594, category: 'iso' },
  { name: 'A3', widthMm: 297, heightMm: 420, category: 'iso' },
  { name: 'A4', widthMm: 210, heightMm: 297, category: 'iso' },
  { name: 'A5', widthMm: 148, heightMm: 210, category: 'iso' },
  { name: 'A6', widthMm: 105, heightMm: 148, category: 'iso' },
  { name: 'SRA3', widthMm: 320, heightMm: 450, category: 'grafica' },
  { name: 'SRA4', widthMm: 225, heightMm: 320, category: 'grafica' },
  { name: 'Carta (Letter)', widthMm: 215.9, heightMm: 279.4, category: 'iso' },
  { name: 'Ofício (Legal)', widthMm: 215.9, heightMm: 355.6, category: 'iso' },
  { name: 'Tablóide', widthMm: 279.4, heightMm: 431.8, category: 'iso' },
  { name: 'Cartão de Visita', widthMm: 90, heightMm: 50, category: 'comunicacao' },
  { name: 'Cartão Duplo', widthMm: 100, heightMm: 90, category: 'comunicacao' },
  { name: 'Tag / Etiqueta', widthMm: 80, heightMm: 50, category: 'comunicacao' },
  { name: 'Folha 66 × 96 cm', widthMm: 660, heightMm: 960, category: 'grafica' },
  { name: 'Folha 64 × 88 cm', widthMm: 640, heightMm: 880, category: 'grafica' },
];

const DPI_PRESETS = [
  { val: 72, label: '72 (Web / Telas)' },
  { val: 150, label: '150 (Grandes Formatos)' },
  { val: 300, label: '300 (Offset / Padrão Gráfica)' },
  { val: 600, label: '600 (Alta Definição)' },
];

export const UnitConverter: React.FC = () => {
  const [valStr, setValStr] = useState<string>('210');
  const [unit, setUnit] = useState<UnitKey>('mm');
  const [dpiStr, setDpiStr] = useState<string>('300');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parseNum = (s: string): number => {
    const cleaned = String(s).trim().replace(',', '.');
    return cleaned !== '' && /^-?\d*\.?\d+$/.test(cleaned) ? parseFloat(cleaned) : NaN;
  };

  const valNum = parseNum(valStr);
  const dpiNum = parseNum(dpiStr);
  const dpiOk = !isNaN(dpiNum) && dpiNum > 0;

  const toMillimeters = (v: number, u: UnitKey, dpi: number): number => {
    if (u === 'px') return (v * MM_IN) / dpi;
    return v * FACTORS[u];
  };

  const fromMillimeters = (mm: number, u: UnitKey, dpi: number): number => {
    if (u === 'px') return (mm * dpi) / MM_IN;
    return mm / FACTORS[u];
  };

  const formatNumber = (n: number, maxDecimals: number = 4): string => {
    return n.toLocaleString('pt-BR', { maximumFractionDigits: maxDecimals });
  };

  const handleCopy = (text: string, key: string) => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
      } catch {}
      textarea.remove();
    }

    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(null);
    }, 1500);
  };

  let mmVal = 0;
  let canCompute = false;
  if (!isNaN(valNum) && dpiOk) {
    mmVal = toMillimeters(valNum, unit, dpiNum);
    canCompute = true;
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight">Conversor de Medidas & DPI</h1>
        <p className="text-sm text-[var(--mt)] mt-1">
          Digite qualquer medida em milímetros, polegadas, pontos, paicas ou pixels e obtenha a equivalência instantânea em todas as unidades de pré-impressão.
        </p>
      </div>

      {/* Main Calculation Panel */}
      <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-5 md:p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          {/* Valor */}
          <div className="sm:col-span-5 space-y-1.5">
            <label htmlFor="val-input" className="block text-xs font-semibold text-[var(--mt)]">
              Valor de entrada
            </label>
            <div className="relative">
              <input
                id="val-input"
                type="text"
                inputMode="decimal"
                value={valStr}
                onChange={(e) => setValStr(e.target.value)}
                placeholder="Ex: 210 ou 29,7"
                className="w-full bg-[var(--sf2)] text-[var(--tx)] text-lg font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl px-3.5 py-2.5 transition-colors"
              />
              <span className="absolute right-3.5 top-3 text-xs font-bold text-[var(--mt)] uppercase">
                {unit}
              </span>
            </div>
          </div>

          {/* Unidade */}
          <div className="sm:col-span-4 space-y-1.5">
            <label htmlFor="unit-select" className="block text-xs font-semibold text-[var(--mt)]">
              Unidade atual
            </label>
            <select
              id="unit-select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as UnitKey)}
              className="w-full bg-[var(--sf2)] text-[var(--tx)] font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl px-3.5 py-3 transition-colors text-sm"
            >
              {UNITS.map((u) => (
                <option key={u.key} value={u.key}>
                  {u.label} ({u.unitSymbol})
                </option>
              ))}
            </select>
          </div>

          {/* DPI */}
          <div className="sm:col-span-3 space-y-1.5">
            <label htmlFor="dpi-input" className="block text-xs font-semibold text-[var(--mt)]">
              DPI (Resolução)
            </label>
            <input
              id="dpi-input"
              type="text"
              inputMode="numeric"
              value={dpiStr}
              onChange={(e) => setDpiStr(e.target.value)}
              placeholder="300"
              className="w-full bg-[var(--sf2)] text-[var(--tx)] font-semibold border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl px-3.5 py-2.5 transition-colors"
            />
          </div>
        </div>

        {/* Quick DPI Preset Buttons */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--bd)]">
          <span className="text-[11px] font-semibold text-[var(--mt)] mr-1">Presets de DPI:</span>
          {DPI_PRESETS.map((p) => (
            <button
              key={p.val}
              onClick={() => setDpiStr(String(p.val))}
              className={`text-xs px-2.5 py-1 rounded-lg border transition-all ${
                Number(dpiStr) === p.val
                  ? 'bg-[#0067f4]/15 border-[#0067f4] text-[#0067f4] dark:text-[#60a5fa] font-semibold'
                  : 'bg-[var(--sf2)] border-[var(--bd)] text-[var(--mt)] hover:text-[var(--tx)] hover:border-[#0067f4]/50'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Validation Notes */}
        {!dpiOk && (
          <p className="text-xs text-rose-400 flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/20 px-3 py-2 rounded-xl">
            <Info className="w-4 h-4 shrink-0" />
            Por favor, informe um DPI maior que zero (exemplo: 300 para gráfica, 72 para web).
          </p>
        )}
        {isNaN(valNum) && (
          <p className="text-xs text-amber-400 flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/20 px-3 py-2 rounded-xl">
            <Info className="w-4 h-4 shrink-0" />
            Digite um número válido no campo de valor (pode usar vírgula ou ponto decimal).
          </p>
        )}

        {/* Converted Values Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {UNITS.map((u) => {
            const formatted = canCompute ? formatNumber(fromMillimeters(mmVal, u.key, dpiNum)) : '—';
            const isCopied = copiedKey === u.key;
            const isSource = u.key === unit;

            return (
              <div
                key={u.key}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                  isSource
                    ? 'bg-[#0067f4]/10 border-[#0067f4]/60'
                    : 'bg-[var(--sf2)] border-[var(--bd)] hover:border-[var(--bd2)]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[var(--mt)]">{u.label}</span>
                    <span className="text-[10px] uppercase font-bold text-[#0067f4] dark:text-[#60a5fa] bg-[var(--sf)] px-1.5 py-0.2 rounded-sm border border-[var(--bd)]">
                      {u.unitSymbol}
                    </span>
                  </div>
                  <div className="text-lg font-bold text-[var(--tx)] tracking-tight truncate mt-0.5">
                    {formatted}
                  </div>
                </div>

                <button
                  onClick={() => canCompute && handleCopy(formatted, u.key)}
                  disabled={!canCompute}
                  title="Copiar valor"
                  className={`shrink-0 p-2 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-all ${
                    isCopied
                      ? 'bg-emerald-500/10 border-emerald-500 text-emerald-500 dark:text-emerald-400'
                      : 'bg-[var(--sf)] border-[var(--bd)] text-[var(--mt)] hover:text-[var(--tx)] hover:border-[#0067f4]'
                  } disabled:opacity-30 disabled:cursor-not-allowed`}
                >
                  {isCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Reference Table of Paper Formats */}
      <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-5 md:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[var(--tx)]">Formatos Comuns & Resoluções em Pixels</h2>
            <p className="text-xs text-[var(--mt)]">
              Clique em qualquer formato para carregar suas medidas diretamente no conversor.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#60a5fa] font-medium bg-[#001b4a]/60 border border-[#0067f4]/40 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5" />
            Cálculo a {dpiOk ? formatNumber(dpiNum, 0) : '300'} DPI
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--bd)]">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="bg-[var(--sf2)] text-[var(--mt)] border-b border-[var(--bd)] text-xs font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Formato / Produto</th>
                <th className="py-3 px-4">Tamanho Real (mm)</th>
                <th className="py-3 px-4">Pontos (pt)</th>
                <th className="py-3 px-4">Pixels a {dpiOk ? formatNumber(dpiNum, 0) : 300} DPI</th>
                <th className="py-3 px-4 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bd)]">
              {PAPEL_PADRAO.map((p) => {
                const effectiveDpi = dpiOk ? dpiNum : 300;
                const pxW = Math.round(fromMillimeters(p.widthMm, 'px', effectiveDpi));
                const pxH = Math.round(fromMillimeters(p.heightMm, 'px', effectiveDpi));
                const ptW = Math.round(fromMillimeters(p.widthMm, 'pt', effectiveDpi));
                const ptH = Math.round(fromMillimeters(p.heightMm, 'pt', effectiveDpi));

                return (
                  <tr key={p.name} className="hover:bg-[var(--sf2)]/60 transition-colors group">
                    <td className="py-3 px-4 font-semibold text-[var(--tx)] flex items-center gap-2">
                      <span>{p.name}</span>
                      {p.category === 'grafica' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20">
                          Gráfica
                        </span>
                      )}
                      {p.category === 'comunicacao' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          Comercial
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[var(--tx)] font-mono text-xs">
                      {p.widthMm} × {p.heightMm} mm
                    </td>
                    <td className="py-3 px-4 text-[var(--mt)] font-mono text-xs">
                      {ptW} × {ptH} pt
                    </td>
                    <td className="py-3 px-4 text-[#60a5fa] font-mono text-xs font-medium">
                      {formatNumber(pxW, 0)} × {formatNumber(pxH, 0)} px
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          setValStr(String(p.widthMm));
                          setUnit('mm');
                        }}
                        className="text-xs px-2.5 py-1 rounded-lg bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] text-[var(--tx)] hover:text-white transition-colors"
                      >
                        Usar Largura ({p.widthMm}mm)
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
