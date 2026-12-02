import React, { Component, Suspense, lazy, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Star,
} from 'lucide-react';
import { getCategoryMeta, resolveEffectiveAvailability } from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubIcon } from './HubIcon';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastErr = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  });
}

const UnitConverter = lazyWithRetry(() => import('../UnitConverter').then((m) => ({ default: m.UnitConverter })));
const NUpImposition = lazyWithRetry(() => import('../NUpImposition').then((m) => ({ default: m.NUpImposition })));
const BookletImposition = lazyWithRetry(() => import('../BookletImposition').then((m) => ({ default: m.BookletImposition })));
const CombinePdfs = lazyWithRetry(() => import('../CombinePdfs').then((m) => ({ default: m.CombinePdfs })));
const TemplateGenerator = lazyWithRetry(() => import('../TemplateGenerator').then((m) => ({ default: m.TemplateGenerator })));
const PaperUtilization = lazyWithRetry(() => import('../PaperUtilization').then((m) => ({ default: m.PaperUtilization })));
const MultiFileNesting = lazyWithRetry(() => import('../MultiFileNesting').then((m) => ({ default: m.MultiFileNesting })));
const PdfToolsSuite = lazyWithRetry(() => import('../PdfToolsSuite').then((m) => ({ default: m.PdfToolsSuite })));
const PdfViewerTool = lazyWithRetry(() => import('./PdfViewerTool').then((m) => ({ default: m.PdfViewerTool })));
const ImageStudioTool = lazyWithRetry(() => import('./ImageStudioTool').then((m) => ({ default: m.ImageStudioTool })));
const GraficaCalculatorsTool = lazyWithRetry(() => import('./GraficaCalculatorsTool').then((m) => ({ default: m.GraficaCalculatorsTool })));
const CropMarksGeneratorTool = lazyWithRetry(() => import('./CropMarksGeneratorTool').then((m) => ({ default: m.CropMarksGeneratorTool })));
const ImageDesignSuiteTool = lazyWithRetry(() => import('./ImageDesignSuiteTool').then((m) => ({ default: m.ImageDesignSuiteTool })));
const FilesSuiteTool = lazyWithRetry(() => import('./FilesSuiteTool').then((m) => ({ default: m.FilesSuiteTool })));
const UtilitiesSuiteTool = lazyWithRetry(() => import('./UtilitiesSuiteTool').then((m) => ({ default: m.UtilitiesSuiteTool })));
const SmartAssistantTool = lazyWithRetry(() => import('./SmartAssistantTool').then((m) => ({ default: m.SmartAssistantTool })));
const PdfAdvancedSuiteTool = lazyWithRetry(() => import('./PdfAdvancedSuiteTool').then((m) => ({ default: m.PdfAdvancedSuiteTool })));
const StaloAgendaStudio = lazyWithRetry(() => import('../../studios/agenda/StaloAgendaStudio').then((m) => ({ default: m.StaloAgendaStudio })));
const CardCutterStudio = lazyWithRetry(() => import('../../studios/card-cutter/CardCutterStudio').then((m) => ({ default: m.CardCutterStudio })));
const StaloBaralhoStudio = lazyWithRetry(() => import('../../studios/baralho/StaloBaralhoStudio').then((m) => ({ default: m.StaloBaralhoStudio })));
const StaloMoldesStudio = lazyWithRetry(() => import('../../studios/moldes/StaloMoldesStudio').then((m) => ({ default: m.StaloMoldesStudio })));

interface ErrorBoundaryProps {
  toolId: string;
  toolName: string;
  onRetryReset?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class WorkspaceErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Falha ao carregar o módulo da ferramenta.',
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.toolId !== this.props.toolId && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-rose-500/30 hub-card-shadow p-8 max-w-xl mx-auto text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-rose-500/10 text-rose-500">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-[#10203A] dark:text-white">
              Não foi possível carregar {this.props.toolName}
            </h2>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] leading-relaxed">
              {this.state.message}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                this.props.onRetryReset?.();
              }}
              className="px-4 py-2 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Tentar novamente</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-[#E2EDF8] text-xs font-medium hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] cursor-pointer"
            >
              Recarregar plataforma
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const WorkspaceFallback: React.FC<{ toolName: string }> = ({ toolName }) => (
  <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-10 flex flex-col items-center justify-center gap-3 text-center">
    <Loader2 className="w-6 h-6 text-[#9270E8] dark:text-[#A78BFA] animate-spin" />
    <div className="space-y-1">
      <p className="text-sm font-semibold text-[#10203A] dark:text-white">
        Carregando {toolName}...
      </p>
      <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
        Preparando módulo sob demanda no navegador.
      </p>
    </div>
  </div>
);

export const HubToolWorkspace: React.FC = () => {
  const [retryKey, setRetryKey] = useState(0);
  const {
    activeTool,
    aiApiReady,
    closeTool,
    isFavorite,
    toggleFavorite,
    recordToolActivity,
  } = useHub();

  if (!activeTool) return null;

  const category = getCategoryMeta(activeTool.category);
  const effectiveAvailability = resolveEffectiveAvailability(activeTool, aiApiReady);
  const starred = isFavorite(activeTool.id);

  const renderToolContent = () => {
    if (effectiveAvailability !== 'disponivel' || !activeTool.target) {
      const isApiMissing = effectiveAvailability === 'indisponivel';
      return (
        <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-8 sm:p-10 max-w-2xl mx-auto text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[#DDF2FA] dark:bg-[#22355B] text-[#172554] dark:text-[#8DD4EB]">
            {isApiMissing ? (
              <AlertTriangle className="w-6 h-6 text-rose-500" />
            ) : (
              <Clock className="w-6 h-6 text-[#9270E8]" />
            )}
          </div>

          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-[#10203A] dark:text-white">
              {isApiMissing
                ? 'Ferramenta temporariamente indisponível'
                : 'Ferramenta em desenvolvimento'}
            </h2>
            <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] leading-relaxed">
              {isApiMissing
                ? 'Este recurso inteligente depende da chave de API configurada no servidor ou de conexão com a internet.'
                : activeTool.availabilityReason ||
                  'Esta ferramenta faz parte do roteiro oficial do STALO HUB e ainda não foi liberada nesta etapa.'}
            </p>
          </div>

          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] font-mono">
            Previsão no catálogo: {activeTool.phaseLabel}
          </p>

          <div className="pt-2">
            <button
              type="button"
              onClick={closeTool}
              className="px-4 py-2 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar para {category.title}</span>
            </button>
          </div>
        </div>
      );
    }

    if (activeTool.target.kind === 'studio') {
      if (activeTool.target.studioId === 'agenda') {
        return <StaloAgendaStudio />;
      }
      if (activeTool.target.studioId === 'card_cutter') {
        return <CardCutterStudio />;
      }
      if (activeTool.target.studioId === 'moldes') {
        return <StaloMoldesStudio />;
      }
      return <StaloBaralhoStudio />;
    }

    if (activeTool.target.kind === 'viewer') {
      return <PdfViewerTool />;
    }

    if (activeTool.target.kind === 'image_tool') {
      return (
        <ImageStudioTool
          mode={activeTool.target.mode}
          toolId={activeTool.id}
        />
      );
    }

    if (activeTool.target.kind === 'image_design_tool') {
      return (
        <ImageDesignSuiteTool
          mode={activeTool.target.mode}
          toolId={activeTool.id}
        />
      );
    }

    if (activeTool.target.kind === 'files_tool') {
      return (
        <FilesSuiteTool
          mode={activeTool.target.mode}
          toolId={activeTool.id}
        />
      );
    }

    if (activeTool.target.kind === 'utility_tool') {
      return (
        <UtilitiesSuiteTool
          mode={activeTool.target.mode}
          toolId={activeTool.id}
        />
      );
    }

    if (activeTool.target.kind === 'ai_assistant_tool') {
      return (
        <SmartAssistantTool
          mode={activeTool.target.mode}
          toolId={activeTool.id}
        />
      );
    }

    if (activeTool.target.kind === 'grafica_calc') {
      return (
        <GraficaCalculatorsTool
          calcId={activeTool.target.calcId}
          toolId={activeTool.id}
        />
      );
    }

    if (activeTool.target.kind === 'crop_marks') {
      return <CropMarksGeneratorTool />;
    }

    if (activeTool.target.kind === 'pdf_tool') {
      return (
        <PdfToolsSuite
          initialToolId={activeTool.target.toolId}
          embedded
          onActivity={({ filesCount, status, detail }) =>
            recordToolActivity(activeTool.id, filesCount, status, detail)
          }
        />
      );
    }

    if (activeTool.target.kind === 'pdf_advanced_tool') {
      return (
        <PdfAdvancedSuiteTool
          mode={activeTool.target.mode}
          toolId={activeTool.id}
        />
      );
    }

    switch (activeTool.target.view) {
      case 'medidas':
        return <UnitConverter />;
      case 'folha':
        return <NUpImposition />;
      case 'livreto':
        return <BookletImposition />;
      case 'combinar':
        return <CombinePdfs />;
      case 'gabaritos':
        return <TemplateGenerator />;
      case 'aproveitamento':
        return <PaperUtilization />;
      case 'nesting':
        return <MultiFileNesting />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Unified Tool Workspace Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pb-3.5 border-b border-[#DCEEF7] dark:border-[#24395E]">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 max-w-full">
          <button
            type="button"
            onClick={closeTool}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EEF8FC] dark:bg-[#192948] border border-[#CDE9F6] dark:border-[#2A4068] hover:border-[#9270E8] text-xs font-semibold text-[#172554] dark:text-[#DDF2FA] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#9270E8] dark:text-[#A78BFA]" />
            <span>Voltar</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-[#5B6D85] dark:text-[#9FB4CF] truncate">
            <span className="hidden md:inline">STALO HUB</span>
            <span className="hidden md:inline">/</span>
            <span className="hidden sm:inline truncate">{category.title}</span>
            <span className="hidden sm:inline">/</span>
            <span className="font-bold text-[#10203A] dark:text-white inline-flex items-center gap-1.5 truncate">
              <HubIcon name={activeTool.iconName} className="w-3.5 h-3.5 text-[#9270E8] dark:text-[#A78BFA] shrink-0" />
              <span className="truncate">{activeTool.name}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
              effectiveAvailability === 'disponivel'
                ? 'text-[#1B7F6B] dark:text-[#8DD4EB]'
                : effectiveAvailability === 'indisponivel'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-[#5B6D85] dark:text-[#9FB4CF]'
            }`}
          >
            {effectiveAvailability === 'disponivel' ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : effectiveAvailability === 'indisponivel' ? (
              <AlertTriangle className="w-3.5 h-3.5" />
            ) : (
              <Clock className="w-3.5 h-3.5" />
            )}
            <span>
              {effectiveAvailability === 'disponivel'
                ? activeTool.offlineCapable
                  ? 'Pronta (Offline)'
                  : 'Pronta (Online)'
                : effectiveAvailability === 'indisponivel'
                ? 'Indisponível'
                : 'Em desenvolvimento'}
            </span>
          </span>

          <button
            type="button"
            onClick={() => toggleFavorite(activeTool.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              starred
                ? 'border-[#9270E8]/40 bg-[#EAE1FF] dark:bg-[#9270E8]/20 text-[#6F49D8] dark:text-[#EAE1FF]'
                : 'border-[#DCEEF7] dark:border-[#273C63] bg-white dark:bg-[#192948] text-[#465A75] dark:text-[#CBE3F7] hover:border-[#9270E8]/50'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${starred ? 'fill-[#9270E8] text-[#9270E8] dark:fill-[#A78BFA] dark:text-[#A78BFA]' : ''}`} />
            <span>{starred ? 'Favorito' : 'Favoritar'}</span>
          </button>
        </div>
      </div>

      {/* Dedicated Workspace Area */}
      <WorkspaceErrorBoundary
        toolId={`${activeTool.id}_${retryKey}`}
        toolName={activeTool.name}
        onRetryReset={() => setRetryKey((k) => k + 1)}
      >
        <Suspense fallback={<WorkspaceFallback toolName={activeTool.name} />}>
          <div key={retryKey}>{renderToolContent()}</div>
        </Suspense>
      </WorkspaceErrorBoundary>
    </div>
  );
};
