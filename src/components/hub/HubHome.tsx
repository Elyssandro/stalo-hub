import React, { useMemo, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileOutput,
  FileText,
  Grid,
  GripVertical,
  History,
  Layers,
  RotateCcw,
  SlidersHorizontal,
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
import { RecentWorksGallery } from './RecentWorksGallery';
import {
  StaloButton,
  StaloPanel,
  StaloProgress,
  StaloTabs,
  useCardSpotlight,
  useStaloToast,
} from '../ui/StaloGlass';
import { NumberTicker, StudioCarousel3D } from '../ui/PremiumEffects';

type RightPanelTab = 'recentes' | 'favoritos' | 'saidas';
type BentoBlockId = 'hero' | 'studios' | 'metrics' | 'gallery' | 'quick';

const ALL_BENTO_BLOCKS: BentoBlockId[] = ['hero', 'studios', 'metrics', 'gallery', 'quick'];

const BENTO_LABELS: Record<BentoBlockId, string> = {
  hero: 'Banner inicial',
  studios: 'Carrossel 3D dos Estúdios',
  metrics: 'Métricas & Distribuição',
  gallery: 'Galeria de Trabalhos Recentes',
  quick: 'Acesso Rápido & Categorias',
};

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

interface SortableBentoBlockProps {
  id: BentoBlockId;
  index: number;
  total: number;
  hidden: boolean;
  onMove: (id: BentoBlockId, dir: -1 | 1) => void;
  onToggleVisibility: (id: BentoBlockId) => void;
  children: React.ReactNode;
}

const SortableBentoBlock: React.FC<SortableBentoBlockProps> = ({
  id,
  index,
  total,
  hidden,
  onMove,
  onToggleVisibility,
  children,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 40 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative rounded-[26px] ring-2 ring-dashed p-2 transition-shadow ${
        isDragging
          ? 'ring-[var(--ac,#9270E8)] bg-[var(--ac-soft)]/50 shadow-2xl scale-[1.01]'
          : hidden
          ? 'ring-slate-300/70 dark:ring-slate-700 bg-slate-100/40 dark:bg-slate-900/40 opacity-65'
          : 'ring-[var(--ac,#9270E8)]/45 bg-[var(--ac-soft)]/25'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 mb-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[var(--ac,#9270E8)] cursor-grab active:cursor-grabbing touch-none select-none min-h-[34px] px-1.5 rounded-lg hover:bg-white/50 dark:hover:bg-white/10"
          aria-label={`Arrastar seção ${BENTO_LABELS[id]}`}
        >
          <GripVertical className="w-4 h-4 shrink-0" />
          <span>{BENTO_LABELS[id]}</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleVisibility(id)}
            aria-label={hidden ? `Mostrar ${BENTO_LABELS[id]}` : `Ocultar ${BENTO_LABELS[id]}`}
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              hidden
                ? 'bg-slate-200/80 dark:bg-[#162544] text-slate-600 dark:text-slate-300 border-slate-300 dark:border-[#2A4068]'
                : 'bg-white dark:bg-[#192948] text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-700/50'
            }`}
          >
            {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{hidden ? 'Oculto' : 'Visível'}</span>
          </button>

          <button
            type="button"
            disabled={index === 0}
            onClick={() => onMove(id, -1)}
            aria-label="Mover bloco para cima"
            className="w-8 h-8 rounded-lg bg-white dark:bg-[#192948] border border-slate-200 dark:border-[#273C63] flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={index === total - 1}
            onClick={() => onMove(id, 1)}
            aria-label="Mover bloco para baixo"
            className="w-8 h-8 rounded-lg bg-white dark:bg-[#192948] border border-slate-200 dark:border-[#273C63] flex items-center justify-center disabled:opacity-35 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {!hidden && children}
    </div>
  );
};

export const HubHome: React.FC = () => {
  const {
    favorites,
    history,
    totalFilesProcessed,
    sessionArtifacts,
    aiApiReady,
    appearanceState,
    settings,
    updateSettings,
    navigateSection,
    openTool,
  } = useHub();
  const { toast } = useStaloToast();

  const isGlass = appearanceState.effective !== 'classic';
  const spotlightHandlers = useCardSpotlight(isGlass);
  const [rightTab, setRightTab] = useState<RightPanelTab>('recentes');
  const [customizing, setCustomizing] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const bentoOrder = useMemo<BentoBlockId[]>(() => {
    const saved = (settings.bentoOrder || []).filter((id): id is BentoBlockId =>
      ALL_BENTO_BLOCKS.includes(id as BentoBlockId)
    );
    const missing = ALL_BENTO_BLOCKS.filter((id) => !saved.includes(id));
    return [...saved, ...missing];
  }, [settings.bentoOrder]);

  const hiddenBlocks = useMemo<string[]>(() => settings.hiddenBentoBlocks || [], [settings.hiddenBentoBlocks]);

  const setBentoOrder = (next: BentoBlockId[]) => {
    updateSettings({ bentoOrder: next });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = bentoOrder.indexOf(active.id as BentoBlockId);
    const newIndex = bentoOrder.indexOf(over.id as BentoBlockId);
    if (oldIndex < 0 || newIndex < 0) return;
    setBentoOrder(arrayMove(bentoOrder, oldIndex, newIndex));
  };

  const moveBlock = (id: BentoBlockId, direction: -1 | 1) => {
    const idx = bentoOrder.indexOf(id);
    const target = idx + direction;
    if (idx < 0 || target < 0 || target >= bentoOrder.length) return;
    setBentoOrder(arrayMove(bentoOrder, idx, target));
  };

  const toggleBlockVisibility = (id: BentoBlockId) => {
    const isHidden = hiddenBlocks.includes(id);
    const next = isHidden ? hiddenBlocks.filter((b) => b !== id) : [...hiddenBlocks, id];
    if (next.length >= ALL_BENTO_BLOCKS.length) {
      toast({
        title: 'Mantenha ao menos uma seção visível',
        description: 'A página inicial precisa exibir pelo menos um bloco.',
        variant: 'warning',
      });
      return;
    }
    updateSettings({ hiddenBentoBlocks: next });
  };

  const resetHomeLayout = () => {
    updateSettings({ bentoOrder: [...ALL_BENTO_BLOCKS], hiddenBentoBlocks: [] });
    toast({
      title: 'Layout da página inicial restaurado',
      description: 'Ordem e visibilidade voltaram ao padrão STALO Glass.',
      variant: 'success',
    });
  };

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

  const starterTools = useMemo(
    () =>
      ['pdf_juntar', 'grafica_livreto', 'grafica_nup']
        .map((id) => getToolById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    []
  );

  const favoriteTools = useMemo(() => {
    return favorites
      .map((id) => getToolById(id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .slice(0, 3);
  }, [favorites]);

  const donutRadius = 31;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutOffset = donutCirc - (Math.max(uniqueToolsUsed > 0 ? 8 : 0, usagePct) / 100) * donutCirc;

  const renderBentoBlock = (blockId: BentoBlockId) => {
    if (blockId === 'hero') {
      return (
        <StaloPanel
          refract
          radius={22}
          className="px-4 py-3.5 sm:px-6 sm:py-4 relative overflow-hidden"
        >
          <div className="relative flex flex-col sm:flex-row items-center justify-between gap-3.5 sm:gap-5">
            <div className="flex-1 min-w-0 space-y-1.5 text-center sm:text-left">
              <p className="text-[11px] font-bold tracking-wider uppercase text-[var(--ac,#9270E8)]">
                STALO Glass · Estúdio Gráfico & Pré-Impressão
              </p>
              <h1 className="text-lg sm:text-[22px] font-extrabold tracking-tight text-[#10203A] dark:text-white leading-tight">
                O que vamos produzir hoje?
              </h1>
              <p className="text-xs text-[#475C76] dark:text-[#A9C0DA] leading-relaxed max-w-lg">
                Processamento local de alta precisão para PDFs, fechamento gráfico, estúdios criativos e design.
              </p>

              <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <StaloButton
                  variant="primary"
                  size="sm"
                  icon={<Grid className="w-3.5 h-3.5" />}
                  onClick={() => navigateSection('todas_ferramentas')}
                  className="min-h-[40px] px-3.5"
                >
                  Ferramentas ({HUB_TOOLS.length})
                </StaloButton>

                <StaloButton
                  variant="secondary"
                  size="sm"
                  icon={<ArrowRight className="w-3.5 h-3.5 text-[var(--ac,#9270E8)]" />}
                  iconPosition="end"
                  onClick={() => navigateSection('grafica_impressao')}
                  className="min-h-[40px] px-3.5"
                >
                  Gráfica & Impressão
                </StaloButton>
              </div>
            </div>

            <div className="w-36 sm:w-44 md:w-48 shrink-0">
              <WelcomeStudioIllustration className="w-full h-auto" />
            </div>
          </div>
        </StaloPanel>
      );
    }

    if (blockId === 'studios') {
      return (
        <StaloPanel className="p-4 sm:p-5">
          <StudioCarousel3D onOpenStudio={(toolId) => openTool(toolId)} />
        </StaloPanel>
      );
    }

    if (blockId === 'gallery') {
      return <RecentWorksGallery compact />;
    }

    if (blockId === 'metrics') {
      return (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Left Wide Card: Distribuição do Catálogo */}
          <StaloPanel className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[#10203A] dark:text-white tracking-tight">
                  Módulos do Estúdio
                </h2>
                <p className="text-xs text-[#475C76] dark:text-[#A9C0DA] mt-0.5 tabular-nums">
                  <NumberTicker value={totalAvailable} /> ferramentas operacionais · {HUB_CATEGORIES.length} áreas
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5 text-[11px]">
                {categoryStats.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigateSection(cat.id)}
                    className="inline-flex items-center gap-1.5 text-left text-[#364B66] dark:text-[#CBE3F7] hover:text-[var(--ac,#9270E8)] dark:hover:text-white transition-colors cursor-pointer truncate"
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

            <div className="relative pt-1 overflow-hidden">
              <svg
                viewBox={`0 0 ${waveChart.width} ${waveChart.height}`}
                className="w-full h-32 sm:h-36"
                role="img"
                aria-label="Distribuição real de ferramentas por categoria no STALO HUB"
              >
                <defs>
                  <linearGradient id="staloWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="var(--ac, #9270E8)" />
                    <stop offset="35%" stopColor="#06B6D4" />
                    <stop offset="68%" stopColor="var(--ac2, #A78BFA)" />
                    <stop offset="100%" stopColor="#38BDF8" />
                  </linearGradient>
                  <linearGradient id="staloWaveFill" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="var(--ac, #9270E8)" stopOpacity="0.22" />
                    <stop offset="60%" stopColor="#38BDF8" stopOpacity="0.10" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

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
          </StaloPanel>

          {/* Right Nested Bento Cluster with NumberFlow */}
          <div className="lg:col-span-5 flex flex-col gap-3.5 sm:gap-4 justify-between">
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => navigateSection('configuracoes')}
                {...spotlightHandlers}
                className={`text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[var(--ac,#9270E8)]/60 hub-card-shadow p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                  isGlass ? 'stalo-glass-surface stalo-glass-interactive stalo-spotlight-card' : ''
                }`}
              >
                <div>
                  <p className="text-sm font-extrabold text-[#10203A] dark:text-white leading-tight">
                    Offline
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#475C76] dark:text-[#A9C0DA] mt-0.5">
                    Prontas localmente
                  </p>
                </div>

                <div className="space-y-2">
                  <p className="text-xl font-extrabold font-mono tabular-nums text-[var(--ac,#9270E8)]">
                    <NumberTicker value={offlinePct} suffix="%" />
                  </p>
                  <StaloProgress value={offlinePct} max={100} aria-label="Ferramentas prontas offline" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigateSection('historico')}
                {...spotlightHandlers}
                className={`text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[var(--ac,#9270E8)]/60 hub-card-shadow p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer ${
                  isGlass ? 'stalo-glass-surface stalo-glass-interactive stalo-spotlight-card' : ''
                }`}
              >
                <div>
                  <p className="text-sm font-extrabold text-[#10203A] dark:text-white leading-tight">
                    Arquivos
                  </p>
                  <p className="text-[11px] sm:text-xs font-mono tabular-nums text-[#475C76] dark:text-[#A9C0DA] mt-0.5">
                    <NumberTicker value={totalFilesProcessed} /> processado(s)
                  </p>
                </div>

                <div className="flex items-end justify-between gap-1.5 h-10 pt-1">
                  {categoryStats.map((c, idx) => {
                    const barHeightPct = Math.max(28, Math.round((c.total / maxCatTools) * 100));
                    const barColor =
                      idx % 3 === 0
                        ? 'bg-[#38BDF8]'
                        : idx % 3 === 1
                        ? 'bg-[var(--ac,#9270E8)]'
                        : 'bg-[var(--ac2,#A78BFA)]';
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

            <button
              type="button"
              onClick={() => navigateSection(history.length > 0 ? 'historico' : 'todas_ferramentas')}
              {...spotlightHandlers}
              className={`text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[var(--ac,#9270E8)]/60 hub-card-shadow p-4 flex items-center justify-between gap-4 transition-all cursor-pointer ${
                isGlass ? 'stalo-glass-surface stalo-glass-interactive stalo-spotlight-card' : ''
              }`}
            >
              <div className="space-y-2.5 min-w-0">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#475C76] dark:text-[#A9C0DA]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8] shrink-0" />
                    <span className="truncate">Catálogo Pronto</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white pl-4">
                    <NumberTicker value={totalAvailable} />
                  </p>
                </div>

                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#475C76] dark:text-[#A9C0DA]">
                    <span className="w-2.5 h-2.5 rounded-full bg-[var(--ac,#9270E8)] shrink-0" />
                    <span className="truncate">Usadas por Você</span>
                  </div>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white pl-4">
                    <NumberTicker value={uniqueToolsUsed} />
                  </p>
                </div>
              </div>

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
                    stroke="var(--ac, #9270E8)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={donutCirc}
                    strokeDashoffset={donutOffset}
                  />
                </svg>
                <span className="absolute text-xs font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white">
                  <NumberTicker value={usagePct} suffix="%" />
                </span>
              </div>
            </button>
          </div>
        </section>
      );
    }

    // 'quick'
    return (
      <div className="space-y-5">
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-extrabold text-[#10203A] dark:text-white tracking-tight">
              Acesso rápido
            </h2>
            <button
              type="button"
              onClick={() => navigateSection('todas_ferramentas')}
              className="text-xs font-bold text-[var(--ac,#9270E8)] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Ver todas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 min-[390px]:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
            {quickAccessTools.map((tool) => {
              const cat = getCategoryMeta(tool.category);
              const badgeStyle = CATEGORY_COLORS[tool.category] || CATEGORY_COLORS.pdf_documentos;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => openTool(tool)}
                  {...spotlightHandlers}
                  className={`group text-left rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[var(--ac,#9270E8)] hub-card-shadow p-3.5 sm:p-4 flex flex-col justify-between gap-3 transition-all cursor-pointer min-w-0 ${
                    isGlass ? 'stalo-glass-surface stalo-glass-interactive stalo-spotlight-card' : ''
                  }`}
                >
                  <div className="space-y-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center ${badgeStyle.softBg} ${badgeStyle.darkBg}`}
                    >
                      <HubIcon name={tool.iconName} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-[13px] sm:text-sm font-bold text-[#10203A] dark:text-white group-hover:text-[var(--ac,#9270E8)] transition-colors leading-snug line-clamp-1">
                        {tool.name}
                      </h3>
                      <p className="text-[11px] sm:text-xs text-[#475C76] dark:text-[#A9C0DA] mt-0.5 truncate">
                        {cat.shortTitle}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ac,#9270E8)]">
                    <span>Abrir</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-extrabold text-[#10203A] dark:text-white tracking-tight">
              Categorias do estúdio
            </h2>
            <span className="text-xs text-[#475C76] dark:text-[#A9C0DA] tabular-nums">
              <NumberTicker value={HUB_TOOLS.length} /> ferramentas
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
            {categoryStats.map((cat) => {
              const badgeStyle = CATEGORY_COLORS[cat.id] || CATEGORY_COLORS.pdf_documentos;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigateSection(cat.id)}
                  {...spotlightHandlers}
                  className={`group text-left rounded-[20px] bg-[#F6FBFE] dark:bg-[#162544] border border-[#E2F1F8] dark:border-[#253A61] hover:bg-white dark:hover:bg-[#192948] hover:border-[var(--ac,#9270E8)]/60 p-3.5 sm:p-4 transition-all flex items-start justify-between gap-3 cursor-pointer min-w-0 ${
                    isGlass ? 'stalo-glass-surface stalo-glass-interactive stalo-spotlight-card' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${badgeStyle.softBg} ${badgeStyle.darkBg}`}
                    >
                      <HubIcon name={cat.iconName} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-[#10203A] dark:text-white group-hover:text-[var(--ac,#9270E8)] transition-colors truncate">
                        {cat.title}
                      </h3>
                      <p className="text-[11px] text-[#475C76] dark:text-[#A9C0DA] mt-0.5 line-clamp-2 leading-relaxed">
                        {cat.description}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-[#5B728E] dark:text-[#8DD4EB] mt-1.5">
                        {cat.ready} disponíveis
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#8AA0B8] group-hover:text-[var(--ac,#9270E8)] shrink-0 mt-1 transition-colors" />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    );
  };

  const visibleBentoOrder = bentoOrder.filter((id) => !hiddenBlocks.includes(id));

  return (
    <div className="flex flex-col xl:flex-row gap-5 sm:gap-6 items-stretch min-w-0">
      {/* MAIN CENTER CUSTOMIZABLE & DRAGGABLE BENTO WORKSPACE */}
      <div className="flex-1 min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Início · STALO Glass
          </p>
          <div className="flex items-center gap-2">
            {customizing && (
              <button
                type="button"
                onClick={resetHomeLayout}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl text-xs font-bold border border-slate-200 dark:border-[#273C63] bg-white/75 dark:bg-[#192948]/75 text-slate-700 dark:text-slate-200 hover:border-[var(--ac,#9270E8)] cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Padrão</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCustomizing((v) => !v)}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                customizing
                  ? 'bg-[var(--ac,#9270E8)] text-white border-transparent shadow-sm'
                  : 'bg-white/75 dark:bg-[#192948]/75 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#273C63] hover:border-[var(--ac,#9270E8)]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{customizing ? 'Concluir personalização' : 'Personalizar início'}</span>
            </button>
          </div>
        </div>

        {customizing ? (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={bentoOrder} strategy={verticalListSortingStrategy}>
              <div className="space-y-4">
                {bentoOrder.map((blockId, index) => (
                  <SortableBentoBlock
                    key={blockId}
                    id={blockId}
                    index={index}
                    total={bentoOrder.length}
                    hidden={hiddenBlocks.includes(blockId)}
                    onMove={moveBlock}
                    onToggleVisibility={toggleBlockVisibility}
                  >
                    {renderBentoBlock(blockId)}
                  </SortableBentoBlock>
                ))}
              </div>
            </SortableContext>
          </DndContext>
        ) : (
          <div className="space-y-4 sm:space-y-5">
            {visibleBentoOrder.map((blockId) => (
              <div key={blockId} className="min-w-0">
                {renderBentoBlock(blockId)}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* RIGHT COLORED HIGHLIGHT COLUMN */}
      <aside className="stalo-glass-rail xl:w-[325px] 2xl:w-[345px] shrink-0 rounded-[28px] bg-gradient-to-b from-[#DDF2FA] via-[#CBEBF8] to-[#BDE8F5] dark:from-[#172745] dark:via-[#162544] dark:to-[#13203B] border border-[#B8E3F2]/80 dark:border-[#263C64] p-4 sm:p-5 flex flex-col justify-between gap-5 transition-all duration-200">
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white tracking-tight">
                {rightTab === 'recentes'
                  ? 'Recentes'
                  : rightTab === 'favoritos'
                  ? 'Favoritos'
                  : 'Trabalhos recentes'}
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
                className="text-xs font-bold text-[var(--ac,#9270E8)] hover:underline cursor-pointer whitespace-nowrap"
              >
                Ver tudo
              </button>
            </div>

            <StaloTabs<RightPanelTab>
              aria-label="Atividades e arquivos"
              size="sm"
              value={rightTab}
              onValueChange={setRightTab}
              className="w-full justify-between"
              options={[
                { value: 'recentes', label: 'Recentes', icon: <History className="w-3 h-3" /> },
                { value: 'favoritos', label: 'Favoritos', icon: <Star className="w-3 h-3" /> },
                { value: 'saidas', label: 'Saídas', icon: <FileOutput className="w-3 h-3" /> },
              ]}
            />
          </div>

          <div className="space-y-3">
            {rightTab === 'recentes' &&
              (recentTools.length > 0 ? (
                recentTools.map(({ tool, timestamp, filesCount }) =>
                  tool ? (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => openTool(tool)}
                      {...spotlightHandlers}
                      className="group stalo-spotlight-card w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3.5 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[var(--ac-soft)] text-[var(--ac,#9270E8)] flex items-center justify-center shrink-0 mt-0.5">
                          <HubIcon name={tool.iconName} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                            {tool.name}
                          </p>
                          <p className="text-[11px] text-[#475C76] dark:text-[#A9C0DA] truncate">
                            {formatRelativeTime(timestamp)}
                            {filesCount > 0 ? ` · ${filesCount} arq.` : ''}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ac,#9270E8)]">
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
                        {...spotlightHandlers}
                        className="group stalo-spotlight-card w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3.5 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-[var(--ac-soft)] text-[var(--ac,#9270E8)] flex items-center justify-center shrink-0 mt-0.5">
                            <HubIcon name={tool.iconName} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                              {tool.name}
                            </p>
                            <p className="text-[11px] text-[#475C76] dark:text-[#A9C0DA] truncate">
                              {cat.shortTitle} · Sugestão
                            </p>
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ac,#9270E8)]">
                              <span>Abrir</span>
                              <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </div>
                        </div>
                        <span className="text-xs font-extrabold font-mono tabular-nums text-[#5B728E] dark:text-[#8DD4EB] shrink-0">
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
                      {...spotlightHandlers}
                      className="group stalo-spotlight-card w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3.5 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[var(--ac-soft)] text-[var(--ac,#9270E8)] flex items-center justify-center shrink-0 mt-0.5">
                          <HubIcon name={tool.iconName} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                            {tool.name}
                          </p>
                          <p className="text-[11px] text-[#475C76] dark:text-[#A9C0DA] truncate">
                            {cat.shortTitle}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ac,#9270E8)]">
                            <span>Abrir</span>
                            <ArrowRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold font-mono tabular-nums text-[var(--ac,#9270E8)] shrink-0">
                        0{idx + 1}
                      </span>
                    </button>
                  );
                })
              ) : (
                <div className="rounded-2xl bg-white/90 dark:bg-[#1F3257] p-5 text-center space-y-2.5">
                  <Layers className="w-6 h-6 text-[var(--ac,#9270E8)] mx-auto" />
                  <p className="text-xs font-bold text-[#10203A] dark:text-white">
                    Nenhum favorito fixado
                  </p>
                  <p className="text-[11px] text-[#475C76] dark:text-[#A9C0DA] leading-relaxed">
                    Toque na estrela de qualquer ferramenta para fixá-la no Dock e aqui.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateSection('todas_ferramentas')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ac,#9270E8)] hover:underline cursor-pointer"
                  >
                    <span>Explorar ferramentas</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}

            {rightTab === 'saidas' &&
              (sessionArtifacts.length > 0 ? (
                sessionArtifacts.slice(0, 4).map((art) => (
                  <a
                    key={art.id}
                    href={art.downloadUrl}
                    download={art.fileName}
                    className="group w-full text-left rounded-2xl bg-white dark:bg-[#1F3257] p-3 shadow-[0_10px_24px_-14px_rgba(15,35,66,0.2)] hover:shadow-[0_14px_28px_-12px_rgba(146,112,232,0.35)] transition-all flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {art.thumbnailUrl ? (
                        <img
                          src={art.thumbnailUrl}
                          alt={art.fileName}
                          data-glass-skip=""
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-[#2A4068] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#DDF2FA] dark:bg-[#8DD4EB]/20 text-[#14658A] dark:text-[#8DD4EB] flex flex-col items-center justify-center shrink-0">
                          <FileText className="w-4 h-4" />
                          <span className="text-[9px] font-bold uppercase mt-0.5">
                            {art.fileName.split('.').pop()?.slice(0, 4) || 'ARQ'}
                          </span>
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                          {art.fileName}
                        </p>
                        <p className="text-[11px] text-[#475C76] dark:text-[#A9C0DA] truncate">
                          {art.toolName} · {formatBytesShort(art.sizeBytes)}
                        </p>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ac,#9270E8)]">
                          <Download className="w-3 h-3" />
                          <span>Baixar</span>
                        </span>
                      </div>
                    </div>
                  </a>
                ))
              ) : (
                <div className="rounded-2xl bg-white/90 dark:bg-[#1F3257] p-5 text-center space-y-2">
                  <Clock className="w-6 h-6 text-[var(--ac,#9270E8)] mx-auto" />
                  <p className="text-xs font-bold text-[#10203A] dark:text-white">
                    Nenhuma saída nesta sessão
                  </p>
                  <p className="text-[11px] text-[#475C76] dark:text-[#A9C0DA] leading-relaxed">
                    Miniaturas de imagens, PDFs e pacotes ZIP gerados nesta sessão aparecerão aqui.
                  </p>
                </div>
              ))}
          </div>
        </div>

        <div className="pt-2 hidden sm:block">
          <SideStudioIllustration className="w-full max-w-[250px] mx-auto h-auto" />
        </div>
      </aside>
    </div>
  );
};
