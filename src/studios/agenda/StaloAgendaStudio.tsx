import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import {
  CalendarPlus,
  Eye,
  FileDown,
  Home,
  Layers,
  LayoutGrid,
  Loader2,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import { ConfigWorkspace } from './components/ConfigWorkspace';
import { PreviewPanel } from './components/PreviewPanel';
import { MobileSettingsSheet } from '../../components/ui/drawer';
import { toast as sonnerToast } from '../../components/liqui/toast';
import {
  computeLayout,
  formatFileSizeKb,
  generatePdfBytes,
  imposePages,
  makePages,
  processWatermarkFile,
  validateConfig,
} from './engine/agendaEngine';
import {
  AgendaConfig,
  DEFAULT_CONFIG,
  NavSection,
  PageKind,
  SheetLayout,
  SheetSide,
} from './engine/types';

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'criar', label: 'Criar agenda', icon: CalendarPlus },
  { id: 'modelos', label: 'Modelos', icon: LayoutGrid },
  { id: 'configuracoes', label: 'Configurações', icon: SlidersHorizontal },
  { id: 'personalizacao', label: 'Personalização', icon: Palette },
  { id: 'montagem', label: 'Montagem', icon: Layers },
  { id: 'exportar', label: 'Exportar PDF', icon: FileDown },
];

export const StaloAgendaStudio: React.FC = () => {
  const [config, setConfig] = useState<AgendaConfig>(DEFAULT_CONFIG);
  const [activeSection, setActiveSection] = useState<NavSection>('criar');
  const [previewMode, setPreviewMode] = useState<'sheet' | 'single'>('sheet');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [mobilePane, setMobilePane] = useState<'config' | 'preview'>('preview');
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [lastExportSummary, setLastExportSummary] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (type === 'success') {
      sonnerToast.success('STALO Agenda Studio', { description: message });
    } else {
      sonnerToast.error('STALO Agenda Studio', { description: message });
    }
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<AgendaConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetDefaults = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    setCurrentIndex(0);
    setLastExportSummary(null);
    showToast('success', 'Configuração inicial de 2027 restaurada.');
  }, [showToast]);

  const handleUploadWatermark = useCallback(
    async (file: File) => {
      try {
        const processed = await processWatermarkFile(file);
        setConfig((prev) => ({ ...prev, image: processed }));
        showToast('success', `Imagem "${file.name}" aplicada à marca-d’água.`);
      } catch {
        showToast(
          'error',
          'Não foi possível abrir a imagem selecionada. Tente um arquivo PNG ou JPG válido.'
        );
      }
    },
    [showToast]
  );

  const handleRemoveWatermark = useCallback(() => {
    setConfig((prev) => ({ ...prev, image: null }));
    showToast('success', 'Imagem da marca-d’água removida.');
  }, [showToast]);

  // Real-time production computation
  const computed = useMemo<{
    pages: PageKind[];
    sheetLayout: SheetLayout | null;
    sheetSides: SheetSide[];
    singleLayout: SheetLayout | null;
    singleSides: SheetSide[];
    error: string | null;
  }>(() => {
    const validationError = validateConfig(config);
    if (validationError) {
      return {
        pages: [],
        sheetLayout: null,
        sheetSides: [],
        singleLayout: null,
        singleSides: [],
        error: validationError,
      };
    }

    try {
      const pages = makePages(config);
      const singleLayout = computeLayout(config, true);
      const singleSides = imposePages(pages, singleLayout, 'simple');
      const sheetLayout = computeLayout(config, false);
      const sheetSides = imposePages(
        pages,
        sheetLayout,
        config.imposition,
        config.duplicateOnSheet
      );
      return {
        pages,
        sheetLayout,
        sheetSides,
        singleLayout,
        singleSides,
        error: null,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro inesperado ao calcular a montagem.';
      return {
        pages: [],
        sheetLayout: null,
        sheetSides: [],
        singleLayout: null,
        singleSides: [],
        error: message,
      };
    }
  }, [config]);

  // Keep page index within valid range whenever total sides change
  const activeSidesCount =
    previewMode === 'sheet'
      ? computed.sheetSides.length
      : computed.singleSides.length;

  useEffect(() => {
    if (activeSidesCount === 0) {
      setCurrentIndex(0);
    } else if (currentIndex >= activeSidesCount) {
      setCurrentIndex(activeSidesCount - 1);
    }
  }, [activeSidesCount, currentIndex]);

  const handleChangePreviewMode = useCallback((mode: 'sheet' | 'single') => {
    setPreviewMode(mode);
    setCurrentIndex(0);
  }, []);

  const exportPdf = useCallback(
    (individual: boolean) => {
      if (isGeneratingPdf) return;
      setIsGeneratingPdf(true);

      // Defer one frame so the loading state renders immediately before heavy PDF generation
      window.setTimeout(() => {
        try {
          const validationError = validateConfig(config);
          if (validationError) {
            throw new Error(validationError);
          }

          const pages = makePages(config);
          const layout = computeLayout(config, individual);
          const impositionMode = individual ? 'simple' : config.imposition;
          const duplicate = !individual && config.duplicateOnSheet;
          const sides = imposePages(pages, layout, impositionMode, duplicate);
          const bytes = generatePdfBytes(config, layout, sides);

          const blob = new Blob([bytes.buffer as ArrayBuffer], {
            type: 'application/pdf',
          });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const sizeTag =
            config.size === 'custom'
              ? `${config.customWidthMm}x${config.customHeightMm}mm`
              : config.size;
          const sheetTag = individual
            ? 'individual'
            : config.sheet === 'custom'
              ? `${config.customSheetWidthMm}x${config.customSheetHeightMm}mm`
              : config.sheet;
          a.href = url;
          a.download = `STALO_Agenda_${config.year}_${sizeTag}_${sheetTag}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.setTimeout(() => URL.revokeObjectURL(url), 30000);

          const summary = `PDF gerado com sucesso: ${sides.length} ${
            individual ? 'páginas' : 'lados'
          }, ${formatFileSizeKb(bytes.length)} (${layout.W} × ${layout.H} mm).`;
          setLastExportSummary(summary);
          showToast('success', summary);
        } catch (err) {
          const message =
            err instanceof Error
              ? err.message
              : 'Não foi possível gerar o arquivo PDF.';
          showToast('error', message);
        } finally {
          setIsGeneratingPdf(false);
        }
      }, 30);
    },
    [config, isGeneratingPdf, showToast]
  );


  return (
    <div className="rounded-2xl border border-[#DCEEF7] dark:border-[#24395E] bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 overflow-hidden flex flex-col lg:h-[calc(100dvh-11.5rem)] lg:min-h-[680px]">
      {/* Horizontal Studio Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 px-3 py-2.5 shrink-0">
        <nav aria-label="Navegação STALO Agenda" className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full pb-0.5 sm:pb-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  if (window.innerWidth < 1024) {
                    setMobileSettingsOpen(true);
                  } else {
                    setMobilePane('config');
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 min-h-[38px] text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[var(--ac,#9270E8)] text-white shadow-sm font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
          {/* Mobile Bottom Sheet Trigger for Settings */}
          <div className="lg:hidden flex items-center gap-1.5">
            <MobileSettingsSheet
              open={mobileSettingsOpen}
              onOpenChange={setMobileSettingsOpen}
              title="Configurações da Agenda"
              description="Ajuste miolo, formato, personalização e montagem em tempo real"
              triggerLabel="Configurar"
              triggerBadge={config.size.toUpperCase()}
              footer={
                <button
                  type="button"
                  disabled={isGeneratingPdf || Boolean(computed.error)}
                  onClick={() => {
                    setMobileSettingsOpen(false);
                    exportPdf(false);
                  }}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--ac,#9270E8)] text-white text-sm font-bold shadow-md disabled:opacity-50"
                >
                  {isGeneratingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                  <span>Exportar PDF de Impressão</span>
                </button>
              }
            >
              <ConfigWorkspace
                activeSection={activeSection}
                onSelectSection={setActiveSection}
                config={config}
                onUpdateConfig={handleUpdateConfig}
                onResetDefaults={handleResetDefaults}
                onUploadWatermark={handleUploadWatermark}
                onRemoveWatermark={handleRemoveWatermark}
                pagesCount={computed.pages.length}
                sheetLayout={computed.sheetLayout}
                sheetSides={computed.sheetSides}
                errorMessage={computed.error}
                isGeneratingPdf={isGeneratingPdf}
                lastExportSummary={lastExportSummary}
                onExportPrintPdf={() => {
                  setMobileSettingsOpen(false);
                  exportPdf(false);
                }}
                onExportIndividualPdf={() => {
                  setMobileSettingsOpen(false);
                  exportPdf(true);
                }}
              />
            </MobileSettingsSheet>
            <button
              type="button"
              onClick={() => setMobilePane((p) => (p === 'preview' ? 'config' : 'preview'))}
              className="inline-flex items-center gap-1 rounded-2xl min-h-[44px] px-3 text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              {mobilePane === 'preview' ? <SlidersHorizontal className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{mobilePane === 'preview' ? 'Tela inteira' : 'Prévia'}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isGeneratingPdf || Boolean(computed.error)}
            onClick={() => exportPdf(false)}
            className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--ac,#9270E8)] hover:opacity-95 disabled:opacity-50 px-3.5 min-h-[44px] lg:min-h-[36px] text-xs font-bold text-white transition-colors cursor-pointer whitespace-nowrap shadow-sm"
          >
            {isGeneratingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            <span>Exportar PDF</span>
          </button>
        </div>
      </div>

      {/* Main Workspace + Real-Time Preview (Resizable Split Panels on Desktop) */}
      {isDesktop ? (
        <div className="flex-1 min-w-0 min-h-0 overflow-hidden">
          <Group orientation="horizontal" className="h-full w-full">
            <Panel defaultSize="56%" minSize="34%" className="flex flex-col min-w-0 overflow-hidden">
              <ConfigWorkspace
                activeSection={activeSection}
                onSelectSection={setActiveSection}
                config={config}
                onUpdateConfig={handleUpdateConfig}
                onResetDefaults={handleResetDefaults}
                onUploadWatermark={handleUploadWatermark}
                onRemoveWatermark={handleRemoveWatermark}
                pagesCount={computed.pages.length}
                sheetLayout={computed.sheetLayout}
                sheetSides={computed.sheetSides}
                errorMessage={computed.error}
                isGeneratingPdf={isGeneratingPdf}
                lastExportSummary={lastExportSummary}
                onExportPrintPdf={() => exportPdf(false)}
                onExportIndividualPdf={() => exportPdf(true)}
              />
            </Panel>

            <Separator
              className="stalo-resize-handle bg-slate-200/70 dark:bg-slate-800/80"
              aria-label="Redimensionar painel de configuração e prévia"
            />

            <Panel defaultSize="44%" minSize="30%" className="flex flex-col min-w-0 overflow-hidden">
              <PreviewPanel
                config={config}
                pages={computed.pages}
                sheetLayout={computed.sheetLayout}
                sheetSides={computed.sheetSides}
                singleLayout={computed.singleLayout}
                singleSides={computed.singleSides}
                previewMode={previewMode}
                onChangePreviewMode={handleChangePreviewMode}
                currentIndex={currentIndex}
                onChangeIndex={setCurrentIndex}
                errorMessage={computed.error}
                isGeneratingPdf={isGeneratingPdf}
                onExportPrintPdf={() => exportPdf(false)}
                onExportIndividualPdf={() => exportPdf(true)}
                onToggleDuplicate={() =>
                  handleUpdateConfig({ duplicateOnSheet: !config.duplicateOnSheet })
                }
              />
            </Panel>
          </Group>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <div
            className={`flex-1 min-w-0 flex flex-col overflow-hidden ${
              mobilePane === 'preview' ? 'hidden' : 'flex'
            }`}
          >
            <ConfigWorkspace
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              config={config}
              onUpdateConfig={handleUpdateConfig}
              onResetDefaults={handleResetDefaults}
              onUploadWatermark={handleUploadWatermark}
              onRemoveWatermark={handleRemoveWatermark}
              pagesCount={computed.pages.length}
              sheetLayout={computed.sheetLayout}
              sheetSides={computed.sheetSides}
              errorMessage={computed.error}
              isGeneratingPdf={isGeneratingPdf}
              lastExportSummary={lastExportSummary}
              onExportPrintPdf={() => exportPdf(false)}
              onExportIndividualPdf={() => exportPdf(true)}
            />
          </div>

          <div
            className={`w-full shrink-0 flex flex-col ${
              mobilePane === 'config' ? 'hidden' : 'flex flex-1'
            }`}
          >
            <PreviewPanel
              config={config}
              pages={computed.pages}
              sheetLayout={computed.sheetLayout}
              sheetSides={computed.sheetSides}
              singleLayout={computed.singleLayout}
              singleSides={computed.singleSides}
              previewMode={previewMode}
              onChangePreviewMode={handleChangePreviewMode}
              currentIndex={currentIndex}
              onChangeIndex={setCurrentIndex}
              errorMessage={computed.error}
              isGeneratingPdf={isGeneratingPdf}
              onExportPrintPdf={() => exportPdf(false)}
              onExportIndividualPdf={() => exportPdf(true)}
              onToggleDuplicate={() =>
                handleUpdateConfig({ duplicateOnSheet: !config.duplicateOnSheet })
              }
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default StaloAgendaStudio;
