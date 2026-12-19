import React, { useEffect, useMemo, useState } from 'react';
import { Command } from 'cmdk';
import {
  Search,
  Sparkles,
  Sun,
  Moon,
  Stars,
  Maximize2,
  Star,
  Clock,
  Settings,
  X,
  ArrowRight,
  Layers,
  Droplets,
  History,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { HUB_CATEGORIES, HUB_TOOLS } from '../../core/catalog/toolCatalog';
import { HubIcon } from '../hub/HubIcon';
import { triggerCircularThemeTransition } from './PremiumEffects';

const RECENT_SEARCHES_KEY = 'stalo_recent_searches_v1';

const SYNONYM_TAGS: Record<string, string[]> = {
  pdf_juntar: ['unir', 'mesclar', 'merge', 'combinar', 'anexar'],
  pdf_dividir: ['separar', 'split', 'cortar paginas', 'extrair'],
  pdf_comprimir: ['reduzir tamanho', 'diminuir', 'otimizar', 'leve'],
  grafica_gabaritos: ['sangria', 'marca de corte', 'bleed', 'crop marks', 'sra3', 'a5', 'cartao'],
  grafica_livreto: ['apostila', 'revista', 'caderno', 'folheto', 'booklet'],
  grafica_nup: ['montagem na folha', 'imposicao', 'poses', 'a4', 'a3', 'sra3'],
  studio_agenda: ['miolo', 'planner', 'calendario', 'wire-o', '2026', '2027'],
  studio_card_cutter: ['cartas', 'adesivos', 'tags', 'corte', 'frente e verso', 'duplex'],
  studio_baralho: ['cartas', 'deck', 'jogo', 'tarot', 'baralho'],
};

const QUICK_SUGGESTIONS = ['Sangria', 'Juntar PDF', 'Agenda', 'Card Cutter', 'Comprimir', 'CMYK'];

function normalizeSearch(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Intelligent Global Command Palette (Ctrl+K / Cmd+K) with:
 * - Accent-insensitive & print-synonym matching
 * - Recent search chips stored locally
 * - Instant STALO Glass appearance & theme commands
 */
export const CommandPalette: React.FC = () => {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    openTool,
    navigateSection,
    favorites,
    history,
    settings,
    updateSettings,
    activeTool,
    focusMode,
    toggleFocusMode,
  } = useHub();

  const [searchValue, setSearchValue] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 5) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === 'Escape' && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  useEffect(() => {
    if (!commandPaletteOpen) setSearchValue('');
  }, [commandPaletteOpen]);

  const saveRecentSearch = (term: string) => {
    const cleaned = term.trim();
    if (cleaned.length < 2) return;
    setRecentSearches((prev) => {
      const next = [cleaned, ...prev.filter((t) => t.toLowerCase() !== cleaned.toLowerCase())].slice(0, 5);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const favoriteTools = useMemo(
    () => HUB_TOOLS.filter((t) => favorites.includes(t.id)),
    [favorites]
  );

  const recentTools = useMemo(
    () =>
      Array.from(new Set(history.map((h) => h.toolId)))
        .slice(0, 4)
        .map((id) => HUB_TOOLS.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [history]
  );

  if (!commandPaletteOpen) return null;

  const runAction = (fn: () => void, rememberTerm?: string) => {
    if (rememberTerm || searchValue.trim().length >= 2) {
      saveRecentSearch(rememberTerm || searchValue);
    }
    fn();
    setCommandPaletteOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-start justify-center bg-slate-950/60 backdrop-blur-md p-3 sm:p-6 pt-[8vh] sm:pt-[10vh]"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-[26px] border border-white/65 dark:border-[#8DD4EB]/22 bg-white/92 dark:bg-[#0f1b33]/94 backdrop-blur-2xl shadow-[0_28px_80px_-18px_rgba(2,6,23,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <Command
          label="Busca inteligente STALO HUB"
          className="flex flex-col max-h-[78dvh]"
          filter={(value, search) => {
            const normVal = normalizeSearch(value);
            const terms = normalizeSearch(search).split(/\s+/).filter(Boolean);
            if (terms.length === 0) return 1;
            const matched = terms.every((t) => normVal.includes(t));
            if (!matched) return 0;
            return normVal.startsWith(terms[0]) ? 1 : 0.7;
          }}
        >
          <div className="flex items-center gap-3 border-b border-slate-200/80 dark:border-[#24385D] px-4 py-3.5">
            <Search className="w-4 h-4 text-[var(--ac,#9270E8)] shrink-0" />
            <Command.Input
              autoFocus
              value={searchValue}
              onValueChange={setSearchValue}
              placeholder="Buscar ferramentas, sangria, PDF, estúdios ou temas..."
              className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => setSearchValue('')}
                aria-label="Limpar busca"
                className="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-white px-2 py-1 rounded-lg cursor-pointer"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(false)}
              aria-label="Fechar busca"
              className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-[#192948] text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Smart Suggestions & Recent Searches Bar */}
          {!searchValue && (
            <div className="px-4 py-2.5 border-b border-slate-200/60 dark:border-[#24385D]/70 flex flex-wrap items-center gap-1.5">
              {recentSearches.length > 0 && (
                <>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1">
                    <History className="w-3 h-3" />
                    Recentes
                  </span>
                  {recentSearches.map((term) => (
                    <button
                      key={`rec-q-${term}`}
                      type="button"
                      onClick={() => setSearchValue(term)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--ac-soft)] text-[var(--ac,#9270E8)] hover:opacity-85 transition-opacity cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                  <span className="mx-1 text-slate-300 dark:text-slate-700">|</span>
                </>
              )}
              {QUICK_SUGGESTIONS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setSearchValue(chip)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-[#192948] text-slate-700 dark:text-slate-200 hover:border-[var(--ac,#9270E8)] hover:text-[var(--ac,#9270E8)] transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>
          )}

          <Command.List className="overflow-y-auto p-2.5 space-y-3">
            <Command.Empty className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhum resultado encontrado para "{searchValue}". Tente buscar por "PDF", "Sangria", "Agenda" ou "Tema".
            </Command.Empty>

            {/* Quick Actions */}
            <Command.Group
              heading="Ações Rápidas & STALO Glass"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-slate-400"
            >
              {activeTool && (
                <Command.Item
                  value="modo foco tela cheia producao grafica"
                  onSelect={() => runAction(() => toggleFocusMode())}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
                >
                  <span className="flex items-center gap-2.5 font-semibold">
                    <Maximize2 className="w-4 h-4" />
                    {focusMode ? 'Sair do Modo Foco' : 'Ativar Modo Foco de Produção'}
                  </span>
                  <span className="text-[10px] font-bold opacity-70">Workspace</span>
                </Command.Item>
              )}

              <Command.Item
                value="stalo glass liquid glass transparencia shaders"
                onSelect={() =>
                  runAction(() => updateSettings({ appearance: 'liquid', reduceEffects: false }))
                }
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
              >
                <span className="flex items-center gap-2.5 font-semibold">
                  <Droplets className="w-4 h-4 text-[var(--ac,#9270E8)]" />
                  Ativar STALO Glass (Liquid Glass)
                </span>
                {settings.appearance !== 'classic' && <span className="text-[10px] font-bold">Ativo</span>}
              </Command.Item>

              <Command.Item
                value="tema claro light mode"
                onSelect={() =>
                  runAction(() =>
                    triggerCircularThemeTransition(
                      null,
                      () => updateSettings({ theme: 'light' }),
                      settings.reduceEffects
                    )
                  )
                }
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
              >
                <span className="flex items-center gap-2.5 font-semibold">
                  <Sun className="w-4 h-4" />
                  Alternar para Tema Claro
                </span>
                {settings.theme === 'light' && <span className="text-[10px] font-bold">Ativo</span>}
              </Command.Item>

              <Command.Item
                value="tema escuro dark mode"
                onSelect={() =>
                  runAction(() =>
                    triggerCircularThemeTransition(
                      null,
                      () => updateSettings({ theme: 'dark' }),
                      settings.reduceEffects
                    )
                  )
                }
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
              >
                <span className="flex items-center gap-2.5 font-semibold">
                  <Moon className="w-4 h-4" />
                  Alternar para Tema Escuro
                </span>
                {settings.theme === 'dark' && <span className="text-[10px] font-bold">Ativo</span>}
              </Command.Item>

              <Command.Item
                value="tema midnight oled escuro profundo"
                onSelect={() =>
                  runAction(() =>
                    triggerCircularThemeTransition(
                      null,
                      () => updateSettings({ theme: 'midnight' }),
                      settings.reduceEffects
                    )
                  )
                }
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
              >
                <span className="flex items-center gap-2.5 font-semibold">
                  <Stars className="w-4 h-4" />
                  Alternar para Tema Midnight
                </span>
                {settings.theme === 'midnight' && <span className="text-[10px] font-bold">Ativo</span>}
              </Command.Item>

              <Command.Item
                value="configuracoes aparencia cor principal personalizacao"
                onSelect={() => runAction(() => navigateSection('configuracoes'))}
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
              >
                <span className="flex items-center gap-2.5 font-semibold">
                  <Settings className="w-4 h-4" />
                  Abrir Configurações & Aparência
                </span>
                <ArrowRight className="w-3.5 h-3.5 opacity-60" />
              </Command.Item>
            </Command.Group>

            {/* Favorites */}
            {favoriteTools.length > 0 && (
              <Command.Group
                heading="Favoritas"
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-slate-400"
              >
                {favoriteTools.map((tool) => (
                  <Command.Item
                    key={`fav-${tool.id}`}
                    value={`favorito ${tool.name} ${tool.keywords.join(' ')} ${(SYNONYM_TAGS[tool.id] || []).join(' ')}`}
                    onSelect={() => runAction(() => openTool(tool), tool.name)}
                    className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Star className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
                      <span className="font-semibold truncate">{tool.name}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Recent */}
            {recentTools.length > 0 && (
              <Command.Group
                heading="Usadas Recentemente"
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-slate-400"
              >
                {recentTools.map((tool) => (
                  <Command.Item
                    key={`rec-${tool.id}`}
                    value={`recente ${tool.name} ${tool.keywords.join(' ')}`}
                    onSelect={() => runAction(() => openTool(tool), tool.name)}
                    className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-semibold truncate">{tool.name}</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {/* Categories */}
            <Command.Group
              heading="Categorias"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-slate-400"
            >
              {HUB_CATEGORIES.map((cat) => (
                <Command.Item
                  key={cat.id}
                  value={`categoria ${cat.title} ${cat.description}`}
                  onSelect={() => runAction(() => navigateSection(cat.id), cat.shortTitle)}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Layers className="w-4 h-4 opacity-70 shrink-0" />
                    <span className="font-semibold truncate">{cat.title}</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                </Command.Item>
              ))}
            </Command.Group>

            {/* All Tools & Studios */}
            <Command.Group
              heading="Todas as Ferramentas & Estúdios"
              className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pb-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-slate-400"
            >
              {HUB_TOOLS.map((tool) => (
                <Command.Item
                  key={tool.id}
                  value={`${tool.name} ${tool.description} ${tool.keywords.join(' ')} ${(SYNONYM_TAGS[tool.id] || []).join(' ')}`}
                  onSelect={() => runAction(() => openTool(tool), tool.name)}
                  className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 cursor-pointer aria-selected:bg-[var(--ac-soft)] aria-selected:text-[var(--ac,#9270E8)]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#192948] flex items-center justify-center shrink-0">
                      <HubIcon name={tool.iconName} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm truncate flex items-center gap-1.5">
                        {tool.name}
                        {tool.category === 'estudios' && (
                          <Sparkles className="w-3 h-3 text-[var(--ac,#9270E8)] shrink-0" />
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {tool.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 opacity-50 shrink-0" />
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>

          <div className="hidden sm:flex items-center justify-between border-t border-slate-200/70 dark:border-[#24385D] px-4 py-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Busca inteligente sem acentos e por intenção · ↑↓ navegar · Enter abrir</span>
            <span className="font-mono">Ctrl + K</span>
          </div>
        </Command>
      </div>
    </div>
  );
};
