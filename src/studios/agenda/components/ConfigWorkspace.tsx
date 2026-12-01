import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  FileText,
  ImagePlus,
  Layers,
  Loader2,
  Palette,
  Printer,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { getFinalDimensions, getSheetDimensions } from '../engine/agendaEngine';
import {
  AGENDA_COLOR_SWATCHES,
  AgendaConfig,
  AgendaModel,
  ImpositionMode,
  LineSpacingPreset,
  LineStyle,
  MONTHS_PT,
  NavSection,
  PaperFormatKey,
  SheetFormatKey,
  SheetLayout,
  SheetOrientation,
  SheetSide,
  STANDARD_SIZES,
  TEMPLATE_PRESETS,
} from '../engine/types';

interface ConfigWorkspaceProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  config: AgendaConfig;
  onUpdateConfig: (patch: Partial<AgendaConfig>) => void;
  onResetDefaults: () => void;
  onUploadWatermark: (file: File) => Promise<void>;
  onRemoveWatermark: () => void;
  pagesCount: number;
  sheetLayout: SheetLayout | null;
  sheetSides: SheetSide[];
  errorMessage: string | null;
  isGeneratingPdf: boolean;
  lastExportSummary: string | null;
  onExportPrintPdf: () => void;
  onExportIndividualPdf: () => void;
}

const SECTION_ORDER: NavSection[] = [
  'inicio',
  'criar',
  'modelos',
  'configuracoes',
  'personalizacao',
  'montagem',
  'exportar',
];

const MODEL_LABELS: Record<AgendaModel, string> = {
  daily: 'Diária',
  weekly: 'Semanal',
  monthly: 'Mensal',
  permanent: 'Permanente',
};

const IMPOSITION_LABELS: Record<ImpositionMode, string> = {
  simple: 'Sequencial (frente simples)',
  duplex: 'Frente e verso (corte ao meio / espiral)',
  booklet: 'Livreto dobrado (saddle-stitch)',
};

const inputCls =
  'w-full rounded-lg border border-slate-200 dark:border-slate-700/90 bg-white dark:bg-slate-900/90 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-violet-600 dark:focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-600/15 transition-colors';

const labelCls = 'block text-[13px] font-semibold text-slate-800 dark:text-slate-200 mb-1.5';

const hintCls = 'text-xs leading-relaxed text-slate-500 dark:text-slate-400 mt-1';

export const ConfigWorkspace: React.FC<ConfigWorkspaceProps> = ({
  activeSection,
  onSelectSection,
  config,
  onUpdateConfig,
  onResetDefaults,
  onUploadWatermark,
  onRemoveWatermark,
  pagesCount,
  sheetLayout,
  sheetSides,
  errorMessage,
  isGeneratingPdf,
  lastExportSummary,
  onExportPrintPdf,
  onExportIndividualPdf,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [finalW, finalH] = getFinalDimensions(config);
  const [sheetRawW, sheetRawH] = getSheetDimensions(config);
  const physicalSheets =
    sheetSides.length > 0
      ? config.imposition === 'simple'
        ? sheetSides.length
        : Math.ceil(sheetSides.length / 2)
      : 0;

  const currentStepIdx = SECTION_ORDER.indexOf(activeSection);
  const nextSection =
    currentStepIdx >= 0 && currentStepIdx < SECTION_ORDER.length - 1
      ? SECTION_ORDER[currentStepIdx + 1]
      : null;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    await onUploadWatermark(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFileChange(file);
    }
  };

  const renderToggleRow = (
    id: string,
    title: string,
    description: string,
    checked: boolean,
    onChange: (checked: boolean) => void
  ) => (
    <label
      htmlFor={id}
      className="flex items-start justify-between gap-4 py-3.5 cursor-pointer select-none border-b border-slate-100 dark:border-slate-800/80 last:border-b-0"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
          {title}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
          {description}
        </p>
      </div>
      <div className="relative inline-flex items-center shrink-0 mt-0.5">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <div className="h-6 w-11 rounded-full bg-slate-200 dark:bg-slate-700 peer-checked:bg-violet-700 dark:peer-checked:bg-violet-600 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-violet-600 peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-offset-[#0F172A]" />
        <div className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition-transform duration-150 peer-checked:translate-x-5" />
      </div>
    </label>
  );

  const renderSectionFooter = (nextLabel?: string) => (
    <div className="mt-8 pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
      <button
        type="button"
        onClick={onResetDefaults}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors whitespace-nowrap"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        <span>Restaurar padrão 2027</span>
      </button>

      {nextSection && (
        <button
          type="button"
          onClick={() => onSelectSection(nextSection)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
        >
          <span>{nextLabel ?? 'Próxima etapa'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );

  return (
    <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-7">
      <div className="mx-auto max-w-2xl">
        {/* Global validation alert if any */}
        {errorMessage && (
          <div
            role="alert"
            className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 dark:border-rose-900/70 bg-rose-50/80 dark:bg-rose-950/30 p-4 text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
            <div className="text-xs leading-relaxed">
              <strong className="block text-sm font-semibold mb-0.5">
                Verifique os parâmetros configurados
              </strong>
              {errorMessage}
            </div>
          </div>
        )}

        {/* ==================== 1. INÍCIO ==================== */}
        {activeSection === 'inicio' && (
          <div>
            <div className="mb-7">
              <p className="text-xs font-medium text-violet-700 dark:text-violet-400 mb-1.5">
                Estúdio de produção gráfica vetorial
              </p>
              <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-[#0F172A] dark:text-white [text-wrap:balance]">
                Pronto para diagramar e imprimir sua agenda {config.year}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Todas as medidas são calculadas em milímetros reais e exportadas em PDF vetorial
                puro, compatível com CorelDRAW e pronto para produção gráfica ou encadernação.
              </p>
            </div>

            {/* Live Project Summary Strip */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 mb-7">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Projeto ativo na área de prova
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {MODEL_LABELS[config.model]} {config.year} · {MONTHS_PT[config.startMonth]} a{' '}
                    {MONTHS_PT[config.endMonth]}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono">
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-sm border border-black/15"
                    style={{ backgroundColor: config.color }}
                    aria-hidden="true"
                  />
                  <span>{config.color.toUpperCase()}</span>
                </div>
              </div>

              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
                <div>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Formato final
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {config.size === 'custom' ? 'Custom' : config.size}
                  </dd>
                  <dd className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {finalW} × {finalH} mm
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Folha de impressão
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {config.sheet === 'single'
                      ? 'Individual'
                      : config.sheet === 'custom'
                        ? 'Custom'
                        : config.sheet}
                  </dd>
                  <dd className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {sheetLayout ? `${sheetLayout.W} × ${sheetLayout.H} mm` : `${sheetRawW} × ${sheetRawH} mm`}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Páginas do miolo
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {pagesCount} págs.
                  </dd>
                  <dd className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    {sheetLayout ? `${sheetLayout.n} por lado` : '–'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Encadernação
                  </dt>
                  <dd className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                    {config.binding} mm
                  </dd>
                  <dd className="text-[11px] text-slate-500 dark:text-slate-400">
                    Espelhada par/ímpar
                  </dd>
                </div>
              </dl>
            </div>

            {/* Workflow step cards */}
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Fluxo de criação por etapas
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-7">
              {[
                {
                  id: 'criar' as NavSection,
                  num: '01.',
                  title: 'Estrutura e datas',
                  desc: 'Ano, modelo diário/semanal/mensal/permanente, intervalo de meses e páginas extras.',
                  icon: Calendar,
                },
                {
                  id: 'configuracoes' as NavSection,
                  num: '02.',
                  title: 'Formatos e margens',
                  desc: 'A4, A5, A6, A3, SRA3 ou medidas personalizadas em mm, encadernação e rodapé.',
                  icon: SlidersHorizontal,
                },
                {
                  id: 'personalizacao' as NavSection,
                  num: '03.',
                  title: 'Cores, linhas e marca-d’água',
                  desc: 'Cor do miolo independente da interface, logotipo, opacidade e estilo das pautas.',
                  icon: Palette,
                },
                {
                  id: 'montagem' as NavSection,
                  num: '04.',
                  title: 'Montagem e imposição',
                  desc: 'Aproveitamento automático de folha, frente e verso, livreto dobrado e marcas de corte.',
                  icon: Layers,
                },
              ].map((step) => {
                const Icon = step.icon;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => onSelectSection(step.id)}
                    className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-violet-400 dark:hover:border-violet-500/70 p-4 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-xs font-semibold text-violet-700 dark:text-violet-400">
                        {step.num}
                      </span>
                      <Icon className="h-4 w-4 text-slate-400 group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors" />
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {step.title}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                      {step.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Direct CTA row */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onSelectSection('criar')}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-700 hover:bg-violet-800 dark:bg-violet-600 dark:hover:bg-violet-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors whitespace-nowrap"
              >
                <span>Personalizar agenda</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('modelos')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
              >
                <span>Explorar modelos prontos</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================== 2. CRIAR AGENDA ==================== */}
        {activeSection === 'criar' && (
          <div>
            <div className="mb-6">
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Criar agenda
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Defina o ano, o tipo de diagramação, o período de meses e as páginas complementares
                do miolo.
              </p>
            </div>

            <div className="space-y-6">
              {/* Modelo selector */}
              <div>
                <span className={labelCls}>Modelo de miolo</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { id: 'daily', title: 'Diária', sub: '1 dia por pág.' },
                      { id: 'weekly', title: 'Semanal', sub: 'Semana por pág.' },
                      { id: 'monthly', title: 'Mensal', sub: 'Grade do mês' },
                      { id: 'permanent', title: 'Permanente', sub: 'Sem data fixa' },
                    ] as Array<{ id: AgendaModel; title: string; sub: string }>
                  ).map((m) => {
                    const active = config.model === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onUpdateConfig({ model: m.id })}
                        className={`rounded-lg border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                          active
                            ? 'border-violet-600 bg-violet-50/70 dark:border-violet-500 dark:bg-violet-500/15'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className={`text-sm font-semibold ${
                            active
                              ? 'text-violet-900 dark:text-violet-200'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {m.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {m.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Year and Months */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="cfg-year" className={labelCls}>
                    Ano de referência
                  </label>
                  <input
                    id="cfg-year"
                    type="number"
                    min={1900}
                    max={2100}
                    value={config.year}
                    onChange={(e) => onUpdateConfig({ year: Number(e.target.value) })}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                  <p className={hintCls}>Calcula dias da semana e anos bissextos automaticamente.</p>
                </div>

                <div>
                  <label htmlFor="cfg-start-month" className={labelCls}>
                    Mês inicial
                  </label>
                  <select
                    id="cfg-start-month"
                    value={config.startMonth}
                    onChange={(e) => onUpdateConfig({ startMonth: Number(e.target.value) })}
                    className={inputCls}
                  >
                    {MONTHS_PT.map((month, idx) => (
                      <option key={month} value={idx}>
                        {month}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="cfg-end-month" className={labelCls}>
                    Mês final
                  </label>
                  <select
                    id="cfg-end-month"
                    value={config.endMonth}
                    onChange={(e) => onUpdateConfig({ endMonth: Number(e.target.value) })}
                    className={inputCls}
                  >
                    {MONTHS_PT.map((month, idx) => (
                      <option key={month} value={idx}>
                        {month}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick period shortcuts */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Período rápido:</span>
                {[
                  { label: 'Ano completo', s: 0, e: 11 },
                  { label: '1º Semestre', s: 0, e: 5 },
                  { label: '2º Semestre', s: 6, e: 11 },
                  { label: '1º Trimestre', s: 0, e: 2 },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => onUpdateConfig({ startMonth: q.s, endMonth: q.e })}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      config.startMonth === q.s && config.endMonth === q.e
                        ? 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>

              {/* Structural page toggles */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4">
                {config.model === 'daily' &&
                  renderToggleRow(
                    'toggle-weekend',
                    'Sábado e domingo juntos',
                    'Combina sábado e domingo do mesmo mês em uma única página dividida, reduzindo o volume final de folhas.',
                    config.weekendCombined,
                    (v) => onUpdateConfig({ weekendCombined: v })
                  )}

                {renderToggleRow(
                  'toggle-personal',
                  'Página de dados pessoais',
                  'Inclui ficha inicial com nome, telefone, e-mail, endereço e contato de emergência.',
                  config.includePersonalData,
                  (v) => onUpdateConfig({ includePersonalData: v })
                )}

                {renderToggleRow(
                  'toggle-goals',
                  'Página de metas',
                  'Insere uma página pautada dedicada para planejamento de objetivos e metas do ano.',
                  config.includeGoals,
                  (v) => onUpdateConfig({ includeGoals: v })
                )}

                {renderToggleRow(
                  'toggle-annual',
                  'Calendário anual completo',
                  'Adiciona uma página vetorial com todos os 12 meses do ano selecionado em visão compacta.',
                  config.includeAnnualCalendar,
                  (v) => onUpdateConfig({ includeAnnualCalendar: v })
                )}

                {config.model !== 'monthly' &&
                  renderToggleRow(
                    'toggle-monthly',
                    'Planejamento e calendário mensal',
                    'Adiciona abertura mensal com grade de 6 semanas e bloco de prioridades antes de cada mês.',
                    config.includeMonthlyPlan,
                    (v) => onUpdateConfig({ includeMonthlyPlan: v })
                  )}
              </div>
            </div>

            {renderSectionFooter('Explorar modelos')}
          </div>
        )}

        {/* ==================== 3. MODELOS ==================== */}
        {activeSection === 'modelos' && (
          <div>
            <div className="mb-6">
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Modelos prontos de produção
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Aplique configurações profissionais pré-calibradas para diferentes acabamentos e
                formatos de papel. Todos os campos continuam editáveis.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {TEMPLATE_PRESETS.map((preset) => {
                const isSelected =
                  config.model === preset.patch.model &&
                  config.size === preset.patch.size &&
                  config.sheet === preset.patch.sheet &&
                  config.imposition === preset.patch.imposition &&
                  (preset.patch.weekendCombined === undefined ||
                    config.weekendCombined === preset.patch.weekendCombined);

                return (
                  <div
                    key={preset.id}
                    className={`flex flex-col justify-between rounded-xl border p-5 transition-colors bg-white dark:bg-[#111827] ${
                      isSelected
                        ? 'border-violet-600 dark:border-violet-500'
                        : 'border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {preset.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {preset.subtitle}
                          </p>
                        </div>
                        {preset.patch.color && (
                          <span
                            className="h-4 w-4 rounded-sm shrink-0 border border-black/15 mt-0.5"
                            style={{ backgroundColor: preset.patch.color }}
                            title={`Cor sugerida: ${preset.patch.color}`}
                          />
                        )}
                      </div>

                      <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {preset.description}
                      </p>

                      <p className="mt-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {preset.specs}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => onUpdateConfig(preset.patch)}
                        className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-violet-50 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300'
                            : 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Modelo ativo</span>
                          </>
                        ) : (
                          <span>Aplicar modelo</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {renderSectionFooter('Ajustar formatos e margens')}
          </div>
        )}

        {/* ==================== 4. CONFIGURAÇÕES ==================== */}
        {activeSection === 'configuracoes' && (
          <div>
            <div className="mb-6">
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Configurações físicas e margens
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Defina as medidas reais da agenda final em milímetros, margem de encadernação e
                informações de rodapé.
              </p>
            </div>

            <div className="space-y-6">
              {/* Final format selector */}
              <div>
                <span className={labelCls}>Formato final da agenda</span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {(
                    ['A5', 'A6', 'A4', 'A3', 'SRA3', 'custom'] as PaperFormatKey[]
                  ).map((fmt) => {
                    const active = config.size === fmt;
                    const dims = fmt === 'custom' ? null : STANDARD_SIZES[fmt];
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => onUpdateConfig({ size: fmt })}
                        className={`rounded-lg border px-2.5 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                          active
                            ? 'border-violet-600 bg-violet-50/70 dark:border-violet-500 dark:bg-violet-500/15'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className={`text-xs font-bold ${
                            active
                              ? 'text-violet-900 dark:text-violet-200'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {fmt === 'custom' ? 'Custom' : fmt}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                          {dims ? `${dims[0]}×${dims[1]}` : 'mm'}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className={hintCls}>
                  Dimensão final selecionada:{' '}
                  <strong className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {finalW} × {finalH} mm
                  </strong>
                  .
                </p>
              </div>

              {/* Custom dimensions inputs */}
              {config.size === 'custom' && (
                <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
                  <div>
                    <label htmlFor="cfg-custom-w" className={labelCls}>
                      Largura final (mm)
                    </label>
                    <input
                      id="cfg-custom-w"
                      type="number"
                      min={60}
                      max={500}
                      step={1}
                      value={config.customWidthMm}
                      onChange={(e) =>
                        onUpdateConfig({ customWidthMm: Number(e.target.value) })
                      }
                      className={`${inputCls} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-custom-h" className={labelCls}>
                      Altura final (mm)
                    </label>
                    <input
                      id="cfg-custom-h"
                      type="number"
                      min={80}
                      max={700}
                      step={1}
                      value={config.customHeightMm}
                      onChange={(e) =>
                        onUpdateConfig({ customHeightMm: Number(e.target.value) })
                      }
                      className={`${inputCls} font-mono tabular-nums`}
                    />
                  </div>
                </div>
              )}

              {/* Binding margin */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <label htmlFor="cfg-binding-range" className="text-sm font-semibold text-slate-900 dark:text-white">
                    Margem interna para encadernação
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="cfg-binding-num"
                      type="number"
                      min={8}
                      max={30}
                      value={config.binding}
                      onChange={(e) => onUpdateConfig({ binding: Number(e.target.value) })}
                      className="w-16 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-right font-mono text-sm tabular-nums text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
                    />
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">mm</span>
                  </div>
                </div>
                <input
                  id="cfg-binding-range"
                  type="range"
                  min={8}
                  max={30}
                  step={1}
                  value={Math.max(8, Math.min(30, config.binding || 15))}
                  onChange={(e) => onUpdateConfig({ binding: Number(e.target.value) })}
                  className="stalo-slider w-full"
                />
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Aplicada automaticamente no lado esquerdo das páginas ímpares e no lado direito
                  das páginas pares (espelhamento para furação wire-o, espiral ou lombada). Margem
                  externa fixa em 8 mm.
                </p>
              </div>

              {/* Footer customization */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-4">
                <div>
                  <label htmlFor="cfg-footer" className={labelCls}>
                    Texto do rodapé
                  </label>
                  <input
                    id="cfg-footer"
                    type="text"
                    maxLength={70}
                    value={config.footer}
                    onChange={(e) => onUpdateConfig({ footer: e.target.value })}
                    placeholder="Opcional: deixe em branco ou informe um rodapé"
                    className={inputCls}
                  />
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Impresso discretamente no canto inferior interno de todas as páginas.</span>
                    <span className="font-mono tabular-nums">{config.footer.length}/70</span>
                  </div>
                </div>

                {renderToggleRow(
                  'toggle-page-numbers',
                  'Exibir numeração de páginas',
                  'Adiciona o número sequencial de cada página no canto inferior externo do rodapé.',
                  config.showPageNumbers,
                  (v) => onUpdateConfig({ showPageNumbers: v })
                )}
              </div>
            </div>

            {renderSectionFooter('Personalizar visual da agenda')}
          </div>
        )}

        {/* ==================== 5. PERSONALIZAÇÃO ==================== */}
        {activeSection === 'personalizacao' && (
          <div>
            <div className="mb-6">
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Personalização visual do miolo
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Customize a cor principal da agenda, marca-d’água com imagem ou texto e estilo das
                pautas sem alterar as cores da interface do software.
              </p>
            </div>

            <div className="space-y-6">
              {/* Agenda accent color */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                      Cor principal da agenda
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Aplicada em títulos, datas, cabeçalhos e tonalidade suave das linhas.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Selecionar cor principal da agenda"
                      value={config.color}
                      onChange={(e) => onUpdateConfig({ color: e.target.value.toUpperCase() })}
                      className="h-9 w-11 cursor-pointer rounded-md border border-slate-200 dark:border-slate-700 bg-transparent p-0.5"
                    />
                    <input
                      type="text"
                      aria-label="Código hexadecimal da cor da agenda"
                      value={config.color.toUpperCase()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (/^#[0-9a-fA-F]{0,6}$/.test(val)) {
                          onUpdateConfig({ color: val });
                        }
                      }}
                      className="w-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 font-mono text-xs uppercase text-slate-900 dark:text-white focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {AGENDA_COLOR_SWATCHES.map((swatch) => {
                    const active = config.color.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={`${swatch.name} (${swatch.hex})`}
                        onClick={() => onUpdateConfig({ color: swatch.hex })}
                        className={`group relative flex h-9 items-center justify-center rounded-lg border transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                          active
                            ? 'ring-2 ring-violet-600 ring-offset-2 dark:ring-offset-[#111827] border-transparent'
                            : 'border-black/15'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      >
                        {active && <Check className="h-4 w-4 text-white drop-shadow-xs" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Watermark image & opacity */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Marca-d’água e logomarca
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Importe a logomarca do cliente ou utilize marca-d’água tipográfica centralizada.
                  </p>
                </div>

                {/* Dropzone or loaded preview */}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                  className="hidden"
                />

                {config.image ? (
                  <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 p-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={config.image.previewUrl}
                        alt="Prévia da marca-d’água importada"
                        className="h-12 w-12 rounded-md border border-slate-200 dark:border-slate-700 bg-white object-contain p-1 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {config.image.name}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {config.image.w} × {config.image.h} px · Incorporada no PDF
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        Trocar
                      </button>
                      <button
                        type="button"
                        onClick={onRemoveWatermark}
                        aria-label="Remover imagem da marca-d’água"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingFile(true);
                    }}
                    onDragLeave={() => setIsDraggingFile(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-4 py-6 text-center cursor-pointer transition-colors ${
                      isDraggingFile
                        ? 'border-violet-600 bg-violet-50/70 dark:bg-violet-500/10'
                        : 'border-slate-200 dark:border-slate-700 hover:border-violet-400 dark:hover:border-violet-500 bg-slate-50/50 dark:bg-slate-900/40'
                    }`}
                  >
                    <ImagePlus className="h-6 w-6 text-violet-600 dark:text-violet-400 mb-2" />
                    <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Clique para importar logomarca ou arraste aqui
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      PNG, JPG ou WebP · Processamento 100% local com qualidade preservada
                    </p>
                  </div>
                )}

                {/* Fallback text watermark when no image uploaded */}
                {!config.image && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label htmlFor="cfg-wm-text" className={labelCls}>
                        Texto da marca-d’água (quando sem imagem)
                      </label>
                      <input
                        id="cfg-wm-text"
                        type="text"
                        maxLength={24}
                        value={config.watermarkText}
                        onChange={(e) => onUpdateConfig({ watermarkText: e.target.value })}
                        placeholder="Ex.: STALO ou iniciais"
                        disabled={!config.showWatermarkText}
                        className={`${inputCls} disabled:opacity-50`}
                      />
                    </div>
                    <div className="flex items-end pb-1">
                      <label className="inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={config.showWatermarkText}
                          onChange={(e) =>
                            onUpdateConfig({ showWatermarkText: e.target.checked })
                          }
                          className="h-4 w-4 rounded border-slate-300 accent-violet-700"
                        />
                        <span>Exibir marca-d’água de texto no fundo</span>
                      </label>
                    </div>
                  </div>
                )}

                {/* Opacity slider */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <label
                      htmlFor="cfg-opacity"
                      className="text-[13px] font-semibold text-slate-800 dark:text-slate-200"
                    >
                      Opacidade da marca-d’água
                    </label>
                    <span className="font-mono text-xs font-semibold tabular-nums text-violet-700 dark:text-violet-400">
                      {config.opacity}%
                    </span>
                  </div>
                  <input
                    id="cfg-opacity"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={config.opacity}
                    onChange={(e) => onUpdateConfig({ opacity: Number(e.target.value) })}
                    className="stalo-slider w-full"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
                    <span>0% (oculta)</span>
                    <span>20% (recomendado)</span>
                    <span>100%</span>
                  </div>
                </div>
              </div>

              {/* Lines customization */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 space-y-4">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Personalização das linhas e pautas
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Todas as linhas são desenhadas em curvas vetoriais reais no PDF.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="cfg-line-style" className={labelCls}>
                      Estilo da linha
                    </label>
                    <select
                      id="cfg-line-style"
                      value={config.lineStyle}
                      onChange={(e) =>
                        onUpdateConfig({ lineStyle: e.target.value as LineStyle })
                      }
                      className={inputCls}
                    >
                      <option value="solid">Contínua (padrão)</option>
                      <option value="dashed">Tracejada</option>
                      <option value="dotted">Pontilhada</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cfg-line-spacing" className={labelCls}>
                      Espaçamento
                    </label>
                    <select
                      id="cfg-line-spacing"
                      value={config.lineSpacing}
                      onChange={(e) =>
                        onUpdateConfig({
                          lineSpacing: e.target.value as LineSpacingPreset,
                        })
                      }
                      className={inputCls}
                    >
                      <option value="auto">Automático (7,3 / 6,2 mm)</option>
                      <option value="compact">Compacto (mais linhas)</option>
                      <option value="regular">Padrão (7,3 mm)</option>
                      <option value="wide">Amplo (escrita maior)</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cfg-line-thickness" className={labelCls}>
                      Espessura vetorial
                    </label>
                    <select
                      id="cfg-line-thickness"
                      value={String(config.lineThickness)}
                      onChange={(e) =>
                        onUpdateConfig({ lineThickness: Number(e.target.value) })
                      }
                      className={inputCls}
                    >
                      <option value="0.12">Extrafina (0,12 mm)</option>
                      <option value="0.18">Padrão gráfica (0,18 mm)</option>
                      <option value="0.28">Destacada (0,28 mm)</option>
                    </select>
                  </div>
                </div>

                {config.model === 'daily' &&
                  renderToggleRow(
                    'toggle-time-slots',
                    'Exibir marcação de horários (07:00 às 20:00)',
                    'Mostra a régua horária no início de cada pauta nas páginas de dias úteis.',
                    config.showTimeSlots,
                    (v) => onUpdateConfig({ showTimeSlots: v })
                  )}
              </div>
            </div>

            {renderSectionFooter('Configurar montagem de impressão')}
          </div>
        )}

        {/* ==================== 6. MONTAGEM DE IMPRESSÃO ==================== */}
        {activeSection === 'montagem' && (
          <div>
            <div className="mb-6">
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Montagem de impressão e imposição
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Configure a folha da impressora ou gráfica, aproveitamento automático por lado,
                espelhamento frente e verso e marcas de corte.
              </p>
            </div>

            <div className="space-y-6">
              {/* Sheet format */}
              <div>
                <span className={labelCls}>Folha de impressão</span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'A4', title: 'A4', dims: '210 × 297 mm' },
                      { id: 'A3', title: 'A3', dims: '297 × 420 mm' },
                      { id: 'SRA3', title: 'SRA3', dims: '320 × 450 mm' },
                      { id: 'A5', title: 'A5', dims: '148 × 210 mm' },
                      { id: 'A6', title: 'A6', dims: '105 × 148 mm' },
                      { id: 'single', title: 'Individual', dims: 'Tamanho final' },
                      { id: 'custom', title: 'Personalizada', dims: 'Medidas em mm' },
                    ] as Array<{ id: SheetFormatKey; title: string; dims: string }>
                  ).map((sh) => {
                    const active = config.sheet === sh.id;
                    return (
                      <button
                        key={sh.id}
                        type="button"
                        onClick={() => onUpdateConfig({ sheet: sh.id })}
                        className={`rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                          active
                            ? 'border-violet-600 bg-violet-50/70 dark:border-violet-500 dark:bg-violet-500/15'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className={`text-xs font-bold ${
                            active
                              ? 'text-violet-900 dark:text-violet-200'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {sh.title}
                        </div>
                        <div className="mt-0.5 font-mono text-[10.5px] tabular-nums text-slate-500 dark:text-slate-400">
                          {sh.dims}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duplicate artwork on sheet (step-and-repeat: 2x on A4, 4x on A3/SRA3, etc.) */}
              {config.sheet !== 'single' && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4">
                  {renderToggleRow(
                    'toggle-duplicate-sheet',
                    'Duplicar arte na folha (cópias idênticas)',
                    sheetLayout && sheetLayout.n > 1
                      ? `Repete a mesma página ${sheetLayout.n}× por lado na folha ${config.sheet === 'custom' ? 'personalizada' : config.sheet} — produz ${sheetLayout.n} agendas iguais por tiragem (ex.: A4 = 2×, A3/SRA3 = 4× para A5).`
                      : 'Quando a folha comportar 2 ou mais páginas por lado (ex.: A4 = 2×, A3 = 4× para A5), repete a mesma arte em todos os espaços da folha.',
                    config.duplicateOnSheet,
                    (v) => onUpdateConfig({ duplicateOnSheet: v })
                  )}
                </div>
              )}

              {/* Custom sheet size */}
              {config.sheet === 'custom' && (
                <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4">
                  <div>
                    <label htmlFor="cfg-sheet-w" className={labelCls}>
                      Largura da folha (mm)
                    </label>
                    <input
                      id="cfg-sheet-w"
                      type="number"
                      min={60}
                      max={1000}
                      value={config.customSheetWidthMm}
                      onChange={(e) =>
                        onUpdateConfig({ customSheetWidthMm: Number(e.target.value) })
                      }
                      className={`${inputCls} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-sheet-h" className={labelCls}>
                      Altura da folha (mm)
                    </label>
                    <input
                      id="cfg-sheet-h"
                      type="number"
                      min={80}
                      max={1400}
                      value={config.customSheetHeightMm}
                      onChange={(e) =>
                        onUpdateConfig({ customSheetHeightMm: Number(e.target.value) })
                      }
                      className={`${inputCls} font-mono tabular-nums`}
                    />
                  </div>
                </div>
              )}

              {/* Sheet orientation */}
              {config.sheet !== 'single' && (
                <div>
                  <span className={labelCls}>Orientação da folha</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'auto', label: 'Automática (melhor aproveitamento)' },
                        { id: 'landscape', label: 'Horizontal (paisagem)' },
                        { id: 'portrait', label: 'Vertical (retrato)' },
                      ] as Array<{ id: SheetOrientation; label: string }>
                    ).map((ori) => {
                      const active = config.sheetOrientation === ori.id;
                      return (
                        <button
                          key={ori.id}
                          type="button"
                          onClick={() => onUpdateConfig({ sheetOrientation: ori.id })}
                          className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            active
                              ? 'border-violet-600 bg-violet-50/70 text-violet-900 dark:border-violet-500 dark:bg-violet-500/15 dark:text-violet-200 font-semibold'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          {ori.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Imposition mode */}
              <div>
                <span className={labelCls}>Modo de montagem (imposição)</span>
                <div className="space-y-2.5">
                  {(
                    [
                      {
                        id: 'simple' as ImpositionMode,
                        title: 'Sequencial (frente simples)',
                        desc: 'Posiciona páginas consecutivas lado a lado sem espelhamento de verso. Ideal para impressão só frente ou conferência linear.',
                        icon: Copy,
                      },
                      {
                        id: 'duplex' as ImpositionMode,
                        title: 'Frente e verso — Corte ao meio (espiral / wire-o)',
                        desc: 'Agrupa pares frente/verso consecutivos e espelha a posição horizontal no verso (virar na borda curta) para cortar ao meio em guilhotina e encadernar.',
                        icon: Scissors,
                      },
                      {
                        id: 'booklet' as ImpositionMode,
                        title: 'Livreto dobrado (saddle-stitch)',
                        desc: 'Intercala última e primeira página na frente e segunda com penúltima no verso (múltiplo de 4 páginas), pronto para dobrar ao meio e grampear ou costurar.',
                        icon: BookOpen,
                      },
                    ]
                  ).map((mode) => {
                    const Icon = mode.icon;
                    const active = config.imposition === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onUpdateConfig({ imposition: mode.id })}
                        className={`flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 ${
                          active
                            ? 'border-violet-600 bg-violet-50/60 dark:border-violet-500 dark:bg-violet-500/15'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            active
                              ? 'bg-violet-700 text-white dark:bg-violet-600'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            {mode.title}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {mode.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Crop marks & Utilization readout */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] px-4">
                {renderToggleRow(
                  'toggle-crop-marks',
                  'Marcas de corte (quando houver espaço na folha)',
                  'Desenha traços vetoriais de registro nas bordas externas sempre que a folha tiver ao menos 2 mm de sobra livre.',
                  config.cropMarks,
                  (v) => onUpdateConfig({ cropMarks: v })
                )}
              </div>

              {sheetLayout && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
                    Cálculo de aproveitamento da folha
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    <span>
                      Grade: {sheetLayout.nx} col. × {sheetLayout.ny} lin. ({sheetLayout.n} pág./lado)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Sobra lateral: {sheetLayout.x.toFixed(1)} mm
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Sobra vertical: {sheetLayout.y.toFixed(1)} mm
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Aproveitamento:{' '}
                      {(
                        ((sheetLayout.n * sheetLayout.w * sheetLayout.h) /
                          (sheetLayout.W * sheetLayout.H)) *
                        100
                      ).toFixed(1)}
                      %
                    </span>
                  </div>
                </div>
              )}
            </div>

            {renderSectionFooter('Revisar e exportar PDF')}
          </div>
        )}

        {/* ==================== 7. EXPORTAR PDF ==================== */}
        {activeSection === 'exportar' && (
          <div>
            <div className="mb-6">
              <h1 className="text-xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Exportar PDF vetorial
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Confira os parâmetros técnicos da produção gráfica e gere o arquivo PDF real em
                milímetros exatos, 100% offline e compatível com CorelDRAW.
              </p>
            </div>

            {/* Technical spec summary table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden mb-6">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ficha técnica da exportação
                </h2>
              </div>
              <dl className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                {[
                  [
                    'Modelo e período',
                    `${MODEL_LABELS[config.model]} ${config.year} · ${MONTHS_PT[config.startMonth]} a ${MONTHS_PT[config.endMonth]}`,
                  ],
                  [
                    'Formato final do miolo',
                    `${config.size === 'custom' ? 'Personalizado' : config.size} (${finalW} × ${finalH} mm)`,
                  ],
                  [
                    'Folha de impressão',
                    sheetLayout
                      ? `${config.sheet === 'single' ? 'Individual' : config.sheet === 'custom' ? 'Personalizada' : config.sheet} (${sheetLayout.W} × ${sheetLayout.H} mm · ${sheetLayout.n} pág./lado)`
                      : 'Indisponível',
                  ],
                  [
                    'Modo de montagem',
                    `${IMPOSITION_LABELS[config.imposition]}${
                      config.duplicateOnSheet && sheetLayout && sheetLayout.n > 1
                        ? ` · Arte duplicada (${sheetLayout.n}× iguais)`
                        : ''
                    }`,
                  ],
                  [
                    'Volume estimado',
                    `${pagesCount} páginas de miolo · ${sheetSides.length} lados no PDF · ${physicalSheets} folhas físicas`,
                  ],
                  [
                    'Margem de encadernação',
                    `${config.binding} mm interna (alternância automática par/ímpar) · 8 mm externa`,
                  ],
                  [
                    'Padrão do arquivo',
                    'PDF 1.4 vetorial nativo · Fontes Type1 WinAnsi · Escala 1:1 (CorelDRAW)',
                  ],
                ].map(([term, value]) => (
                  <div
                    key={term}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 px-4 py-2.5"
                  >
                    <dt className="text-slate-500 dark:text-slate-400">{term}</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100 sm:text-right font-mono tabular-nums text-[12px]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Primary export actions */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 space-y-3 mb-6">
              <button
                type="button"
                onClick={onExportPrintPdf}
                disabled={isGeneratingPdf || Boolean(errorMessage)}
                className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-violet-700 hover:bg-violet-800 active:bg-violet-900 dark:bg-violet-600 dark:hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#111827]"
              >
                {isGeneratingPdf ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>Processando páginas vetoriais...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="h-4 w-4 shrink-0" />
                    <span>Gerar PDF para impressão</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onExportIndividualPdf}
                disabled={isGeneratingPdf || Boolean(errorMessage)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap"
              >
                <FileText className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Gerar PDF individual ({finalW} × {finalH} mm)</span>
              </button>

              {lastExportSummary && (
                <div
                  role="status"
                  className="flex items-center gap-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/80 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{lastExportSummary}</span>
                </div>
              )}
            </div>

            {/* Print shop instructions */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <Printer className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                <span>Recomendações para impressão gráfica e CorelDRAW</span>
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 list-disc pl-4">
                <li>
                  Imprima sempre em <strong>Tamanho real (100%)</strong>, desativando a opção
                  “Ajustar à página” para preservar a dimensão física em milímetros.
                </li>
                <li>
                  No modo frente e verso, configure a impressora para{' '}
                  <strong>Virar na borda curta</strong> e realize uma prova de 2 folhas antes da
                  tiragem completa.
                </li>
                <li>
                  Para abrir no CorelDRAW, importe como <strong>Texto</strong> ou{' '}
                  <strong>Curvas</strong> — todas as linhas, caixas e datas permanecem vetoriais.
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={onResetDefaults}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restaurar padrão 2027</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectSection('personalizacao')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-violet-700 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-300 transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Voltar para personalização</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
