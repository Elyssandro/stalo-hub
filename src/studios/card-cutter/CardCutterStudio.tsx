import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { CardItem, CropBox, ImpositionResult, ProgressState, SheetSettings } from './types/card';
import { Header } from './components/Header';
import { UploadArea } from './components/UploadArea';
import { CardGallery } from './components/CardGallery';
import { SettingsPanel } from './components/SettingsPanel';
import { SheetPreview } from './components/SheetPreview';
import { CropModal } from './components/CropModal';
import { ProgressBarModal } from './components/ProgressBarModal';
import { DuplexPairingModal } from './components/DuplexPairingModal';
import { calculateImposition } from './utils/layoutEngine';
import { autoDetectCardBounds } from './utils/imageProcessing';
import { generatePrintPdf, downloadBlob } from './utils/pdfGenerator';
import { generateSampleCards } from './utils/sampleDeck';
import { loadSettingsFromLocal, saveSettingsToLocal } from './utils/projectStorage';
import { MobileSettingsSheet } from '../../components/ui/drawer';
import { toast } from '../../components/liqui/toast';
import { FileDown, Layers } from 'lucide-react';

const DEFAULT_SETTINGS: SheetSettings = {
  paperSize: 'A4',
  paperWidthMm: 210,
  paperHeightMm: 297,
  sheetOrientation: 'auto',
  cardWidthMm: 63,
  cardHeightMm: 88,
  marginTopMm: 5,
  marginBottomMm: 5,
  marginLeftMm: 5,
  marginRightMm: 5,
  marginsLinked: true,
  spacingMm: 0,
  bleedMm: 2,
  cutMarks: true,
  cutMarkLengthMm: 4,
  cutMarkThicknessMm: 0.25,
  cutMarkDistanceMm: 1.5,
  duplexMode: false,
  duplexFlip: 'long-edge',
  backMarginMm: 2,
  backCutMarks: false,
  duplexAutoSpacing: false,
  duplexRotateBack180: true,
  layoutOptimizationMode: 'duplex-smart',
  autoCropStrategy: 'smart-card',
  exportDpi: 300,
  preservePdfVectors: true,
  centerLayout: true,
};

export const CardCutterStudio: React.FC = () => {
  const [settings, setSettings] = useState<SheetSettings>(() =>
    loadSettingsFromLocal(DEFAULT_SETTINGS)
  );
  const [cards, setCards] = useState<CardItem[]>([]);
  const [activeTab, setActiveTab] = useState<'cards' | 'settings' | 'preview'>('cards');
  const [editingCard, setEditingCard] = useState<CardItem | null>(null);
  const [progress, setProgress] = useState<ProgressState>({
    active: false,
    title: '',
    current: 0,
    total: 100,
  });
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [customPagesOverride, setCustomPagesOverride] = useState<any[] | null>(null);
  const [isDuplexModalOpen, setIsDuplexModalOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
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

  // Auto-save settings on change
  useEffect(() => {
    saveSettingsToLocal(settings);
  }, [settings]);

  // Reset custom pages override when settings or cards change
  useEffect(() => {
    setCustomPagesOverride(null);
  }, [settings, cards.length]);

  // Imposition calculation
  const calculatedImposition = useMemo(() => {
    return calculateImposition(cards, settings);
  }, [cards, settings]);

  const effectiveImposition: ImpositionResult = useMemo(() => {
    if (customPagesOverride && customPagesOverride.length > 0) {
      return {
        ...calculatedImposition,
        pages: customPagesOverride,
        totalPagesNeeded: customPagesOverride.length,
      };
    }
    return calculatedImposition;
  }, [calculatedImposition, customPagesOverride]);

  // Card management handlers
  const handleAddCards = (newCards: CardItem[]) => {
    setCards((prev) => [...prev, ...newCards]);
    setProgress({ active: false, title: '', current: 0, total: 100 });
  };

  const handleUpdateCard = (updated: CardItem) => {
    setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  };

  const handleBatchUpdateCards = (updatedCards: CardItem[]) => {
    const map = new Map(updatedCards.map((c) => [c.id, c]));
    setCards((prev) => prev.map((c) => (map.has(c.id) ? map.get(c.id)! : c)));
  };

  const handleDeleteCard = (cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
  };

  const handleDuplicateCard = (card: CardItem) => {
    const clone: CardItem = {
      ...card,
      id: 'card_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      name: `${card.name} (Cópia)`,
      createdAt: Date.now(),
    };
    setCards((prev) => [...prev, clone]);
  };

  const handleRotateCard = (cardId: string) => {
    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              rotation: ((c.rotation || 0) + 90) % 360,
            }
          : c
      )
    );
  };

  const handleBatchDelete = (cardIds: string[]) => {
    const idSet = new Set(cardIds);
    setCards((prev) => prev.filter((c) => !idSet.has(c.id)));
  };

  const handleBatchRotate = (cardIds: string[]) => {
    const idSet = new Set(cardIds);
    setCards((prev) =>
      prev.map((c) =>
        idSet.has(c.id)
          ? {
              ...c,
              rotation: ((c.rotation || 0) + 90) % 360,
            }
          : c
      )
    );
  };

  const handleBatchQuantity = (cardIds: string[], quantity: number) => {
    const idSet = new Set(cardIds);
    setCards((prev) =>
      prev.map((c) =>
        idSet.has(c.id)
          ? {
              ...c,
              quantity,
            }
          : c
      )
    );
  };

  const handleReorderCards = (newCards: CardItem[]) => {
    setCards(newCards);
  };

  // Crop Handlers
  const handleSaveCrop = (
    cardId: string,
    cropBox: CropBox,
    cropMode: 'none' | 'auto' | 'manual',
    applyToAll = false
  ) => {
    if (applyToAll) {
      setCards((prev) =>
        prev.map((c) => ({
          ...c,
          cropBox,
          cropMode,
        }))
      );
    } else {
      setCards((prev) =>
        prev.map((c) => (c.id === cardId ? { ...c, cropBox, cropMode } : c))
      );
    }
  };

  // Batch Auto-Crop all cards
  const handleAutoCropAll = async () => {
    if (cards.length === 0) return;
    const total = cards.length;
    setProgress({
      active: true,
      title: 'Recortando cartas automaticamente...',
      current: 0,
      total,
      message: 'Analisando limites e removendo margens externas...',
    });

    const updatedCards: CardItem[] = [];

    for (let i = 0; i < total; i++) {
      const card = cards[i];
      setProgress({
        active: true,
        title: 'Recortando cartas...',
        current: i + 1,
        total,
        message: `${card.name} (${i + 1}/${total})`,
      });

      try {
        const detected = await autoDetectCardBounds(card.originalUrl, {
          strategy: settings.autoCropStrategy || 'smart-card',
          targetAspectRatio: settings.cardWidthMm / settings.cardHeightMm,
        });
        updatedCards.push({
          ...card,
          cropBox: detected,
          cropMode: 'auto',
        });
      } catch (err) {
        updatedCards.push(card);
      }

      if (i % 2 === 0) await new Promise((r) => setTimeout(r, 0));
    }

    setCards(updatedCards);
    setProgress({ active: false, title: '', current: 0, total: 100 });
  };

  // Mount Sheets & Switch to Preview Tab
  const handleMountSheets = () => {
    setCustomPagesOverride(null);
    setActiveTab('preview');
  };

  // Generate 300 DPI Physical PDF
  const handleGeneratePdf = async () => {
    if (cards.length === 0) {
      toast.warning('Nenhuma carta adicionada', {
        description: 'Adicione ao menos uma carta antes de gerar o PDF.',
      });
      return;
    }
    if (effectiveImposition.pages.length === 0) {
      toast.warning('Nenhuma folha gerada', {
        description: 'Verifique as configurações de margem e papel.',
      });
      return;
    }

    setIsGeneratingPdf(true);
    const pages = effectiveImposition.pages;
    const totalPages = pages.length;

    const dpi = settings.exportDpi || 300;
    const hasVectors = settings.preservePdfVectors && cards.some((c) => c.isVector);

    setProgress({
      active: true,
      title: `Gerando PDF para impressão (${dpi} DPI${hasVectors ? ' + Vetor' : ''})...`,
      current: 0,
      total: totalPages,
      message: 'Compondo cartas, otimizando resolução e gerando marcas de corte vetoriais...',
    });

    try {
      const cardsMap = new Map<string, CardItem>();
      for (const c of cards) {
        cardsMap.set(c.id, c);
      }

      const pdfBlob = await generatePrintPdf(
        pages,
        cardsMap,
        settings,
        (current, total, msg) => {
          setProgress({
            active: true,
            title: `Gerando PDF (${dpi} DPI)...`,
            current,
            total,
            message: msg,
          });
        }
      );

      const filename = `CARD_CUTTER_Folhas_${settings.paperSize}_${settings.cardWidthMm}x${settings.cardHeightMm}mm_${dpi}DPI.pdf`;
      downloadBlob(pdfBlob, filename);
    } catch (err: any) {
      toast.danger('Erro ao gerar PDF', { description: String(err.message || err) });
    } finally {
      setIsGeneratingPdf(false);
      setProgress({ active: false, title: '', current: 0, total: 100 });
    }
  };

  // Load sample deck for rapid testing
  const handleLoadSample = async () => {
    setProgress({
      active: true,
      title: 'Gerando Deck de Teste (9 Cartas)...',
      current: 0,
      total: 9,
      message: 'Criando ilustrações e atributos das cartas...',
    });
    try {
      const sampleCards = await generateSampleCards();
      setCards(sampleCards);
    } catch (err: any) {
      toast.danger('Erro ao gerar cartas de teste', { description: String(err.message || err) });
    } finally {
      setProgress({ active: false, title: '', current: 0, total: 100 });
    }
  };

  // Manual swap of placement contents on a sheet (keeps slot geometry intact and syncs paired duplex page)
  const handleSwapPlacements = (pageIndex: number, indexA: number, indexB: number) => {
    const currentPages = [...effectiveImposition.pages];
    const page = currentPages[pageIndex];
    if (!page || !page.placements[indexA] || !page.placements[indexB]) return;

    const placements = [...page.placements];
    const slotA = { ...placements[indexA] };
    const slotB = { ...placements[indexB] };

    placements[indexA] = {
      ...slotA,
      cardId: slotB.cardId,
      instanceIndex: slotB.instanceIndex,
    };
    placements[indexB] = {
      ...slotB,
      cardId: slotA.cardId,
      instanceIndex: slotA.instanceIndex,
    };

    currentPages[pageIndex] = {
      ...page,
      placements,
    };

    // Synchronize the paired front/back sheet if in duplex mode
    if (settings.duplexMode) {
      const pairedPageIndex = page.isBackPage ? pageIndex - 1 : pageIndex + 1;
      const pairedPage = currentPages[pairedPageIndex];
      if (pairedPage && pairedPage.placements[indexA] && pairedPage.placements[indexB]) {
        const pairedPlacements = [...pairedPage.placements];
        const pSlotA = { ...pairedPlacements[indexA] };
        const pSlotB = { ...pairedPlacements[indexB] };

        pairedPlacements[indexA] = {
          ...pSlotA,
          cardId: pSlotB.cardId,
          instanceIndex: pSlotB.instanceIndex,
        };
        pairedPlacements[indexB] = {
          ...pSlotB,
          cardId: pSlotA.cardId,
          instanceIndex: pSlotA.instanceIndex,
        };

        currentPages[pairedPageIndex] = {
          ...pairedPage,
          placements: pairedPlacements,
        };
      }
    }

    setCustomPagesOverride(currentPages);
  };

  // Restore imported project
  const handleRestoreProject = (importedCards: CardItem[], importedSettings: SheetSettings) => {
    setCards(importedCards);
    setSettings(importedSettings);
    setCustomPagesOverride(null);
    setProgress({ active: false, title: '', current: 0, total: 100 });
  };

  return (
    <div className="rounded-2xl border border-[#24395E] flex flex-col bg-[#0B1528] text-slate-100 overflow-hidden min-h-[680px]">
      {/* Top Bar */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        cards={cards}
        settings={settings}
        onRestoreProject={handleRestoreProject}
        onLoadSample={handleLoadSample}
        onSetProgress={(current, total, msg) =>
          setProgress({ active: true, title: 'Processando Projeto...', current, total, message: msg })
        }
        totalCardsWithCopies={effectiveImposition.totalCardsWithCopies}
        totalPagesNeeded={effectiveImposition.totalPagesNeeded}
      />

      {/* Mobile Sticky Action Bar: Bottom Sheet Settings + Quick Export */}
      <div className="lg:hidden sticky top-0 z-20 flex items-center justify-between gap-2 px-3 py-2 bg-[#0F1B33]/95 backdrop-blur-md border-b border-[#24395E]">
        <MobileSettingsSheet
          open={mobileSettingsOpen}
          onOpenChange={setMobileSettingsOpen}
          title="Ajustes da Folha & Cartas"
          description="Configure papel, sangria, marcas de corte e frente/verso"
          triggerLabel="Ajustes"
          triggerBadge={settings.paperSize}
          triggerClassName="bg-[#192948] border-[#2C4570] text-slate-100"
        >
          <SettingsPanel
            settings={settings}
            onChangeSettings={setSettings}
            imposition={effectiveImposition}
            cardsCount={cards.length}
            cards={cards}
            onAutoCropAll={handleAutoCropAll}
            onMountSheets={() => {
              setMobileSettingsOpen(false);
              handleMountSheets();
            }}
            onGeneratePdf={() => {
              setMobileSettingsOpen(false);
              handleGeneratePdf();
            }}
            isGeneratingPdf={isGeneratingPdf}
            onOpenDuplexManager={() => {
              setMobileSettingsOpen(false);
              setIsDuplexModalOpen(true);
            }}
          />
        </MobileSettingsSheet>

        <div className="flex items-center gap-1.5">
          {cards.length > 0 && activeTab !== 'preview' && (
            <button
              type="button"
              onClick={handleMountSheets}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-2xl bg-[#192948] border border-[#2C4570] text-xs font-bold text-slate-100"
            >
              <Layers className="w-4 h-4 text-[var(--ac,#9270E8)]" />
              <span>Folhas</span>
            </button>
          )}
          <button
            type="button"
            disabled={cards.length === 0 || isGeneratingPdf}
            onClick={handleGeneratePdf}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl bg-[var(--ac,#9270E8)] disabled:opacity-45 text-xs font-bold text-white shadow-sm"
          >
            <FileDown className="w-4 h-4" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 lg:p-8 space-y-5 sm:space-y-6 min-w-0">
        {/* Tab 1: Cartas & Importação */}
        {activeTab === 'cards' && (
          <div className="space-y-6">
            <UploadArea
              onAddCards={handleAddCards}
              onSetProgress={(current, total, msg) =>
                setProgress({
                  active: true,
                  title: 'Importando e Processando Cartas...',
                  current,
                  total,
                  message: msg,
                })
              }
              onLoadSample={handleLoadSample}
              totalCards={cards.length}
            />

            {cards.length > 0 && (
              <CardGallery
                cards={cards}
                onUpdateCard={handleUpdateCard}
                onDeleteCard={handleDeleteCard}
                onDuplicateCard={handleDuplicateCard}
                onRotateCard={handleRotateCard}
                onOpenCrop={(card) => setEditingCard(card)}
                onBatchDelete={handleBatchDelete}
                onBatchRotate={handleBatchRotate}
                onBatchQuantity={handleBatchQuantity}
                onReorderCards={handleReorderCards}
                onOpenDuplexManager={() => setIsDuplexModalOpen(true)}
              />
            )}
          </div>
        )}

        {/* Tab 2: Configurações Gráficas */}
        {activeTab === 'settings' && (
          <div className="max-w-3xl mx-auto">
            <SettingsPanel
              settings={settings}
              onChangeSettings={setSettings}
              imposition={effectiveImposition}
              cardsCount={cards.length}
              cards={cards}
              onAutoCropAll={handleAutoCropAll}
              onMountSheets={handleMountSheets}
              onGeneratePdf={handleGeneratePdf}
              isGeneratingPdf={isGeneratingPdf}
              onOpenDuplexManager={() => setIsDuplexModalOpen(true)}
            />
          </div>
        )}

        {/* Tab 3: Visualização das Folhas & Impressão (Resizable Split Panels on Desktop) */}
        {activeTab === 'preview' &&
          (isDesktop ? (
            <div className="min-h-[640px] rounded-2xl border border-[#24395E] overflow-hidden bg-[#0E1A30]">
              <Group orientation="horizontal" className="min-h-[640px] w-full">
                <Panel defaultSize="34%" minSize="25%" maxSize="50%" className="overflow-y-auto p-4 max-h-[80dvh]">
                  <SettingsPanel
                    settings={settings}
                    onChangeSettings={setSettings}
                    imposition={effectiveImposition}
                    cardsCount={cards.length}
                    cards={cards}
                    onAutoCropAll={handleAutoCropAll}
                    onMountSheets={handleMountSheets}
                    onGeneratePdf={handleGeneratePdf}
                    isGeneratingPdf={isGeneratingPdf}
                    onOpenDuplexManager={() => setIsDuplexModalOpen(true)}
                  />
                </Panel>
                <Separator
                  className="stalo-resize-handle bg-[#1B2D4E]"
                  aria-label="Redimensionar ajustes e prévia da folha"
                />
                <Panel defaultSize="66%" minSize="45%" className="overflow-y-auto p-4 max-h-[80dvh]">
                  <SheetPreview
                    pages={effectiveImposition.pages}
                    cards={cards}
                    settings={settings}
                    imposition={effectiveImposition}
                    onGeneratePdf={handleGeneratePdf}
                    onResetAutoLayout={() => setCustomPagesOverride(null)}
                    onSwapPlacements={handleSwapPlacements}
                    onRotateCard={handleRotateCard}
                    isGeneratingPdf={isGeneratingPdf}
                    onUpdateSettings={(partial) => setSettings((prev) => ({ ...prev, ...partial }))}
                  />
                </Panel>
              </Group>
            </div>
          ) : (
            <div className="space-y-6">
              <SheetPreview
                pages={effectiveImposition.pages}
                cards={cards}
                settings={settings}
                imposition={effectiveImposition}
                onGeneratePdf={handleGeneratePdf}
                onResetAutoLayout={() => setCustomPagesOverride(null)}
                onSwapPlacements={handleSwapPlacements}
                onRotateCard={handleRotateCard}
                isGeneratingPdf={isGeneratingPdf}
                onUpdateSettings={(partial) => setSettings((prev) => ({ ...prev, ...partial }))}
              />
            </div>
          ))}
      </main>

      {/* Duplex Pairing Manager Modal */}
      <DuplexPairingModal
        isOpen={isDuplexModalOpen}
        onClose={() => setIsDuplexModalOpen(false)}
        cards={cards}
        onUpdateCard={handleUpdateCard}
        onBatchUpdateCards={handleBatchUpdateCards}
        onAddNewCards={handleAddCards}
        commonBackCardId={settings.commonBackCardId}
        onSetCommonBackId={(id) => setSettings((prev) => ({ ...prev, commonBackCardId: id }))}
        cardWidthMm={settings.cardWidthMm}
        cardHeightMm={settings.cardHeightMm}
        backMarginMm={settings.backMarginMm ?? 2}
      />

      {/* Crop Editor Modal */}
      {editingCard && (
        <CropModal
          card={editingCard}
          isOpen={!!editingCard}
          onClose={() => setEditingCard(null)}
          onSaveCrop={handleSaveCrop}
          cardWidthMm={settings.cardWidthMm}
          cardHeightMm={settings.cardHeightMm}
        />
      )}

      {/* Progress Bar Modal */}
      <ProgressBarModal progress={progress} />
    </div>
  );
};

export default CardCutterStudio;
