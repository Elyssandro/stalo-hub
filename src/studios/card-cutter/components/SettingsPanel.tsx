import React from 'react';
import {
  FileText,
  Sliders,
  Maximize2,
  Minimize2,
  Printer,
  Sparkles,
  Scissors,
  Layers,
  HelpCircle,
  Check,
  AlertTriangle,
  LayoutGrid,
  Wand2,
} from 'lucide-react';
import { AutoCropStrategy, CardItem, ImpositionResult, LayoutOptimizationMode, SheetSettings } from '../types/card';
import { CARD_PRESETS, PAPER_PRESETS } from '../utils/layoutEngine';

interface SettingsPanelProps {
  settings: SheetSettings;
  onChangeSettings: (newSettings: SheetSettings) => void;
  imposition: ImpositionResult;
  cardsCount: number;
  cards: CardItem[];
  onAutoCropAll: () => void;
  onMountSheets: () => void;
  onGeneratePdf: () => void;
  isGeneratingPdf: boolean;
  onOpenDuplexManager?: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  onChangeSettings,
  imposition,
  cardsCount,
  cards,
  onAutoCropAll,
  onMountSheets,
  onGeneratePdf,
  isGeneratingPdf,
  onOpenDuplexManager,
}) => {
  const update = (partial: Partial<SheetSettings>) => {
    onChangeSettings({ ...settings, ...partial });
  };

  const handleCardPreset = (presetKey: string) => {
    const p = CARD_PRESETS[presetKey];
    if (p) {
      update({
        cardWidthMm: p.width,
        cardHeightMm: p.height,
      });
    }
  };

  const handlePaperPreset = (presetKey: string) => {
    const p = PAPER_PRESETS[presetKey];
    if (p) {
      update({
        paperSize: presetKey as any,
        paperWidthMm: p.width,
        paperHeightMm: p.height,
      });
    }
  };

  const handleEqualMargins = (val: number) => {
    update({
      marginTopMm: val,
      marginBottomMm: val,
      marginLeftMm: val,
      marginRightMm: val,
    });
  };

  return (
    <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 lg:p-6 space-y-6">
      {/* Panel Header */}
      <div className="flex items-center justify-between pb-3 border-b border-neutral-800">
        <div className="flex items-center gap-2 text-neutral-100 font-bold">
          <Sliders className="w-5 h-5 text-amber-400" />
          <span>Configurações Gráficas de Impressão</span>
        </div>
      </div>

      {/* 1. Real-time Summary Counters (Requirement 15) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3.5 bg-neutral-950/80 rounded-xl border border-neutral-800/80">
        <div>
          <span className="text-[11px] text-neutral-400 block">Cartas Únicas</span>
          <span className="text-base sm:text-lg font-bold font-mono text-neutral-100 tabular-nums">
            {cardsCount}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-neutral-400 block">Total com Cópias</span>
          <span className="text-base sm:text-lg font-bold font-mono text-amber-400 tabular-nums">
            {imposition.totalCardsWithCopies}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-neutral-400 block">Por Folha</span>
          <span className="text-base sm:text-lg font-bold font-mono text-emerald-400 tabular-nums">
            {imposition.cardsPerSheet} cartas
          </span>
        </div>
        <div>
          <span className="text-[11px] text-neutral-400 block">Folhas Necessárias</span>
          <span className="text-base sm:text-lg font-bold font-mono text-amber-400 tabular-nums">
            {imposition.totalPagesNeeded}
          </span>
        </div>
      </div>

      {/* Layout Efficiency & Optimization Mode */}
      <div className="p-3.5 bg-neutral-950/60 rounded-xl border border-neutral-800/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-neutral-200">
            <LayoutGrid className="w-4 h-4 text-amber-400" />
            <span>Algoritmo de Otimização da Folha</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-mono">
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
              {imposition.paperYieldPercentage}% uso do papel
            </span>
            {imposition.layoutStrategyUsed === 'hybrid-guillotine' && (imposition.yieldGainPercent ?? 0) > 0 && (
              <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 font-bold">
                Híbrido +{imposition.yieldGainPercent}% cartas
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          {[
            {
              id: 'duplex-smart' as LayoutOptimizationMode,
              title: 'Duplex Inteligente',
              desc: 'Empacotamento híbrido + agrupamento por verso',
            },
            {
              id: 'hybrid' as LayoutOptimizationMode,
              title: 'Híbrido (Máx Papel)',
              desc: 'Combina cartas 0° + 90° em faixas guilhotina',
            },
            {
              id: 'grid' as LayoutOptimizationMode,
              title: 'Grade Uniforme',
              desc: 'Orientação única tradicional em colunas × linhas',
            },
          ].map((opt) => {
            const active = (settings.layoutOptimizationMode || 'duplex-smart') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => update({ layoutOptimizationMode: opt.id })}
                className={`p-2 rounded-lg border text-left transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                    : 'border-neutral-800 bg-neutral-900/70 text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <span className="block font-semibold text-[11px]">{opt.title}</span>
                <span className="block text-[10px] opacity-75 leading-tight mt-0.5">{opt.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Tamanho da Carta (Requirement 5) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-200 uppercase tracking-wider">
            Tamanho Final da Carta
          </label>
          <span className="text-xs font-mono text-amber-400">
            {settings.cardWidthMm} × {settings.cardHeightMm} mm
          </span>
        </div>

        {/* Card Presets */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-xs">
          {Object.entries(CARD_PRESETS).map(([key, p]) => {
            const isMatch =
              settings.cardWidthMm === p.width && settings.cardHeightMm === p.height;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleCardPreset(key)}
                className={`px-2.5 py-1.5 rounded-lg border text-left transition-colors truncate ${
                  isMatch
                    ? 'border-amber-400 bg-amber-500/15 text-amber-300 font-semibold'
                    : 'border-neutral-800 bg-neutral-950/60 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800'
                }`}
                title={p.name}
              >
                {p.width} × {p.height} mm
              </button>
            );
          })}
        </div>

        {/* Custom Card Dimensions */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <label className="text-[11px] text-neutral-400 block mb-1">Largura (mm)</label>
            <input
              type="number"
              step="0.5"
              min="10"
              max="500"
              value={settings.cardWidthMm}
              onChange={(e) => update({ cardWidthMm: parseFloat(e.target.value) || 63 })}
              className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100 focus:outline-none focus:border-amber-500"
            />
          </div>
          <div>
            <label className="text-[11px] text-neutral-400 block mb-1">Altura (mm)</label>
            <input
              type="number"
              step="0.5"
              min="10"
              max="500"
              value={settings.cardHeightMm}
              onChange={(e) => update({ cardHeightMm: parseFloat(e.target.value) || 88 })}
              className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </div>

      {/* 3. Papel & Orientação (Requirement 6) */}
      <div className="space-y-3 pt-2 border-t border-neutral-800">
        <label className="text-xs font-semibold text-neutral-200 uppercase tracking-wider block">
          Formato do Papel
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] text-neutral-400 block mb-1">Tipo de Papel</label>
            <select
              value={settings.paperSize}
              onChange={(e) => handlePaperPreset(e.target.value)}
              className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs text-neutral-200 focus:outline-none focus:border-amber-500"
            >
              {Object.entries(PAPER_PRESETS).map(([key, val]) => (
                <option key={key} value={key} className="bg-neutral-900 text-white">
                  {val.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] text-neutral-400 block mb-1">Orientação da Folha</label>
            <select
              value={settings.sheetOrientation}
              onChange={(e) => update({ sheetOrientation: e.target.value as any })}
              className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs text-neutral-200 focus:outline-none focus:border-amber-500"
            >
              <option value="auto" className="bg-neutral-900 text-white">
                Automático (Maior Aproveitamento)
              </option>
              <option value="portrait" className="bg-neutral-900 text-white">
                Retrato (Vertical)
              </option>
              <option value="landscape" className="bg-neutral-900 text-white">
                Paisagem (Horizontal)
              </option>
            </select>
          </div>
        </div>

        {settings.paperSize === 'Personalizado' && (
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-[11px] text-neutral-400 block mb-1">Largura Folha (mm)</label>
              <input
                type="number"
                value={settings.paperWidthMm}
                onChange={(e) => update({ paperWidthMm: parseFloat(e.target.value) || 210 })}
                className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
              />
            </div>
            <div>
              <label className="text-[11px] text-neutral-400 block mb-1">Altura Folha (mm)</label>
              <input
                type="number"
                value={settings.paperHeightMm}
                onChange={(e) => update({ paperHeightMm: parseFloat(e.target.value) || 297 })}
                className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
              />
            </div>
          </div>
        )}
      </div>

      {/* 4. Margens, Espaçamento & Sangria (Requirements 8, 9, 10) */}
      <div className="space-y-3 pt-2 border-t border-neutral-800">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-neutral-200 uppercase tracking-wider">
            Margens & Espaçamento
          </label>
          <label className="flex items-center gap-1.5 text-xs text-neutral-400 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.marginsLinked}
              onChange={(e) => update({ marginsLinked: e.target.checked })}
              className="accent-amber-400 rounded"
            />
            <span>Margens iguais</span>
          </label>
        </div>

        {settings.marginsLinked ? (
          <div>
            <label className="text-[11px] text-neutral-400 block mb-1">
              Margens em todos os lados (mm)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="50"
              value={settings.marginTopMm}
              onChange={(e) => handleEqualMargins(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="text-[10px] text-neutral-400 block mb-1">Superior (mm)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={settings.marginTopMm}
                onChange={(e) => update({ marginTopMm: parseFloat(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-neutral-400 block mb-1">Inferior (mm)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={settings.marginBottomMm}
                onChange={(e) => update({ marginBottomMm: parseFloat(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-neutral-400 block mb-1">Esquerda (mm)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={settings.marginLeftMm}
                onChange={(e) => update({ marginLeftMm: parseFloat(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-neutral-400 block mb-1">Direita (mm)</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={settings.marginRightMm}
                onChange={(e) => update({ marginRightMm: parseFloat(e.target.value) || 0 })}
                className="w-full px-2 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <label className="text-[11px] text-neutral-400 block mb-1">
              Espaçamento entre cartas (mm)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="20"
              value={settings.spacingMm}
              onChange={(e) => update({ spacingMm: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
              title="0 mm para cartas encostadas (corte de guilhotina único)"
            />
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              (0 mm para cartas encostadas)
            </span>
          </div>

          <div>
            <label className="text-[11px] text-neutral-400 block mb-1">Sangria (Bleed mm)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              max="10"
              value={settings.bleedMm}
              onChange={(e) => update({ bleedMm: parseFloat(e.target.value) || 0 })}
              className="w-full px-3 py-1.5 bg-neutral-950 border border-neutral-800 rounded-lg text-xs font-mono text-neutral-100"
            />
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              (Margem de segurança gráfica)
            </span>
          </div>
        </div>

        <div>
          <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={settings.centerLayout}
              onChange={(e) => update({ centerLayout: e.target.checked })}
              className="accent-amber-400 rounded"
            />
            <span>Centralizar automaticamente grade de cartas na folha</span>
          </label>
        </div>
      </div>

      {/* 5. Marcas de Corte & Duplex (Requirements 11 & 18) */}
      <div className="space-y-3 pt-2 border-t border-neutral-800">
        <label className="flex items-center justify-between text-xs font-semibold text-neutral-200 cursor-pointer">
          <span className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-amber-400" />
            <span>Marcas de Corte Profissionais</span>
          </span>
          <input
            type="checkbox"
            checked={settings.cutMarks}
            onChange={(e) => update({ cutMarks: e.target.checked })}
            className="accent-amber-400 rounded w-4 h-4"
          />
        </label>

        {settings.cutMarks && (
          <div className="grid grid-cols-3 gap-2 p-3 bg-neutral-950 rounded-xl border border-neutral-800/80">
            <div>
              <label className="text-[10px] text-neutral-400 block mb-1">Comprimento (mm)</label>
              <input
                type="number"
                step="0.5"
                min="1"
                max="15"
                value={settings.cutMarkLengthMm}
                onChange={(e) => update({ cutMarkLengthMm: parseFloat(e.target.value) || 4 })}
                className="w-full px-2 py-1 bg-neutral-900 border border-neutral-800 rounded text-xs font-mono text-neutral-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-neutral-400 block mb-1">Espessura (mm)</label>
              <input
                type="number"
                step="0.05"
                min="0.1"
                max="1"
                value={settings.cutMarkThicknessMm}
                onChange={(e) => update({ cutMarkThicknessMm: parseFloat(e.target.value) || 0.25 })}
                className="w-full px-2 py-1 bg-neutral-900 border border-neutral-800 rounded text-xs font-mono text-neutral-100"
              />
            </div>
            <div>
              <label className="text-[10px] text-neutral-400 block mb-1">Distância (mm)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="10"
                value={settings.cutMarkDistanceMm}
                onChange={(e) => update({ cutMarkDistanceMm: parseFloat(e.target.value) || 1.5 })}
                className="w-full px-2 py-1 bg-neutral-900 border border-neutral-800 rounded text-xs font-mono text-neutral-100"
              />
            </div>
          </div>
        )}

        {/* Frente e Verso (Duplex) */}
        <div className="pt-2">
          <label className="flex items-center justify-between text-xs font-semibold text-neutral-200 cursor-pointer">
            <span className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Modo Frente e Verso (Duplex)</span>
            </span>
            <input
              type="checkbox"
              checked={settings.duplexMode}
              onChange={(e) => update({ duplexMode: e.target.checked })}
              className="accent-amber-400 rounded w-4 h-4"
            />
          </label>

          {settings.duplexMode && (
            <div className="mt-2.5 p-3.5 bg-neutral-950 rounded-xl border border-neutral-800/80 space-y-3">
              {/* Button to open Individual Backs Manager */}
              {onOpenDuplexManager && (
                <button
                  type="button"
                  onClick={onOpenDuplexManager}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold rounded-lg text-xs transition-colors shadow-sm"
                >
                  <Layers className="w-4 h-4 text-amber-400" />
                  <span>Gerenciar Versos Individuais por Carta (5 versos diferentes, etc.)</span>
                </button>
              )}

              {/* Back Margin / Registration Bleed */}
              <div className="p-2.5 bg-neutral-900/90 rounded-lg border border-neutral-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-neutral-200">
                    Margem de Registro / Expansão do Verso:
                  </label>
                  <span className="font-mono text-amber-400 text-xs font-bold">
                    +{settings.backMarginMm ?? 2} mm por lado
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="10"
                    value={settings.backMarginMm ?? 2}
                    onChange={(e) => update({ backMarginMm: Math.max(0, parseFloat(e.target.value) || 0) })}
                    className="w-20 px-2 py-1 bg-neutral-950 border border-neutral-800 rounded text-xs font-mono text-neutral-100"
                  />
                  <div className="text-[10px] text-neutral-400">
                    Frente: <strong className="text-neutral-200">{settings.cardWidthMm}×{settings.cardHeightMm} mm</strong>{' '}
                    ➜ Verso imprime a:{' '}
                    <strong className="text-amber-400 font-mono">
                      {settings.cardWidthMm + (settings.backMarginMm ?? 2) * 2}×
                      {settings.cardHeightMm + (settings.backMarginMm ?? 2) * 2} mm
                    </strong>
                  </div>
                </div>
                <span className="text-[10px] text-neutral-500 block">
                  Garante que pequenas variações de alinhamento frente e verso na impressora não deixem bordas brancas.
                </span>
              </div>

              {/* Cut Marks on Back toggle */}
              <label className="flex items-center justify-between text-xs text-neutral-300 cursor-pointer pt-1">
                <span>Ocultar marcas de corte no verso (Recomendado para gráfica)</span>
                <input
                  type="checkbox"
                  checked={!settings.backCutMarks}
                  onChange={(e) => update({ backCutMarks: !e.target.checked })}
                  className="accent-amber-400 rounded w-4 h-4"
                />
              </label>

              <div>
                <label className="text-[11px] text-neutral-400 block mb-1">
                  Tipo de Virada na Impressora:
                </label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => update({ duplexFlip: 'long-edge' })}
                    className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                      settings.duplexFlip === 'long-edge'
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300 font-semibold'
                        : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span className="block font-medium">Borda Longa</span>
                    <span className="text-[10px] opacity-70">Giro tipo Livro / Padrão</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => update({ duplexFlip: 'short-edge' })}
                    className={`px-3 py-2 rounded-lg border text-left transition-colors ${
                      settings.duplexFlip === 'short-edge'
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300 font-semibold'
                        : 'border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-white'
                    }`}
                  >
                    <span className="block font-medium">Borda Curta</span>
                    <span className="text-[10px] opacity-70">Giro tipo Bloco de Notas</span>
                  </button>
                </div>
              </div>

              {cards.length > 0 && (
                <div className="pt-1">
                  <label className="text-[11px] text-neutral-400 block mb-1">
                    Verso Padrão (quando não houver verso individual):
                  </label>
                  <select
                    value={settings.commonBackCardId || ''}
                    onChange={(e) => update({ commonBackCardId: e.target.value || undefined })}
                    className="w-full px-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-neutral-200"
                  >
                    <option value="">Espelhar a própria arte da carta</option>
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.isBackOnly ? '(Arte de Verso)' : `(${c.category})`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Advanced Duplex Optimization Toggles */}
              <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                <label className="flex items-center justify-between text-xs text-neutral-300 cursor-pointer">
                  <div>
                    <span className="block font-medium">Espaçamento automático anti-sobreposição</span>
                    <span className="text-[10px] text-neutral-500">
                      Garante folga de {(settings.backMarginMm ?? 2) * 2}mm entre cartas quando há versos diferentes
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.duplexAutoSpacing ?? false}
                    onChange={(e) => update({ duplexAutoSpacing: e.target.checked })}
                    className="accent-amber-400 rounded w-4 h-4 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between text-xs text-neutral-300 cursor-pointer">
                  <div>
                    <span className="block font-medium">Girar verso 180° na virada vertical (Borda Curta)</span>
                    <span className="text-[10px] text-neutral-500">
                      Mantém o topo do verso alinhado ao topo da frente ao virar como bloco de notas
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.duplexRotateBack180 ?? true}
                    onChange={(e) => update({ duplexRotateBack180: e.target.checked })}
                    className="accent-amber-400 rounded w-4 h-4 shrink-0"
                  />
                </label>
              </div>

              {/* Real-time Duplex Alignment Diagnostics */}
              {imposition.duplexAlignmentStatus && (
                <div className="p-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-neutral-300">
                    <span>
                      Eixo calculado:{' '}
                      <strong className="text-amber-300">
                        {imposition.duplexAlignmentStatus.flipAxis === 'horizontal'
                          ? 'Espelhamento Horizontal (↔)'
                          : 'Espelhamento Vertical (↕)'}
                      </strong>
                    </span>
                    <span className="font-mono text-neutral-400">
                      Orientação verso: {imposition.duplexAlignmentStatus.backRotationDeg}°
                    </span>
                  </div>

                  {imposition.duplexAlignmentStatus.hasOverlapRisk && (
                    <div className="flex items-start justify-between gap-2 p-2 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200">
                      <div className="flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>
                          Cartas com versos diferentes têm margem expandida de +{settings.backMarginMm ?? 2}mm,
                          causando sobreposição de {imposition.duplexAlignmentStatus.overlapMm}mm entre vizinhas.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => update({ duplexAutoSpacing: true })}
                        className="px-2 py-0.5 rounded bg-amber-400 text-neutral-950 font-bold text-[10px] shrink-0 hover:bg-amber-300"
                      >
                        Corrigir
                      </button>
                    </div>
                  )}

                  {imposition.duplexAlignmentStatus.edgeMarginWarning && (
                    <div className="flex items-start gap-1.5 p-2 rounded bg-rose-500/10 border border-rose-500/30 text-rose-200">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                      <span>
                        A margem de papel está menor que a expansão do verso (+{settings.backMarginMm ?? 2}mm); parte da sangria do verso toca a borda da folha.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* 6. Resolução & Qualidade de Exportação do PDF */}
        <div className="bg-neutral-900/60 rounded-xl p-4 border border-neutral-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
              <Printer className="w-4 h-4 text-amber-400" />
              <span>Resolução & Qualidade do PDF</span>
            </h3>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-300 font-bold">
              {settings.exportDpi || 300} DPI
            </span>
          </div>

          {/* DPI Resolution Selector */}
          <div>
            <label className="text-[11px] text-neutral-400 block mb-1.5">
              Resolução de Renderização (DPI):
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                {
                  dpi: 72,
                  label: '72 DPI',
                  sub: 'Rascunho / Web',
                  desc: 'Arquivo super leve (~500 KB - 1 MB), exportação rápida',
                },
                {
                  dpi: 150,
                  label: '150 DPI',
                  sub: 'Equilibrado',
                  desc: 'Bom equilíbrio (~2 - 4 MB), impressoras domésticas',
                },
                {
                  dpi: 300,
                  label: '300 DPI',
                  sub: 'Gráfica Pro',
                  desc: 'Padrão profissional (~8 - 15 MB), máxima nitidez',
                  recommended: true,
                },
                {
                  dpi: 600,
                  label: '600 DPI',
                  sub: 'Ultra / Fine-Art',
                  desc: 'Altíssima definição (~25 - 50 MB), microtextos',
                },
              ].map((option) => {
                const isSelected = (settings.exportDpi || 300) === option.dpi;
                return (
                  <button
                    key={option.dpi}
                    type="button"
                    onClick={() => update({ exportDpi: option.dpi as any })}
                    className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                      isSelected
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300 shadow-sm ring-1 ring-amber-400/30'
                        : 'border-neutral-800 bg-neutral-950/70 text-neutral-400 hover:text-white hover:border-neutral-750'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1">
                      <span className="font-bold text-xs">{option.label}</span>
                      {option.recommended && (
                        <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-amber-400/20 text-amber-300 font-bold">
                          Padrão
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-neutral-200">{option.sub}</span>
                    <span className="text-[9px] text-neutral-500 mt-1 line-clamp-2 leading-tight">
                      {option.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Native Vector PDF Preservation */}
          <div className="p-3 bg-neutral-950 rounded-xl border border-neutral-800 space-y-2">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-neutral-200">
                    Manter arte em vetor para arquivos PDF
                  </span>
                  <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold">
                    VETORIAL
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  Se você importar um arquivo PDF com elementos gráficos ou textos vetorizados (Illustrator, Corel, Figma, InDesign), a geometria e curvas serão incorporadas como <strong>vetores reais</strong> no PDF final, sem rasterização ou perda de qualidade mesmo com zoom máximo.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.preservePdfVectors ?? true}
                onChange={(e) => update({ preservePdfVectors: e.target.checked })}
                className="accent-amber-400 rounded w-4 h-4 mt-1 shrink-0"
              />
            </label>

            {/* Indicator of detected vector cards */}
            {cards.some((c) => c.isVector) && (
              <div className="flex items-center gap-2 pt-1.5 text-[11px] text-emerald-400 bg-emerald-950/20 border border-emerald-900/30 px-2.5 py-1.5 rounded-lg">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>
                  <strong>{cards.filter((c) => c.isVector).length}</strong> carta(s) com arte vetorial detectada(s) no projeto.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 7. Primary Action Buttons */}
      <div className="pt-4 border-t border-neutral-800 space-y-2.5">
        <div className="p-2.5 bg-neutral-950/70 rounded-xl border border-neutral-800 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="flex items-center gap-1.5 text-neutral-300 font-semibold">
              <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Estratégia do Recorte Inteligente:</span>
            </span>
            <select
              value={settings.autoCropStrategy || 'smart-card'}
              onChange={(e) => update({ autoCropStrategy: e.target.value as AutoCropStrategy })}
              className="bg-neutral-900 border border-neutral-700 rounded-md px-2 py-1 text-[11px] text-amber-300 focus:outline-none focus:border-amber-500"
            >
              <option value="smart-card" className="bg-neutral-900 text-white">
                Carta Completa (Manter Borda)
              </option>
              <option value="artwork-only" className="bg-neutral-900 text-white">
                Apenas Arte (Remover Borda Externa)
              </option>
              <option value="aspect-safe" className="bg-neutral-900 text-white">
                Proporção Segura ({settings.cardWidthMm}×{settings.cardHeightMm}mm)
              </option>
            </select>
          </div>
          <button
            type="button"
            onClick={onAutoCropAll}
            disabled={cardsCount === 0}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-800 hover:bg-neutral-750 text-neutral-200 hover:text-white font-medium text-xs sm:text-sm rounded-xl border border-neutral-700 transition-colors disabled:opacity-40 disabled:pointer-events-none"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>RECORTAR AUTOMATICAMENTE (TODAS)</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onMountSheets}
          disabled={cardsCount === 0}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-neutral-800 hover:bg-neutral-750 text-amber-300 font-semibold text-xs sm:text-sm rounded-xl border border-amber-500/30 transition-colors disabled:opacity-40 disabled:pointer-events-none shadow-sm"
        >
          <Sliders className="w-4 h-4" />
          <span>MONTAR FOLHAS (OTIMIZAR)</span>
        </button>

        <button
          type="button"
          onClick={onGeneratePdf}
          disabled={cardsCount === 0 || isGeneratingPdf}
          className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-sm rounded-xl shadow-lg hover:shadow-amber-500/20 transition-all disabled:opacity-40 disabled:pointer-events-none"
        >
          <Printer className="w-5 h-5" />
          <span>{isGeneratingPdf ? 'GERANDO PDF...' : 'GERAR PDF PARA IMPRESSÃO'}</span>
        </button>
      </div>
    </div>
  );
};
