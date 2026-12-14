import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  FileOutput,
  Grid,
  History,
  Layers,
  Star,
} from 'lucide-react';
import {
  HUB_CATEGORIES,
  HUB_TOOLS,
  getCategoryMeta,
  getToolById,
  resolveEffectiveAvailability,
} from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubIcon } from './HubIcon';
import { SideStudioIllustration, WelcomeStudioIllustration } from './HubIllustrations';
import { ChristmasBanner } from '../christmas/ChristmasBanner';
import { ChristmasCountdown } from '../christmas/ChristmasCountdown';


type RightPanelTab = 'recentes' | 'favoritos' | 'saidas';

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Agora';
  if (mins < 60) return `Há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Há ${hours} h`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function formatBytesShort(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const CATEGORY_COLORS: Record<string, { hex: string; softBg: string; darkBg: string }> = {
  estudios: {
    hex: '#9270E8',
    softBg: 'bg-[#EDE3FF] text-[#6532C9]',
    darkBg: 'dark:bg-[#9270E8]/24 dark:text-[#DDD6FE]',
  },
  pdf_documentos: {
    hex: '#9270E8',
    softBg: 'bg-[#EAE1FF] text-[#6F49D8]',
    darkBg: 'dark:bg-[#9270E8]/20 dark:text-[#C4B5FD]',
  },
  grafica_impressao: {
    hex: '#57B8DC',
    softBg: 'bg-[#DDF2FA] text-[#14658A]',
    darkBg: 'dark:bg-[#8DD4EB]/18 dark:text-[#8DD4EB]',
  },
  imagens_design: {
    hex: '#A78BFA',
    softBg: 'bg-[#F0E9FF] text-[#7A54E3]',
    darkBg: 'dark:bg-[#A78BFA]/20 dark:text-[#DDD6FE]',
  },
  arquivos: {
    hex: '#3898C4',
    softBg: 'bg-[#E2F5FC] text-[#165C7D]',
    darkBg: 'dark:bg-[#8DD4EB]/16 dark:text-[#BDE8F5]',
  },
  utilitarios: {
    hex: '#6366F1',
    softBg: 'bg-[#E6ECFF] text-[#3F48BA]',
    darkBg: 'dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]',
  },
  analise_producao: {
    hex: '#7C3AED',
    softBg: 'bg-[#EDE3FF] text-[#6532C9]',
    darkBg: 'dark:bg-[#9270E8]/22 dark:text-[#EAE1FF]',
  },
};

export const HubHome: React.FC = () => {
  const {
    favorites,
    history,
    totalFilesProcessed,
    sessionArtifacts,
    aiApiReady,
    navigateSection,
    openTool,
  } = useHub();

  const [rightTab, setRightTab] = useState<RightPanelTab>('recentes');

  // Real local statistics
  const uniqueToolsUsed = useMemo(() => {
    const ids = new Set(history.map((h) => h.toolId));
    return ids.size;
  }, [history]);

  const availableTools = useMemo(
    () =>
      HUB_TOOLS.filter(
        (t) => resolveEffectiveAvailability(t, aiApiReady) === 'disponivel'
      ),
    [aiApiReady]
  );

  const totalAvailable = availableTools.length;
  const offlineReadyCount = useMemo(
    () => availableTools.filter((t) => t.offlineCapable).length,
    [availableTools]
  );
  const offlinePct =
    totalAvailable > 0 ? Math.round((offlineReadyCount / totalAvailable) * 100) : 0;

  const usagePct =
    totalAvailable > 0 ? Math.min(100, Math.round((uniqueToolsUsed / totalAvailable) * 100)) : 0;

  // Quick access tools: sorted by real usage count when available, else popular available tools
  const quickAccessTools = useMemo(() => {
    const usageCount = new Map<string, number>();
    history.forEach((entry) => {
      usageCount.set(entry.toolId, (usageCount.get(entry.toolId) || 0) + 1);
    });

    return [...availableTools]
      .sort((a, b) => {
        const ua = usageCount.get(a.id) || 0;
        const ub = usageCount.get(b.id) || 0;
        if (ub !== ua) return ub - ua;
        return Number(Boolean(b.popular)) - Number(Boolean(a.popular));
      })
      .slice(0, 4);
  }, [availableTools, history]);

  // Real category breakdown for the center spline/bar visualizations
  const categoryStats = useMemo(() => {
    const usageByCat = new Map<string, number>();
    history.forEach((entry) => {
      usageByCat.set(entry.category, (usageByCat.get(entry.category) || 0) + 1);
    });

    return HUB_CATEGORIES.map((cat) => {
      const total = HUB_TOOLS.filter((t) => t.category === cat.id).length;
      const ready = availableTools.filter((t) => t.category === cat.id).length;
      const used = usageByCat.get(cat.id) || 0;
      return {
        ...cat,
        total,
        ready,
        used,
        color: CATEGORY_COLORS[cat.id]?.hex || '#9270E8',
      };
    });
  }, [availableTools, history]);

  const maxCatTools = useMemo(
    () => Math.max(1, ...categoryStats.map((c) => c.total)),
    [categoryStats]
  );

  // Build smooth SVG wave points matching real catalog distribution across the 6 modules
  const waveChart = useMemo(() => {
    const width = 440;
    const height = 148;
    const padX = 24;
    const padY = 18;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const pts = categoryStats.map((c, idx) => {
      const x = padX + (idx / Math.max(1, categoryStats.length - 1)) * usableW;
      const ratio = c.total / maxCatTools;
      const y = height - padY - ratio * usableH;
      return { x, y, cat: c };
    });

    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx1 = p0.x + (p1.x - p0.x) * 0.45;
      const cx2 = p0.x + (p1.x - p0.x) * 0.55;
      d += ` C ${cx1.toFixed(1)} ${p0.y.toFixed(1)}, ${cx2.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
    }

    const areaD = `${d} L ${pts[pts.length - 1].x.toFixed(1)} ${height} L ${pts[0].x.toFixed(1)} ${height} Z`;
    return { pts, d, areaD, width, height };
  }, [categoryStats, maxCatTools]);

  // Recent unique tools
  const recentTools = useMemo(() => {
    const seen = new Set<string>();
    const items: { toolId: string; timestamp: string; filesCount: number }[] = [];
    for (const entry of history) {
      if (!seen.has(entry.toolId)) {
        seen.add(entry.toolId);
        items.push({
          toolId: entry.toolId,
          timestamp: entry.timestamp,
          filesCount: entry.filesCount,
        });
      }
      if (items.length >= 3) break;
    }
    return items
      .map((item) => ({ ...item, tool: getToolById(item.toolId) }))
      .filter((item) => Boolean(item.tool));
  }, [history]);

  // Starter flagship suggestions when history is empty
  const starterTools = useMemo(
    () =>
      ['pdf_juntar', 'grafica_livreto', 'grafica_nup']
        .map((id) => getToolById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    []
  );

  // Favorite tools for right panel
  const favoriteTools = useMemo(() => {
    return favorites
      .map((id) => getToolById(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .slice(0, 3);
  }, [favorites]);

  const donutRadius = 31;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutOffset = donutCirc - (Math.max(uniqueToolsUsed > 0 ? 8 : 0, usagePct) / 100) * donutCirc;

  return (
    <div className="flex flex-col xl:flex-row gap-6 items-stretch">
      {/* MAIN CENTER WORKSPACE */}
      <div className="flex-1 min-w-0 space-y-5">
        <ChristmasBanner />
        <ChristmasCountdown />

        {/* 1. Welcome Hero Banner Card */}
        <section className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow px-5 py-5 sm:px-7 sm:py-6 relative overflow-hidden">

          {/* Decorative Right Curved Arc mirroring reference */}
          <svg
            viewBox="0 0 180 180"
            className="pointer-events-none hidden sm:block absolute -right-8 -top-6 w-36 h-36 lg:w-44 lg:h-44 opacity-90"
            aria-hidden="true"
          >
            <path
              d="M145 148A62 62 0 1 1 145 32"
              fill="none"
              stroke="#DDF2FA"
              className="dark:stroke-[#233963]"
              strokeWidth="26"
              strokeLinecap="round"
            />
            <path
              d="M142 36A62 62 0 0 0 68 78"
              fill="none"
              stroke="#9270E8"
              strokeWidth="22"
              strokeLinecap="round"
              opacity="0.92"
            />
          </svg>

          <div className="relative flex flex-col md:flex-row items-center gap-5 lg:gap-7">
            <div className="w-52 sm:w-60 shrink-0">
              <WelcomeStudioIllustration className="w-full h-auto" />
            </div>

            <div className="flex-1 min-w-0 space-y-2.5 text-center md:text-left pr-0 sm:pr-12">
              <p className="text-xs font-bold tracking-wide text-[#9270E8] dark:text-[#A78BFA]">
                STALO HUB · Comunicação Visual & Pré-Impressão
              </p>
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#10203A] dark:text-white text-balance leading-tight">
                O que vamos produzir hoje?
              </h1>
              <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] leading-relaxed max-w-xl">
                Plataforma completa com processamento rápido no navegador para PDFs, fechamento gráfico, tratamento de imagens, arquivos ZIP e utilitários técnicos.
              </p>

              <div className="pt-1.5 flex flex-wrap items-center justify-center md:justify-start gap-2.5">
                <button
                  type="button"
                  onClick={() => navigateSection('todas_ferramentas')}
                  className="px-4 py-2.5 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-[0_10px_22px_-10px_rgba(146,112,232,0.85)] whitespace-nowrap shrink-0"
                >
                  <Grid className="w-4 h-4" />
                  <span>Todas as ferramentas ({HUB_TOOLS.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateSection('grafica_impressao')}
                  className="px-4 py-2.5 rounded-xl bg-[#EEF8FC] dark:bg-[#22355B] hover:bg-[#DDF2FA] dark:hover:bg-[#2B4372] text-[#172554] dark:text-[#DDF2FA] text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Gráfica e impressão</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#9270E8] dark:text-[#A78BFA]" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Asymmetric Bento Row (Real Catalog Wave + 2 Mini Metrics + Donut Summary) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Wide Card: Distribuição do Catálogo (Spline Curve + Clickable Legend) */}
          <div className="lg:col-span-7 rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-5 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#10203A] dark:text-white tracking-tight">
                  Módulos do Estúdio
                </h2>
                <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5 tabular-nums">
                  {totalAvailable} ferramentas operacionais · 6 áreas
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3.5 gap-y-1.5 text-[11px]">
                {categoryStats.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigateSection(cat.id)}
                    className="inline-flex items-center gap-1.5 text-left text-[#465A75] dark:text-[#CBE3F7] hover:text-[#9270E8] dark:hover:text-white transition-colors cursor-pointer truncate"
                    title={`${cat.title}: ${cat.total} ferramentas`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate font-medium">{cat.shortTitle}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="relative pt-1">
              <svg
                viewBox={`0 0 ${waveChart.width} ${waveChart.height}`}
                className="w-full h-36 overflow-visible"
                role="img"
                aria-label="Distribuição real de ferramentas por categoria no STALO HUB"
              >
                <defs>
                  <linearGradient id="staloWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#9270E8" />
                    <stop offset="35%" stopColor="#57B8DC" />
                    <stop offset="68%" stopColor="#A78BFA" />
                    <stop offset="100%" stopColor="#8DD4EB" />
                  </linearGradient>
                  <linearGradient id="staloWaveFill" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#9270E8" stopOpacity="0.16" />
                    <stop offset="60%" stopColor="#8DD4EB" stopOpacity="0.10" />
                    <stop offset="100%" stopColor="#8DD4EB" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal subtle guide lines */}
                {[0.25, 0.55, 0.85].map((r, i) => (
                  <line
                    key={i}
                    x1="12"
                    x2={waveChart.width - 12}
                    y1={waveChart.height * r}
                    y2={waveChart.height * r}
                    stroke="currentColor"
                    className="text-[#E6F2F8] dark:text-[#24395E]"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                ))}

                <path d={waveChart.areaD} fill="url(#staloWaveFill)" />
                <path
                  d={waveChart.d}
                  fill="none"
                  stroke="url(#staloWaveStroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {waveChart.pts.map(({ x, y, cat }) => (
                  <g
                    key={cat.id}
                    className="cursor-pointer group"
                    onClick={() => navigateSection(cat.id)}
                  >
                    <circle
                      cx={x}
                      cy={y}
                      r="5.5"
                      fill="#FFFFFF"
                      className="dark:fill-[#192948]"
                      stroke={cat.color}
                      strokeWidth="3"
                    />
                    <text
                      x={x}
                      y={y - 11}
                      textAnchor="middle"
                      className="fill-[#10203A] dark:fill-[#F4F8FC] text-[10px] font-bold font-mono tabular-nums"
                    >
                      {cat.total}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Right Nested Bento Cluster */}
          <div className="lg:col-span-5 flex flex-col gap-4 justify-between">
            {/* Top Pair of Compact Metric Cards */}
            <div className="grid grid-cols-2 gap-4">
              {/* Mini Card 1: Offline Readiness */}
              <button
                type="button"
                onClick={() => navigateSection('configuracoes')}
                className="text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[#9270E8]/60 hub-card-shadow p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-extrabold text-[#10203A] dark:text-white leading-tight">
                    Offline
                  </p>
                  <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">
                    Prontas localmente
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xl font-extrabold font-mono tabular-nums text-[#9270E8] dark:text-[#A78BFA]">
                    {offlinePct}%
                  </p>
                  <div className="w-full h-2 rounded-full bg-[#EAE1FF] dark:bg-[#233760] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#9270E8]"
                      style={{ width: `${offlinePct}%` }}
                    />
                  </div>
                </div>
              </button>

              {/* Mini Card 2: Processed Files + Capsule Bars Graphic */}
              <button
                type="button"
                onClick={() => navigateSection('historico')}
                className="text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[#9270E8]/60 hub-card-shadow p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer"
              >
                <div>
                  <p className="text-sm font-extrabold text-[#10203A] dark:text-white leading-tight">
                    Arquivos
                  </p>
                  <p className="text-xs font-mono tabular-nums text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">
                    {totalFilesProcessed} processado(s)
                  </p>
                </div>

                {/* Vertical capsule bars reflecting category tool mix */}
                <div className="flex items-end justify-between gap-1.5 h-10 pt-1">
                  {categoryStats.map((c, idx) => {
                    const barHeightPct = Math.max(28, Math.round((c.total / maxCatTools) * 100));
                    const barColor =
                      idx % 3 === 0
                        ? 'bg-[#8DD4EB]'
                        : idx % 3 === 1
                        ? 'bg-[#9270E8]'
                        : 'bg-[#A78BFA]';
                    return (
                      <span
                        key={c.id}
                        className={`flex-1 rounded-full ${barColor}`}
                        style={{ height: `${barHeightPct}%` }}
                      />
                    );
                  })}
                </div>
              </button>
            </div>

            {/* Bottom Summary Card with Donut Ring */}
            <button
              type="button"
              onClick={() => navigateSection(history.length > 0 ? 'historico' : 'todas_ferramentas')}
              className="text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[#9270E8]/60 hub-card-shadow p-4 flex items-center justify-between gap-4 transition-colors cursor-pointer"
            >
              <div className="space-y-2.5 min-w-0">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#8DD4EB] shrink-0" />
                    <span className="truncate">Catálogo Pronto</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white pl-4">
                    {totalAvailable}
                  </p>
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#9270E8] shrink-0" />
                    <span className="truncate">Usadas por Você</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white pl-4">
                    {uniqueToolsUsed}
                  </p>
                </div>
              </div>

              {/* Clean SVG Donut Ring */}
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 80 80" className="w-20 h-20 -rotate-90" aria-hidden="true">
                  <circle
                    cx="40"
                    cy="40"
                    r={donutRadius}
                    fill="none"
                    stroke="#DDF2FA"
                    className="dark:stroke-[#233963]"
                    strokeWidth="10"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r={donutRadius}
                    fill="none"
                    stroke="#9270E8"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={donutCirc}
                    strokeDashoffset={donutOffset}
                  />
                </svg>
                <span className="absolute text-xs font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white">
                  {usagePct}%
                </span>
              </div>
            </button>
          </div>
        </section>

        {/* 3. Bottom 4-Card Quick Highlights Strip (mirrors reference 4 compact cards row) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-extrabold text-[#10203A] dark:text-white tracking-tight">
              Acesso rápido
            </h2>
            <button
              type="button"
              onClick={() => navigateSection('todas_ferramentas')}
              className="text-xs font-bold text-[#9270E8] dark:text-[#A78BFA] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Ver todas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {quickAccessTools.map((tool) => {
              const cat = getCategoryMeta(tool.category);
              const badgeStyle = CATEGORY_COLORS[tool.category] || CATEGORY_COLORS.pdf_documentos;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => openTool(tool)}
                  className="group text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[#9270E8] hub-card-shadow p-4 flex flex-col justify-between gap-3.5 transition-all cursor-pointer"
                >
                  <div className="space-y-3">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center ${badgeStyle.softBg} ${badgeStyle.darkBg}`}
                    >
                      <HubIcon name={tool.iconName} className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#10203A] dark:text-white group-hover:text-[#9270E8] dark:group-hover:text-[#A78BFA] transition-colors leading-snug line-clamp-1">
                        {tool.name}
                      </h3>
                      <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5 truncate">
                        {cat.shortTitle}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#9270E8] dark:text-[#A78BFA]">
                    <span>Abrir</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Explore All 6 Studio Categories */}
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-extrabold text-[#10203A] dark:text-white tracking-tight">
              Categorias do estúdio
            </h2>
            <span className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] tabular-nums">
              {HUB_TOOLS.length} ferramentas no catálogo
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {categoryStats.map((cat) => {
              const badgeStyle = CATEGORY_COLORS[cat.id] || CATEGORY_COLORS.pdf_documentos;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigateSection(cat.id)}
                  className="group text-left rounded-[20px] bg-[#F6FBFE] dark:bg-[#162544] border border-[#E2F1F8] dark:border-[#253A61] hover:bg-white dark:hover:bg-[#192948] hover:border-[#9270E8]/60 p-4 transition-all flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${badgeStyle.softBg} ${badgeStyle.darkBg}`}
                    >
                      <HubIcon name={cat.iconName} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-[#10203A] dark:text-white group-hover:text-[#9270E8] dark:group-hover:text-[#A78BFA] transition-colors truncate">
                        {cat.title}
                      </h3>
                      <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5 line-clamp-2 leading-relaxed">
                        {cat.description}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#7E92AA] dark:text-[#8DD4EB] mt-1.5">
                        {cat.ready} disponíveis
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#8AA0B8] group-hover:text-[#9270E8] dark:group-hover:text-[#A78BFA] shrink-0 mt-1 transition-colors" />
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* RIGHT COLORED HIGHLIGHT COLUMN (Baby-blue in Light / Slate-indigo in Dark) */}
      <aside className="xl:w-[325px] 2xl:w-[345px] shrink-0 rounded-[28px] bg-gradient-to-b from-[#DDF2FA] via-[#CBEBF8] to-[#BDE8F5] dark:from-[#172745] dark:via-[#162544] dark:to-[#13203B] border border-[#B8E3F2]/80 dark:border-[#263C64] p-5 flex flex-col justify-between gap-5">
        <div className="space-y-4">
          {/* Column Header + Interactive Switch */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white tracking-tight">
                {rightTab === 'recentes'
                  ? 'Recentes'
                  : rightTab === 'favoritos'
                  ? 'Favoritos'
                  : 'Arquivos da sessão'}
              </h2>

              <button
                type="button"
                onClick={() =>
                  navigateSection(
                    rightTab === 'favoritos'
                      ? 'favoritos'
                      : rightTab === 'recentes'
                      ? 'historico'
                      : 'todas_ferramentas'
                  )
                }
                className="text-xs font-bold text-[#6F49D8] dark:text-[#A78BFA] hover:underline cursor-pointer whitespace-nowrap"
              >
                Ver tudo
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/70 dark:bg-[#101B32]/70">
              <button
                type="button"
                onClick={() => setRightTab('recentes')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  rightTab === 'recentes'
                    ? 'bg-[#9270E8] text-white shadow-xs'
                    : 'text-[#35547B] dark:text-[#CBE3F7] hover:text-[#10203A] dark:hover:text-white'
                }`}
              >
                <History className="w-3 h-3" />
                <span>Recentes</span>
              </button>

              <button
                type="button"
                onClick={() => setRightTab('favoritos')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  rightTab === 'favoritos'
                    ? 'bg-[#9270E8] text-white shadow-xs'
                    : 'text-[#35547B] dark:text-[#CBE3F7] hover:text-[#10203A] dark:hover:text-white'
                }`}
              >
                <Star className="w-3 h-3" />
                <span>Favoritos</span>
              </button>

              <button
                type="button"
                onClick={() => setRightTab('saidas')}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  rightTab === 'saidas'
                    ? 'bg-[#9270E8] text-white shadow-xs'
                    : 'text-[#35547B] dark:text-[#CBE3F7] hover:text-[#10203A] dark:hover:text-white'
                }`}
              >
                <FileOutput className="w-3 h-3" />
                <span>Saídas</span>
              </button>
            </div>
          </div>

          {/* Stacked White / Elevated Slate Cards */}
          <div className="space-y-3">
            {rightTab === 'recentes' &&
              (recentTools.length > 0 ? (
                recentTools.map(({ tool, timestamp, filesCount }) =>
                  tool ? (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => openTool(tool)}
                      className="group w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3.5 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6F49D8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                          <HubIcon name={tool.iconName} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                            {tool.name}
                          </p>
                          <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                            {formatRelativeTime(timestamp)}
                            {filesCount > 0 ? ` · ${filesCount} arq.` : ''}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9270E8] dark:text-[#A78BFA]">
                            <span>Abrir</span>
                            <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold font-mono tabular-nums text-[#172554] dark:text-[#DDF2FA] shrink-0">
                        {filesCount > 0 ? String(filesCount).padStart(2, '0') : '01'}
                      </span>
                    </button>
                  ) : null
                )
              ) : (
                <>
                  {starterTools.map((tool, idx) => {
                    const cat = getCategoryMeta(tool.category);
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => openTool(tool)}
                        className="group w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3.5 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6F49D8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                            <HubIcon name={tool.iconName} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                              {tool.name}
                            </p>
                            <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                              {cat.shortTitle} · Sugestão
                            </p>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9270E8] dark:text-[#A78BFA]">
                              <span>Abrir</span>
                              <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold font-mono tabular-nums text-[#7E92AA] dark:text-[#8DD4EB] shrink-0">
                          0{idx + 1}
                        </span>
                      </button>
                    );
                  })}
                </>
              ))}

            {rightTab === 'favoritos' &&
              (favoriteTools.length > 0 ? (
                favoriteTools.map((tool, idx) => {
                  const cat = getCategoryMeta(tool.category);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => openTool(tool)}
                      className="group w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3.5 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#9270E8] dark:text-[#C4B5FD] flex items-center justify-center shrink-0 mt-0.5">
                          <HubIcon name={tool.iconName} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                            {tool.name}
                          </p>
                          <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                            {cat.shortTitle}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9270E8] dark:text-[#A78BFA]">
                            <span>Abrir</span>
                            <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold font-mono tabular-nums text-[#9270E8] dark:text-[#A78BFA] shrink-0">
                        0{idx + 1}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="rounded-2xl bg-white/90 dark:bg-[#1F3257] p-5 text-center space-y-2.5">
                  <Layers className="w-6 h-6 text-[#9270E8] mx-auto" />
                  <p className="text-xs font-bold text-[#10203A] dark:text-white">
                    Nenhum favorito fixado
                  </p>
                  <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] leading-relaxed">
                    Toque na estrela de qualquer ferramenta do catálogo para tê-la sempre à mão.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateSection('todas_ferramentas')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#9270E8] dark:text-[#A78BFA] hover:underline cursor-pointer"
                  >
                    <span>Explorar ferramentas</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}

            {rightTab === 'saidas' &&
              (sessionArtifacts.length > 0 ? (
                sessionArtifacts.slice(0, 3).map((art) => (
                  <a
                    key={art.id}
                    href={art.downloadUrl}
                    download={art.fileName}
                    className="group w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3.5 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#DDF2FA] dark:bg-[#8DD4EB]/20 text-[#14658A] dark:text-[#8DD4EB] flex items-center justify-center shrink-0 mt-0.5">
                        <Download className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                          {art.fileName}
                        </p>
                        <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                          {art.toolName} · {formatBytesShort(art.sizeBytes)}
                        </p>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9270E8] dark:text-[#A78BFA]">
                          <span>Baixar</span>
                          <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </a>
                ))
              ) : (
                <div className="rounded-2xl bg-white/90 dark:bg-[#1F3257] p-5 text-center space-y-2">
                  <Clock className="w-6 h-6 text-[#9270E8] mx-auto" />
                  <p className="text-xs font-bold text-[#10203A] dark:text-white">
                    Nenhuma saída nesta sessão
                  </p>
                  <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] leading-relaxed">
                    Arquivos PDF, imagens ou pacotes ZIP exportados nesta sessão aparecerão aqui.
                  </p>
                </div>
              ))}
          </div>
        </div>

        {/* Bottom Creative Studio Illustration anchored neatly in right column */}
        <div className="pt-2">
          <SideStudioIllustration className="w-full max-w-[270px] mx-auto h-auto" />
        </div>
      </aside>
    </div>
  );
};
