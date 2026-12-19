import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Home,
  LayoutGrid,
  Sparkles,
  Star,
  User,
  Clock,
  Settings,
  Shield,
  LogOut,
  LogIn,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { useAuth } from '../../context/AuthContext';
import { HubSectionId } from '../../types/hub';
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerDescription,
} from '../ui/drawer';
import { StaloButton } from '../ui/StaloGlass';
import { LucideAnimatedWrapper } from '../ui/LucideAnimated';

/**
 * Floating Liquid Glass Mobile Bottom Navigation Bar (< md)
 * - 5 primary destinations: Início, Ferramentas, Estúdios, Favoritos, Perfil
 * - Respects iPhone/Android safe-area-inset-bottom
 * - Auto-hides when virtual keyboard is open or Focus Mode is active
 */
export const MobileBottomNav: React.FC = () => {
  const {
    activeSection,
    activeTool,
    navigateSection,
    favorites,
    focusMode,
  } = useHub();
  const { currentUser, userTier, usageStats, openAuthModal, logout } = useAuth();

  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);

  useEffect(() => {
    const isTextField = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      return (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        el.isContentEditable
      );
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (isTextField(e.target) && window.innerWidth < 768) {
        setKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      setTimeout(() => {
        if (!isTextField(document.activeElement)) {
          setKeyboardOpen(false);
        }
      }, 120);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  if (focusMode || keyboardOpen) return null;

  const isTabActive = (section: HubSectionId) => {
    if (section === 'inicio') return !activeTool && activeSection === 'inicio';
    if (section === 'todas_ferramentas') {
      return (
        (!activeTool &&
          (activeSection === 'todas_ferramentas' ||
            activeSection === 'pdf_documentos' ||
            activeSection === 'grafica_impressao' ||
            activeSection === 'imagens_design' ||
            activeSection === 'arquivos' ||
            activeSection === 'utilitarios' ||
            activeSection === 'analise_producao')) ||
        Boolean(activeTool && activeTool.category !== 'estudios')
      );
    }
    if (section === 'estudios') {
      return (
        (!activeTool && activeSection === 'estudios') ||
        Boolean(activeTool && activeTool.category === 'estudios')
      );
    }
    if (section === 'favoritos') return !activeTool && activeSection === 'favoritos';
    return false;
  };

  const navItems: {
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    badge?: number;
    onClick: () => void;
  }[] = [
    {
      id: 'inicio',
      label: 'Início',
      icon: <Home className="w-[19px] h-[19px]" />,
      active: isTabActive('inicio'),
      onClick: () => navigateSection('inicio'),
    },
    {
      id: 'ferramentas',
      label: 'Ferramentas',
      icon: <LayoutGrid className="w-[19px] h-[19px]" />,
      active: isTabActive('todas_ferramentas'),
      onClick: () => navigateSection('todas_ferramentas'),
    },
    {
      id: 'estudios',
      label: 'Estúdios',
      icon: <Sparkles className="w-[19px] h-[19px]" />,
      active: isTabActive('estudios'),
      onClick: () => navigateSection('estudios'),
    },
    {
      id: 'favoritos',
      label: 'Favoritos',
      icon: <Star className="w-[19px] h-[19px]" />,
      active: isTabActive('favoritos'),
      badge: favorites.length > 0 ? favorites.length : undefined,
      onClick: () => navigateSection('favoritos'),
    },
    {
      id: 'perfil',
      label: 'Perfil',
      icon: <User className="w-[19px] h-[19px]" />,
      active:
        profileDrawerOpen ||
        (!activeTool && (activeSection === 'configuracoes' || activeSection === 'historico' || activeSection === 'admin')),
      onClick: () => setProfileDrawerOpen(true),
    },
  ];

  return (
    <>
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 px-2.5 pt-1 pb-[calc(env(safe-area-inset-bottom,0px)+8px)] pointer-events-none"
      >
        <div className="pointer-events-auto mx-auto max-w-md stalo-mobile-nav-glass rounded-[24px] px-1.5 py-1 grid grid-cols-5 items-center gap-0.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[48px] rounded-[18px] px-1 py-1 transition-colors cursor-pointer ${
                item.active
                  ? 'text-[var(--ac,#9270E8)]'
                  : 'text-slate-600 dark:text-slate-400 active:scale-95'
              }`}
            >
              {item.active && (
                <motion.span
                  layoutId="stalo-mobile-nav-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0.5 rounded-[16px] bg-[var(--ac-soft)] border border-[var(--ac,#9270E8)]/20"
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <LucideAnimatedWrapper
                  active={item.active}
                  kind={item.id === 'estudios' || item.id === 'favoritos' ? 'sparkle' : 'lift'}
                >
                  {item.icon}
                </LucideAnimatedWrapper>
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--ac,#9270E8)] text-white text-[9px] font-bold flex items-center justify-center">
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span className="relative z-10 mt-0.5 text-[10px] font-bold leading-none truncate max-w-full">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </nav>

      {/* Mobile Profile & Account Bottom Sheet */}
      <Drawer open={profileDrawerOpen} onOpenChange={setProfileDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-2xl text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm"
                style={{ backgroundColor: currentUser?.avatarColor || 'var(--ac, #9270E8)' }}
              >
                {currentUser ? currentUser.name.substring(0, 2).toUpperCase() : <User className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <DrawerTitle className="truncate">
                  {currentUser ? currentUser.name : 'Visitante STALO HUB'}
                </DrawerTitle>
                <DrawerDescription className="truncate">
                  {currentUser
                    ? currentUser.email || 'Conta ativa'
                    : `${usageStats.operationsToday}/${usageStats.maxOperations} operações hoje`}
                </DrawerDescription>
              </div>
            </div>
          </DrawerHeader>

          <div className="p-4 space-y-2.5 overflow-y-auto">
            {!currentUser ? (
              <div className="grid grid-cols-2 gap-2.5 pb-1">
                <StaloButton
                  variant="primary"
                  size="md"
                  className="w-full min-h-[46px]"
                  icon={<LogIn className="w-4 h-4" />}
                  onClick={() => {
                    setProfileDrawerOpen(false);
                    openAuthModal('login');
                  }}
                >
                  Entrar
                </StaloButton>
                <StaloButton
                  variant="secondary"
                  size="md"
                  className="w-full min-h-[46px]"
                  onClick={() => {
                    setProfileDrawerOpen(false);
                    openAuthModal('register');
                  }}
                >
                  Criar conta
                </StaloButton>
              </div>
            ) : (
              <div className="rounded-2xl bg-slate-100/80 dark:bg-[#192948]/80 px-4 py-3 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300">
                  Uso diário ({userTier === 'admin' ? 'Admin' : userTier === 'unlimited' ? 'Ilimitado' : 'Grátis'})
                </span>
                <span className="font-mono font-bold text-[var(--ac,#9270E8)]">
                  {usageStats.operationsToday}/{usageStats.maxOperations}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setProfileDrawerOpen(false);
                navigateSection('configuracoes');
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-slate-50 dark:bg-[#192948]/70 border border-slate-200/70 dark:border-[#253B63] flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              <Settings className="w-4 h-4 text-[var(--ac,#9270E8)]" />
              <span>Configurações e Aparência</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setProfileDrawerOpen(false);
                navigateSection('historico');
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-slate-50 dark:bg-[#192948]/70 border border-slate-200/70 dark:border-[#253B63] flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-slate-100"
            >
              <Clock className="w-4 h-4 text-[var(--ac,#9270E8)]" />
              <span>Histórico de Operações</span>
            </button>

            {userTier === 'admin' && (
              <button
                type="button"
                onClick={() => {
                  setProfileDrawerOpen(false);
                  navigateSection('admin');
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--ac-soft)] border border-[var(--ac,#9270E8)]/30 flex items-center gap-3 text-sm font-bold text-[var(--ac,#9270E8)]"
              >
                <Shield className="w-4 h-4" />
                <span>Painel Administrativo</span>
              </button>
            )}

            {currentUser && (
              <button
                type="button"
                onClick={() => {
                  setProfileDrawerOpen(false);
                  logout();
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/30 flex items-center gap-3 text-sm font-semibold text-rose-600 dark:text-rose-400"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair da conta</span>
              </button>
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
};
