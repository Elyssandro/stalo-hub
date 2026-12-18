import React, { useRef } from 'react';
import { Download, FolderOpen, Play, RefreshCw, Sparkles, Layers } from 'lucide-react';
import { CardItem, SheetSettings } from '../types/card';
import { exportProjectBundle, importProjectBundle } from '../utils/projectStorage';
import { toast } from '../../../components/liqui/toast';

interface HeaderProps {
  activeTab: 'cards' | 'settings' | 'preview';
  setActiveTab: (tab: 'cards' | 'settings' | 'preview') => void;
  cards: CardItem[];
  settings: SheetSettings;
  onRestoreProject: (cards: CardItem[], settings: SheetSettings) => void;
  onLoadSample: () => void;
  onSetProgress: (current: number, total: number, msg: string) => void;
  totalCardsWithCopies: number;
  totalPagesNeeded: number;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  cards,
  settings,
  onRestoreProject,
  onLoadSample,
  onSetProgress,
  totalCardsWithCopies,
  totalPagesNeeded,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportProject = async () => {
    if (cards.length === 0) {
      toast.warning('Nenhuma carta', { description: 'Adicione pelo menos uma carta antes de salvar o projeto.' });
      return;
    }
    try {
      await exportProjectBundle(cards, settings, onSetProgress);
    } catch (err: any) {
      toast.error('Erro ao salvar projeto', { description: String(err.message || err) });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await importProjectBundle(file, onSetProgress);
      onRestoreProject(res.cards, res.settings);
    } catch (err: any) {
      toast.error('Erro ao abrir projeto', { description: String(err.message || err) });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <header className="bg-[#121E36] border-b border-[#24395E] px-3 sm:px-4 lg:px-8 py-3">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        {/* Zone 1: Brand title */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#9270E8]/20 border border-[#9270E8]/40 flex items-center justify-center text-[#A78BFA] shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-white flex items-center gap-2">
              <span>CARD CUTTER</span>
              <span className="hidden sm:inline-block text-xs font-normal text-[#8DD4EB] bg-[#8DD4EB]/10 px-2 py-0.5 rounded border border-[#8DD4EB]/25">
                Gráfica & Impressão
              </span>
            </h1>
          </div>
        </div>

        {/* Zone 2: Navigation Tabs */}
        <nav className="order-3 sm:order-2 w-full sm:w-auto flex items-center gap-1 p-1 bg-[#0B1528] rounded-xl border border-[#24395E] text-xs font-medium overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('cards')}
            className={`flex-1 sm:flex-initial shrink-0 px-3 py-2 sm:py-1.5 rounded-lg transition-colors ${
              activeTab === 'cards'
                ? 'bg-[#9270E8] text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            1. Cartas ({cards.length})
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`flex-1 sm:flex-initial shrink-0 px-3 py-2 sm:py-1.5 rounded-lg transition-colors ${
              activeTab === 'settings'
                ? 'bg-[#9270E8] text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            2. Ajustes
          </button>
          <button
            onClick={() => setActiveTab('preview')}
            className={`flex-1 sm:flex-initial shrink-0 px-3 py-2 sm:py-1.5 rounded-lg transition-colors ${
              activeTab === 'preview'
                ? 'bg-[#9270E8] text-white shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            3. Folhas ({totalPagesNeeded})
          </button>
        </nav>

        {/* Zone 3: Primary Actions */}
        <div className="flex items-center gap-2">
          {cards.length === 0 && (
            <button
              onClick={onLoadSample}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#DDD6FE] bg-[#9270E8]/20 hover:bg-[#9270E8]/30 border border-[#9270E8]/40 rounded-lg transition-colors"
              title="Carregar 9 cartas de exemplo com categorias e artes variadas"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Deck de Teste</span>
            </button>
          )}

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-neutral-300 bg-[#192948] hover:bg-[#22355B] hover:text-white rounded-lg border border-[#2A4068] transition-colors"
            title="Abrir arquivo de projeto .cardcutter"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Abrir Projeto</span>
          </button>

          <button
            onClick={handleExportProject}
            disabled={cards.length === 0}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-neutral-300 bg-[#192948] hover:bg-[#22355B] hover:text-white disabled:opacity-40 disabled:pointer-events-none rounded-lg border border-[#2A4068] transition-colors"
            title="Salvar projeto completo em arquivo .cardcutter"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Salvar Projeto</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".cardcutter,.zip"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>
    </header>
  );
};
