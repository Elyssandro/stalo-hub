import React, { useEffect } from 'react';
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
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { HUB_CATEGORIES, HUB_TOOLS } from '../../core/catalog/toolCatalog';
import { HubIcon } from '../hub/HubIcon';
import { triggerCircularThemeTransition } from './PremiumEffects';

/**
 * Global intelligent Command Palette (Ctrl+K / Cmd+K) powered by cmdk.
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

  if (!commandPaletteOpen) return null;

  const favoriteTools = HUB_TOOLS.filter((t) => favorites.includes(t.id));
  const recentTools = Array.from(new Set(history.map((h) => h.toolId)))
    .slice(0, 4)
    .map((id) => HUB_TOOLS.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const runAction = (fn: () => void) => {
    fn();
    setCommandPaletteOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-start justify-center bg-slate-950/60 backdrop-blur-md p-3 sm:p-6 pt-[10vh]"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-[26px] border border-white/60 dark:border-[#2A426E] bg-white/95 dark:bg-[#101C33]/96 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command label="Busca global STALO HUB" className="flex flex-col max-h-[75dvh]">
          <div className="flex items-center gap-3 border-b border-slate-200/80 dark:border-[#24385D] px-4 py-3.5">
            <Search className="w-4 h-4 text-[var(--ac,#9270E8)] shrink-0" />
            <Command.Input
              autoFocus
              placeholder="Buscar ferramentas, estúdios, categorias ou ações..."
              className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 outline-none"
            />
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(false)}
              aria-label="Fechar busca"
              className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-100 dark:bg-[#192948] text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <Command.List className="overflow-y-auto p-2.5 space-y-3">
            <Command.Empty className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhum resultado encontrado para sua busca.
            </Command.Empty>

            {/* Quick Actions */}
            <Command.Group
              heading="Ações Rápidas & Aparência"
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
                    value={`favorito ${tool.name} ${tool.keywords.join(' ')}`}
                    onSelect={() => runAction(() => openTool(tool))}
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
                    onSelect={() => runAction(() => openTool(tool))}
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
                  onSelect={() => runAction(() => navigateSection(cat.id))}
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
                  value={`${tool.name} ${tool.description} ${tool.keywords.join(' ')}`}
                  onSelect={() => runAction(() => openTool(tool))}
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

          <div className="hidden sm:flex items-center justify-between border-t border-slate-200/70 dark:border-[#24385D] px-4 py-2 text-[11px] text-slate-400">
            <span>Use as setas ↑↓ para navegar e Enter para abrir</span>
            <span className="font-mono">Ctrl + K</span>
          </div>
        </Command>
      </div>
    </div>
  );
};
