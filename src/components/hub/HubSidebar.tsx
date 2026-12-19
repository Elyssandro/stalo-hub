import React, { useState } from 'react';
import {
  Clock,
  Cpu,
  FileText,
  FolderArchive,
  Grid,
  LayoutGrid,
  Home,
  Image as ImageIcon,
  Info,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  Settings,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { HubCategoryId, HubSectionId } from '../../types/hub';
import { HUB_TOOLS, resolveEffectiveAvailability } from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubLogo } from './HubLogo';
import { PWAInstallButton } from '../PWAInstallButton';
import { LiquiGlass } from '@liqui-design/glass';
import { StaloButton } from '../ui/StaloGlass';
import { LucideAnimatedWrapper } from '../ui/LucideAnimated';

interface HubSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

interface MenuEntry {
  id: HubSectionId;
  label: string;
  icon: React.ReactNode;
  dividerBefore?: boolean;
  isCategory?: boolean;
}

const MENU_ITEMS: MenuEntry[] = [
  { id: 'inicio', label: 'Início', icon: <Home className="w-[18px] h-[18px] shrink-0" /> },
  { id: 'todas_ferramentas', label: 'Todas as ferramentas', icon: <Grid className="w-[18px] h-[18px] shrink-0" /> },
  { id: 'estudios', label: 'Estúdios', icon: <LayoutGrid className="w-[18px] h-[18px] shrink-0" />, dividerBefore: true, isCategory: true },
  { id: 'pdf_documentos', label: 'PDF e documentos', icon: <FileText className="w-[18px] h-[18px] shrink-0" />, isCategory: true },
  { id: 'grafica_impressao', label: 'Gráfica e impressão', icon: <Printer className="w-[18px] h-[18px] shrink-0" />, isCategory: true },
  { id: 'imagens_design', label: 'Imagens e design', icon: <ImageIcon className="w-[18px] h-[18px] shrink-0" />, isCategory: true },
  { id: 'arquivos', label: 'Arquivos', icon: <FolderArchive className="w-[18px] h-[18px] shrink-0" />, isCategory: true },
  { id: 'utilitarios', label: 'Utilitários', icon: <Wrench className="w-[18px] h-[18px] shrink-0" />, isCategory: true },
  { id: 'analise_producao', label: 'Análise e produção', icon: <Cpu className="w-[18px] h-[18px] shrink-0" />, isCategory: true },
  { id: 'favoritos', label: 'Favoritos', icon: <Star className="w-[18px] h-[18px] shrink-0" />, dividerBefore: true },
  { id: 'historico', label: 'Histórico', icon: <Clock className="w-[18px] h-[18px] shrink-0" /> },
  { id: 'configuracoes', label: 'Configurações', icon: <Settings className="w-[18px] h-[18px] shrink-0" /> },
  { id: 'sobre', label: 'Sobre o STALO HUB', icon: <Info className="w-[18px] h-[18px] shrink-0" /> },
];

export const HubSidebar: React.FC<HubSidebarProps> = ({ mobileOpen, onCloseMobile }) => {
  const {
    activeSection,
    activeTool,
    settings,
    appearanceState,
    updateSettings,
    navigateSection,
    openTool,
    favorites,
    aiApiReady,
    isOnline,
  } = useHub();

  const collapsed = settings.sidebarCollapsed;
  const isGlass = appearanceState.effective !== 'classic';
  const [hoveredItem, setHoveredItem] = useState<HubSectionId | null>(null);

  const getCategoryQuickTools = (catId: HubSectionId) =>
    HUB_TOOLS.filter(
      (t) =>
        t.category === (catId as HubCategoryId) &&
        resolveEffectiveAvailability(t, aiApiReady) === 'disponivel'
    ).slice(0, 3);

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0A162E]/55 backdrop-blur-sm md:hidden"
          onClick={onCloseMobile}
        />
      )}

      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-dvh md:h-auto md:self-stretch shrink-0 flex flex-col pt-safe pb-safe md:pt-0 md:pb-0 ${
          isGlass
            ? 'bg-white/88 dark:bg-[#0F1B33]/92 backdrop-blur-2xl md:bg-transparent md:dark:bg-transparent md:backdrop-blur-none'
            : 'bg-white dark:bg-[#121E36]'
        } sm:md:rounded-l-[30px] lg:md:rounded-l-[34px] transition-[transform,width] duration-200 ease-out ${
          collapsed ? 'md:w-[86px]' : 'md:w-64'
        } w-[min(84vw,300px)] ${mobileOpen ? 'translate-x-0 shadow-2xl md:shadow-none' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Top-left Brand Corner */}
        <div
          className={`flex items-center h-[64px] md:h-[76px] px-4 shrink-0 ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              navigateSection('inicio');
              onCloseMobile();
            }}
            className="flex items-center focus:outline-hidden focus-visible:ring-2 focus-visible:ring-[#9270E8] rounded-xl cursor-pointer"
            title="Ir para Início"
          >
            <HubLogo compact={collapsed} />
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden p-1.5 rounded-xl text-[#5B6D85] hover:text-[#10203A] dark:text-[#9FB4CF] dark:hover:text-white hover:bg-[#DDF2FA] dark:hover:bg-[#192948]"
            aria-label="Fechar menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Colored Baby-Blue / Slate-Blue Vertical Rail (Liqui Glass enhanced) */}
        <div
          className="stalo-glass-rail flex-1 flex flex-col justify-between min-h-0 rounded-tr-[28px] sm:md:rounded-bl-[30px] lg:md:rounded-bl-[34px] bg-gradient-to-b from-[#DDF2FA] via-[#CBEBF8] to-[#BDE8F5] dark:from-[#172745] dark:via-[#162544] dark:to-[#13203B] border-t border-r border-[#B8E3F2]/70 dark:border-[#253B63]/80 p-3 relative transition-all duration-200"
          onMouseLeave={() => setHoveredItem(null)}
        >
          <nav
            className="flex-1 overflow-y-auto md:overflow-visible space-y-1 pr-0.5"
            aria-label="Menu principal"
          >
            {MENU_ITEMS.map((item) => {
              const isActive = !activeTool && activeSection === item.id;
              const isToolInCategory = Boolean(activeTool && activeTool.category === item.id);
              const highlighted = isActive || isToolInCategory;
              const quickTools = item.isCategory ? getCategoryQuickTools(item.id) : [];

              return (
                <React.Fragment key={item.id}>
                  {item.dividerBefore && (
                    <div className="my-2 border-t border-[#8DD4EB]/50 dark:border-[#2A416B]/70" />
                  )}

                  <div
                    className="relative"
                    onMouseEnter={() => {
                      if (collapsed) setHoveredItem(item.id);
                    }}
                    onMouseLeave={() => {
                      if (collapsed && hoveredItem === item.id) setHoveredItem(null);
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        navigateSection(item.id);
                        onCloseMobile();
                      }}
                      title={collapsed ? item.label : undefined}
                      className={`w-full flex items-center gap-3 rounded-2xl text-[13px] font-semibold transition-all duration-150 cursor-pointer relative min-h-[44px] md:min-h-[40px] ${
                        collapsed ? 'justify-center h-11 px-2' : 'px-3 py-2.5 justify-between'
                      } ${
                        highlighted
                          ? isGlass
                            ? 'bg-white/85 dark:bg-[#243B68]/85 backdrop-blur-md text-[#172554] dark:text-white border border-white/85 dark:border-[#8DD4EB]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_8px_20px_-8px_rgba(146,112,232,0.45)]'
                            : 'bg-white dark:bg-[#233760] text-[#172554] dark:text-white shadow-[0_6px_18px_-6px_rgba(146,112,232,0.38)]'
                          : isGlass
                          ? 'text-[#1E3A5F]/90 dark:text-[#CBE3F7] hover:bg-white/55 dark:hover:bg-white/10 hover:text-[#10203A] dark:hover:text-white'
                          : 'text-[#1E3A5F]/85 dark:text-[#CBE3F7] hover:bg-white/60 dark:hover:bg-[#1E3156] hover:text-[#10203A] dark:hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={
                            highlighted
                              ? 'text-[var(--ac,#9270E8)] dark:text-[#A78BFA]'
                              : 'text-[#1E3A5F]/80 dark:text-[#8DD4EB]'
                          }
                        >
                          <LucideAnimatedWrapper
                            active={highlighted}
                            kind={
                              item.id === 'configuracoes'
                                ? 'spin'
                                : item.id === 'favoritos'
                                ? 'sparkle'
                                : item.id === 'grafica_impressao'
                                ? 'pulse'
                                : 'lift'
                            }
                          >
                            {item.icon}
                          </LucideAnimatedWrapper>
                        </span>
                        {!collapsed && (
                          <span className="truncate whitespace-nowrap">{item.label}</span>
                        )}
                      </span>

                      {!collapsed && item.id === 'favoritos' && favorites.length > 0 && (
                        <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded-md bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6D47D8] dark:text-[#EAE1FF]">
                          {favorites.length}
                        </span>
                      )}

                      {collapsed && item.id === 'favoritos' && favorites.length > 0 && (
                        <span className="absolute -top-1 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#9270E8] text-white text-[10px] font-bold font-mono tabular-nums flex items-center justify-center shadow-xs">
                          {favorites.length}
                        </span>
                      )}
                    </button>

                    {/* Floating Popover Card on Collapsed Desktop Hover */}
                    {collapsed && hoveredItem === item.id && (
                      <div className="hidden md:block absolute left-full top-0 pl-2.5 z-50">
                        {isGlass ? (
                          <LiquiGlass
                            radius={18}
                            blur={1.8}
                            frost={0.6}
                            refraction={70}
                            bezel={18}
                            className="w-56 block"
                            contentClassName="p-2.5 space-y-1 bg-[#9270E8]/85 dark:bg-[#231947]/88 text-white"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                navigateSection(item.id);
                                setHoveredItem(null);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                            >
                              <span className="truncate">{item.label}</span>
                              <span className="text-[10px] opacity-90">Abrir</span>
                            </button>

                            {quickTools.length > 0 && (
                              <div className="pt-1 border-t border-white/15 space-y-0.5">
                                {quickTools.map((tool) => (
                                  <button
                                    key={tool.id}
                                    type="button"
                                    onClick={() => {
                                      openTool(tool);
                                      setHoveredItem(null);
                                    }}
                                    className="w-full text-left px-2.5 py-1 rounded-lg hover:bg-white/15 text-[11px] font-medium text-white/95 truncate transition-colors cursor-pointer block"
                                  >
                                    {tool.name}
                                  </button>
                                ))}
                              </div>
                            )}
                          </LiquiGlass>
                        ) : (
                          <div className="w-56 rounded-2xl bg-[#9270E8] dark:bg-[#261D4D] text-white p-2.5 shadow-xl border border-white/20 dark:border-[#9270E8]/40 space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                navigateSection(item.id);
                                setHoveredItem(null);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                            >
                              <span className="truncate">{item.label}</span>
                              <span className="text-[10px] opacity-90">Abrir</span>
                            </button>

                            {quickTools.length > 0 && (
                              <div className="pt-1 border-t border-white/15 space-y-0.5">
                                {quickTools.map((tool) => (
                                  <button
                                    key={tool.id}
                                    type="button"
                                    onClick={() => {
                                      openTool(tool);
                                      setHoveredItem(null);
                                    }}
                                    className="w-full text-left px-2.5 py-1 rounded-lg hover:bg-white/15 text-[11px] font-medium text-white/95 truncate transition-colors cursor-pointer block"
                                  >
                                    {tool.name}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </nav>

          {/* Bottom Accent Control Area */}
          <div className="pt-3 mt-2 border-t border-[#8DD4EB]/50 dark:border-[#2A416B]/70 space-y-2.5 shrink-0">
            {!collapsed && (
              <div>
                <PWAInstallButton />
                <div className="flex items-center justify-between text-[11px] text-[#35547B] dark:text-[#9FB4CF] px-1 pt-2">
                  <span className="truncate font-medium">
                    {isOnline ? 'Local · Offline pronto' : 'Modo offline ativo'}
                  </span>
                  <span className="font-mono tabular-nums opacity-80">1.0</span>
                </div>
              </div>
            )}

            <div className="hidden md:flex justify-center">
              <StaloButton
                variant="primary"
                size="md"
                onClick={() => updateSettings({ sidebarCollapsed: !collapsed })}
                className={collapsed ? 'w-11 h-11 px-0 rounded-2xl' : 'w-full h-10 rounded-2xl'}
                title={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
                icon={
                  collapsed ? (
                    <PanelLeftOpen className="w-[18px] h-[18px]" />
                  ) : (
                    <PanelLeftClose className="w-4 h-4" />
                  )
                }
              >
                {!collapsed && <span className="whitespace-nowrap">Modo compacto</span>}
              </StaloButton>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
