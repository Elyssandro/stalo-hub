import React, { useMemo } from 'react';
import {
  Bell,
  Clock,
  Command as CommandIcon,
  Droplets,
  FileText,
  FolderArchive,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Printer,
  Search,
  Settings,
  Shield,
  Sparkles,
  Star,
  Stars,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { useAuth } from '../../context/AuthContext';
import { HUB_TOOLS, getToolById } from '../../core/catalog/toolCatalog';
import { AppearanceMode, ThemeMode } from '../../types/hub';
import { HubLogo } from './HubLogo';
import { PWAInstallButton } from '../PWAInstallButton';
import { AuthModal } from './AuthModal';
import {
  StaloButton,
  StaloDropdown,
  StaloPopover,
  StaloPopoverContent,
  StaloPopoverTrigger,
  StaloProgress,
  StaloSearch,
  useStaloToast,
  type StaloDropdownOption,
} from '../ui/StaloGlass';
import { triggerCircularThemeTransition } from '../ui/PremiumEffects';
import type { GlassSearchLayer } from '../liquid-glass/glass-search';

interface HubHeaderProps {
  onOpenMobileMenu: () => void;
}

const APPEARANCE_LABELS: Record<AppearanceMode, string> = {
  classic: 'Clássico',
  liquid: 'Liquid Glass',
  'liquid-webgl': 'Liquid Glass WebGL2',
};

export const HubHeader: React.FC<HubHeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    activeSection,
    activeTool,
    globalSearch,
    setGlobalSearch,
    navigateSection,
    openTool,
    settings,
    appearanceState,
    updateSettings,
    notifications,
    dismissNotification,
    setCommandPaletteOpen,
  } = useHub();

  const { currentUser, userTier, usageStats, openAuthModal, logout } = useAuth();
  const { toast } = useStaloToast();

  const isGlass = appearanceState.effective !== 'classic';

  const handleSearchChange = (value: string) => {
    setGlobalSearch(value);
    const catalogSections = [
      'todas_ferramentas',
      'estudios',
      'pdf_documentos',
      'grafica_impressao',
      'imagens_design',
      'arquivos',
      'utilitarios',
      'analise_producao',
    ];
    if (value.trim().length > 0 && (activeTool || !catalogSections.includes(activeSection))) {
      navigateSection('todas_ferramentas');
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTool || activeSection === 'inicio') {
      navigateSection('todas_ferramentas');
    }
  };

  const searchLayers = useMemo<GlassSearchLayer[]>(() => {
    const groups: {
      value: string;
      label: string;
      icon: React.ReactNode;
      categories: string[];
    }[] = [
      {
        value: 'estudios',
        label: 'Estúdios',
        icon: <LayoutGrid className="w-3.5 h-3.5" />,
        categories: ['estudios'],
      },
      {
        value: 'pdf',
        label: 'PDF',
        icon: <FileText className="w-3.5 h-3.5" />,
        categories: ['pdf_documentos'],
      },
      {
        value: 'grafica',
        label: 'Gráfica',
        icon: <Printer className="w-3.5 h-3.5" />,
        categories: ['grafica_impressao', 'analise_producao'],
      },
      {
        value: 'imagens',
        label: 'Imagens',
        icon: <ImageIcon className="w-3.5 h-3.5" />,
        categories: ['imagens_design'],
      },
      {
        value: 'arquivos',
        label: 'Arquivos & Util',
        icon: <FolderArchive className="w-3.5 h-3.5" />,
        categories: ['arquivos', 'utilitarios'],
      },
    ];

    return groups.map((g) => ({
      value: g.value,
      label: g.label,
      icon: g.icon,
      items: HUB_TOOLS.filter((t) => g.categories.includes(t.category)).map((tool) => ({
        value: tool.id,
        label: tool.name,
        description: tool.description,
        keywords: tool.keywords,
      })),
    }));
  }, []);

  const setAppearance = (mode: AppearanceMode) => {
    updateSettings({ appearance: mode });
    toast({
      title: `Aparência: ${APPEARANCE_LABELS[mode]}`,
      description:
        mode === 'liquid-webgl' && !appearanceState.capabilities.webgl2
          ? 'WebGL2 indisponível neste dispositivo — fallback automático ativado.'
          : 'Preferência salva localmente no seu navegador.',
      variant: 'info',
    });
  };

  const applyThemeWithReveal = (
    next: ThemeMode,
    e?: React.MouseEvent<HTMLElement> | null
  ) => {
    triggerCircularThemeTransition(
      e ?? null,
      () => updateSettings({ theme: next }),
      settings.reduceEffects
    );
  };

  const cycleTheme = (e: React.MouseEvent<HTMLElement>) => {
    const order: ThemeMode[] = ['dark', 'light', 'midnight'];
    const idx = order.indexOf(settings.theme);
    const next = order[(idx + 1) % order.length];
    applyThemeWithReveal(next, e);
  };

  const appearanceItems: StaloDropdownOption[] = [
    {
      id: 'classic',
      label: 'Clássico',
      icon: <Layers className="w-3.5 h-3.5 text-[#5B6D85] dark:text-[#8DD4EB]" />,
      active: settings.appearance === 'classic',
      onSelect: () => setAppearance('classic'),
    },
    {
      id: 'liquid',
      label: 'Liquid Glass',
      icon: <Droplets className="w-3.5 h-3.5 text-[var(--ac,#9270E8)]" />,
      active: settings.appearance === 'liquid',
      onSelect: () => setAppearance('liquid'),
    },
    {
      id: 'liquid-webgl',
      label: 'Liquid Glass WebGL2',
      icon: <Sparkles className="w-3.5 h-3.5 text-[var(--ac,#9270E8)]" />,
      active: settings.appearance === 'liquid-webgl',
      onSelect: () => setAppearance('liquid-webgl'),
    },
    {
      id: 'theme-light',
      label: 'Tema Claro',
      icon: <Sun className="w-3.5 h-3.5 text-amber-500" />,
      active: settings.theme === 'light',
      separatorBefore: true,
      onSelect: () => applyThemeWithReveal('light'),
    },
    {
      id: 'theme-dark',
      label: 'Tema Escuro',
      icon: <Moon className="w-3.5 h-3.5 text-[var(--ac,#9270E8)]" />,
      active: settings.theme === 'dark',
      onSelect: () => applyThemeWithReveal('dark'),
    },
    {
      id: 'theme-midnight',
      label: 'Tema Midnight',
      icon: <Stars className="w-3.5 h-3.5 text-sky-400" />,
      active: settings.theme === 'midnight',
      onSelect: () => applyThemeWithReveal('midnight'),
    },
    {
      id: 'open-settings',
      label: 'Personalizar Aparência',
      icon: <Settings className="w-3.5 h-3.5 text-[#5B6D85] dark:text-[#9FB4CF]" />,
      separatorBefore: true,
      onSelect: () => navigateSection('configuracoes'),
    },
  ];

  const profileItems: StaloDropdownOption[] = [
    {
      id: 'favs',
      label: 'Favoritos',
      icon: <Star className="w-3.5 h-3.5 text-[#9270E8]" />,
      onSelect: () => navigateSection('favoritos'),
    },
    {
      id: 'history',
      label: 'Histórico de Operações',
      icon: <Clock className="w-3.5 h-3.5 text-[#9270E8]" />,
      onSelect: () => navigateSection('historico'),
    },
    ...(userTier === 'admin'
      ? [
          {
            id: 'admin',
            label: 'Painel Administrativo (/admin)',
            icon: <Shield className="w-3.5 h-3.5 text-[#9270E8]" />,
            onSelect: () => navigateSection('admin' as any),
          },
        ]
      : []),
    {
      id: 'logout',
      label: 'Sair da conta',
      icon: <LogOut className="w-3.5 h-3.5" />,
      destructive: true,
      separatorBefore: true,
      onSelect: () => logout(),
    },
  ];

  const usagePct = Math.min(
    100,
    Math.round((usageStats.operationsToday / Math.max(1, usageStats.maxOperations)) * 100)
  );

  return (
    <header className="stalo-glass-header sticky top-0 z-30 min-h-[56px] sm:h-[74px] pt-safe bg-white/90 dark:bg-[#121E36]/90 backdrop-blur-md px-3 sm:px-6 lg:px-7 flex items-center justify-between gap-2 sm:gap-3 shrink-0 sm:rounded-tr-[30px] lg:rounded-tr-[34px] transition-all duration-200">
      <AuthModal />

      {/* Left: Mobile Menu + Mobile Brand + Desktop Search / Mobile Ctrl+K Trigger */}
      <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden w-10 h-10 rounded-xl bg-[#EEF8FC] dark:bg-[#192948] border border-[#CDE9F6] dark:border-[#2A4068] text-[#172554] dark:text-[#DDF2FA] hover:bg-[#DDF2FA] dark:hover:bg-[#22355C] transition-colors cursor-pointer flex items-center justify-center shrink-0"
          aria-label="Abrir menu lateral"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => navigateSection('inicio')}
          className="md:hidden shrink-0 cursor-pointer"
          aria-label="STALO HUB Início"
        >
          <HubLogo compact />
        </button>

        {/* Desktop Search + Ctrl+K Shortcut */}
        <div className="hidden sm:flex items-center gap-2 flex-1 min-w-0 max-w-xl">
          <div className="flex-1 min-w-0">
            <StaloSearch
              layers={searchLayers}
              query={globalSearch}
              onQueryChange={handleSearchChange}
              onSubmitClassic={handleSearchSubmit}
              onAction={(item) => {
                const found = getToolById(item.value);
                if (found) {
                  setGlobalSearch('');
                  openTool(found);
                }
              }}
            />
          </div>
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="Busca inteligente global (Ctrl + K)"
            aria-label="Abrir busca global Ctrl + K"
            className="hidden lg:inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200/80 dark:border-[#2A4068] bg-white/75 dark:bg-[#192948]/75 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-[var(--ac,#9270E8)] hover:text-[var(--ac,#9270E8)] transition-colors shrink-0 cursor-pointer"
          >
            <CommandIcon className="w-3.5 h-3.5" />
            <span>Ctrl+K</span>
          </button>
        </div>
      </div>

      {/* Right: Mobile Search Trigger, Usage Indicator, Appearance Switcher, Notifications, Theme, Auth/Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          aria-label="Busca rápida"
          title="Busca rápida (Ctrl+K)"
          className="sm:hidden w-10 h-10 rounded-xl flex items-center justify-center bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-[#10203A] dark:text-slate-100 cursor-pointer"
        >
          <Search className="w-4 h-4" />
        </button>
        {/* Daily Usage Indicator with Liqui Design Progress */}
        <div
          className={`hidden md:flex items-center gap-2.5 px-3 py-1.5 rounded-xl text-xs transition-all ${
            isGlass
              ? 'stalo-glass-surface'
              : 'bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61]'
          }`}
        >
          <div className="text-right">
            <span className="font-bold text-[#10203A] dark:text-white font-mono tabular-nums">
              {usageStats.operationsToday}/{usageStats.maxOperations}
            </span>
            <span className="text-[10px] text-[#5B6D85] dark:text-[#9FB4CF] block">
              {userTier === 'visitor' ? 'Visitante' : userTier === 'free' ? 'Plano Grátis' : 'Ilimitado'}
            </span>
          </div>
          <div className="w-12">
            <StaloProgress
              value={usagePct}
              max={100}
              aria-label="Uso diário de operações"
              indicatorClassName={usagePct > 80 ? 'bg-amber-500' : 'bg-[#9270E8]'}
            />
          </div>
        </div>

        <div className="hidden xl:block">
          <PWAInstallButton compact />
        </div>

        {/* Notifications (Liqui Design Popover) */}
        {notifications.length > 0 && (
          <StaloPopover>
            <StaloPopoverTrigger
              className={`relative h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                isGlass
                  ? 'bg-[#EAE1FF]/80 dark:bg-[#9270E8]/25 backdrop-blur-md border border-white/75 dark:border-[#9270E8]/35 text-[#6F49D8] dark:text-[#D7C7FF]'
                  : 'bg-[#EAE1FF] dark:bg-[#9270E8]/20 text-[#6F49D8] dark:text-[#D7C7FF] hover:bg-[#DDD0FF] dark:hover:bg-[#9270E8]/30'
              }`}
              title="Notificações"
              aria-label="Notificações"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#9270E8] text-white text-[10px] font-bold flex items-center justify-center">
                {notifications.length}
              </span>
            </StaloPopoverTrigger>
            <StaloPopoverContent align="end" className="w-[min(calc(100vw-2rem),20rem)] p-3 space-y-2 z-50">
              <div className="flex items-center justify-between px-1 pb-1 border-b border-current/10">
                <span className="text-xs font-extrabold">Notificações</span>
                <span className="text-[10px] opacity-70">{notifications.length} ativa(s)</span>
              </div>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="p-2.5 rounded-xl bg-white/55 dark:bg-[#121E36]/75 border border-white/50 dark:border-white/10 flex items-start gap-2.5"
                >
                  <WifiOff className="w-4 h-4 text-[#9270E8] shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-[#10203A] dark:text-white">{n.title}</p>
                    <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">{n.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissNotification(n.id)}
                    className="p-1 text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white cursor-pointer"
                    aria-label="Dispensar notificação"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </StaloPopoverContent>
          </StaloPopover>
        )}

        {/* Appearance & Theme Dropdown (Liquid Glass Dropdown / Liqui Menu) */}
        <StaloDropdown
          aria-label="Aparência e tema"
          header={
            <div>
              <p className="text-[11px] font-extrabold text-[#10203A] dark:text-white">
                Aparência da Interface
              </p>
              <p className="text-[10px] text-[#5B6D85] dark:text-[#9FB4CF]">
                Ativo: {APPEARANCE_LABELS[appearanceState.effective]}
                {appearanceState.fallbackActive ? ' (fallback)' : ''}
              </p>
            </div>
          }
          items={appearanceItems}
          trigger={
            <span className="inline-flex items-center gap-1.5">
              {appearanceState.effective === 'liquid-webgl' ? (
                <Sparkles className="w-4 h-4 text-[#9270E8] dark:text-[#C4B5FD]" />
              ) : appearanceState.effective === 'liquid' ? (
                <Droplets className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA]" />
              ) : (
                <Layers className="w-4 h-4 text-[#5B6D85] dark:text-[#8DD4EB]" />
              )}
              <span className="hidden lg:inline text-xs font-bold">
                {appearanceState.effective === 'classic'
                  ? 'Clássico'
                  : appearanceState.effective === 'liquid'
                  ? 'Liquid'
                  : 'WebGL2'}
              </span>
            </span>
          }
        />

        {/* Quick Circular-Reveal Theme Toggle (Dark -> Light -> Midnight) */}
        <button
          type="button"
          onClick={cycleTheme}
          aria-label="Alternar tema (Escuro, Claro, Midnight)"
          title={`Tema atual: ${
            settings.theme === 'midnight'
              ? 'Midnight'
              : settings.theme === 'light'
              ? 'Claro'
              : 'Escuro'
          } — clique para alternar`}
          className={`h-10 w-10 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
            isGlass
              ? 'bg-white/70 dark:bg-[#192948]/70 backdrop-blur-md border border-white/80 dark:border-[#8DD4EB]/22 hover:border-[var(--ac,#9270E8)] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
              : 'bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] hover:border-[var(--ac,#9270E8)]'
          }`}
        >
          {settings.theme === 'light' ? (
            <Moon className="w-4 h-4 text-[var(--ac,#9270E8)]" />
          ) : settings.theme === 'midnight' ? (
            <Stars className="w-4 h-4 text-sky-400" />
          ) : (
            <Sun className="w-4 h-4 text-[#8DD4EB]" />
          )}
        </button>

        {/* Auth Buttons or User Avatar Dropdown */}
        {!currentUser ? (
          <div className="flex items-center gap-2">
            <StaloButton
              variant="secondary"
              size="md"
              onClick={() => openAuthModal('login')}
              className="h-10 px-3.5 text-xs font-bold"
            >
              Entrar
            </StaloButton>
            <StaloButton
              variant="primary"
              size="md"
              onClick={() => openAuthModal('register')}
              className="hidden sm:inline-flex h-10 px-4 text-xs font-bold"
            >
              Criar conta grátis
            </StaloButton>
          </div>
        ) : (
          <StaloDropdown
            aria-label="Menu da conta"
            triggerClassName="pl-1.5 pr-3 rounded-2xl"
            header={
              <div>
                <p className="text-xs font-bold text-[#10203A] dark:text-white">{currentUser.name}</p>
                <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                  {currentUser.email || 'Usuário Gratuito'}
                </p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#EAE1FF] dark:bg-[#9270E8]/20 text-[#9270E8] text-[10px] font-bold">
                  {userTier === 'admin'
                    ? 'Administrador'
                    : userTier === 'unlimited'
                    ? 'Plano Ilimitado'
                    : 'Plano Grátis'}
                </span>
              </div>
            }
            items={profileItems}
            trigger={
              <span className="flex items-center gap-2">
                <span
                  className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-xs shrink-0"
                  style={{ backgroundColor: currentUser.avatarColor || '#9270E8' }}
                >
                  {currentUser.name.substring(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline text-xs font-bold text-[#10203A] dark:text-white truncate max-w-[100px]">
                  {currentUser.name}
                </span>
              </span>
            }
          />
        )}
      </div>
    </header>
  );
};
