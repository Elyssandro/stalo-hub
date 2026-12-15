import React, { useState, useRef, useEffect } from 'react';
import { Bell, Menu, Moon, Search, Settings, Sun, X, WifiOff, User, LogOut, Shield, Star, Clock, Sparkles } from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { useAuth } from '../../context/AuthContext';
import { HubLogo } from './HubLogo';
import { PWAInstallButton } from '../PWAInstallButton';
import { AuthModal } from './AuthModal';

interface HubHeaderProps {
  onOpenMobileMenu: () => void;
}

export const HubHeader: React.FC<HubHeaderProps> = ({ onOpenMobileMenu }) => {
  const {
    activeSection,
    activeTool,
    globalSearch,
    setGlobalSearch,
    navigateSection,
    settings,
    updateSettings,
    notifications,
    dismissNotification,
    isOnline,
  } = useHub();

  const { currentUser, userTier, usageStats, openAuthModal, logout } = useAuth();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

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

  const toggleTheme = () => {
    updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const usagePct = Math.min(100, Math.round((usageStats.operationsToday / usageStats.maxOperations) * 100));

  return (
    <header className="sticky top-0 z-30 h-[76px] bg-white/90 dark:bg-[#121E36]/90 backdrop-blur-md px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-3 shrink-0 sm:rounded-tr-[30px] lg:rounded-tr-[34px]">
      <AuthModal />

      {/* Left: Mobile Menu + Mobile Brand + Reference Search Bar with Attached Purple Button */}
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="md:hidden p-2 rounded-xl bg-[#EEF8FC] dark:bg-[#192948] border border-[#CDE9F6] dark:border-[#2A4068] text-[#172554] dark:text-[#DDF2FA] hover:bg-[#DDF2FA] dark:hover:bg-[#22355C] transition-colors cursor-pointer"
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

        <form
          onSubmit={handleSearchSubmit}
          className="flex-1 max-w-xl flex items-center h-11 rounded-2xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] focus-within:border-[#9270E8] dark:focus-within:border-[#A78BFA] overflow-hidden transition-colors shadow-[0_4px_14px_-8px_rgba(15,35,66,0.12)]"
        >
          <input
            type="search"
            value={globalSearch}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Pesquisar ferramentas, PDF, gráfica..."
            aria-label="Pesquisar ferramentas no STALO HUB"
            className="flex-1 h-full pl-4 pr-2 bg-transparent text-xs sm:text-sm text-[#10203A] dark:text-[#F4F8FC] placeholder:text-[#7E92AA] dark:placeholder:text-[#7E94B3] focus:outline-hidden min-w-0"
          />
          {globalSearch && (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              className="p-1.5 mr-1 text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white cursor-pointer"
              aria-label="Limpar busca"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="submit"
            className="h-full px-4 bg-[#9270E8] hover:bg-[#7F5CE0] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Buscar no catálogo"
            aria-label="Buscar no catálogo"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Right: Usage Indicator, Auth Actions, Notifications, Theme, Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Daily Usage Indicator (iLovePDF Style) */}
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-xs">
          <div className="text-right">
            <span className="font-bold text-[#10203A] dark:text-white">
              {usageStats.operationsToday}/{usageStats.maxOperations}
            </span>
            <span className="text-[10px] text-[#5B6D85] dark:text-[#9FB4CF] block">
              {userTier === 'visitor' ? 'Visitante' : userTier === 'free' ? 'Plano Grátis' : 'Ilimitado'}
            </span>
          </div>
          <div className="w-12 h-2 rounded-full bg-[#EAE1FF] dark:bg-[#233760] overflow-hidden">
            <div
              className={`h-full rounded-full ${usagePct > 80 ? 'bg-amber-500' : 'bg-[#9270E8]'}`}
              style={{ width: `${usagePct}%` }}
            />
          </div>
        </div>

        <div className="hidden lg:block">
          <PWAInstallButton compact />
        </div>

        {notifications.length > 0 && (
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative h-10 w-10 rounded-xl bg-[#EAE1FF] dark:bg-[#9270E8]/20 text-[#6F49D8] dark:text-[#D7C7FF] hover:bg-[#DDD0FF] dark:hover:bg-[#9270E8]/30 flex items-center justify-center transition-colors cursor-pointer"
              title="Notificações"
            >
              <Bell className="w-4 h-4" />
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] shadow-2xl p-3 space-y-2 z-50">
                {notifications.map((n) => (
                  <div key={n.id} className="p-2.5 rounded-xl bg-[#F4F9FC] dark:bg-[#121E36] border flex items-start gap-2.5">
                    <WifiOff className="w-4 h-4 text-[#9270E8] shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#10203A] dark:text-white">{n.title}</p>
                      <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">{n.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="h-10 px-3 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-[#172554] dark:text-[#E2EDF8] flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
        >
          {settings.theme === 'dark' ? <Sun className="w-4 h-4 text-[#8DD4EB]" /> : <Moon className="w-4 h-4 text-[#9270E8]" />}
        </button>

        {/* Auth Buttons or User Avatar Dropdown */}
        {!currentUser ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-3.5 h-10 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] hover:border-[#9270E8] text-[#10203A] dark:text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('register')}
              className="px-4 h-10 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white text-xs font-bold shadow-md transition-colors cursor-pointer whitespace-nowrap"
            >
              Criar conta grátis
            </button>
          </div>
        ) : (
          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((o) => !o)}
              className="flex items-center gap-2 pl-1.5 pr-3 h-10 rounded-2xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] hover:border-[#9270E8] transition-colors cursor-pointer"
            >
              <div
                className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-xs"
                style={{ backgroundColor: currentUser.avatarColor || '#9270E8' }}
              >
                {currentUser.name.substring(0, 2).toUpperCase()}
              </div>
              <span className="text-xs font-bold text-[#10203A] dark:text-white truncate max-w-[100px]">
                {currentUser.name}
              </span>
            </button>

            {profileOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] shadow-2xl p-2 space-y-1 z-50">
                <div className="p-3 border-b border-gray-100 dark:border-gray-800">
                  <p className="text-xs font-bold text-[#10203A] dark:text-white">{currentUser.name}</p>
                  <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">{currentUser.email || 'Usuário Gratuito'}</p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#EAE1FF] dark:bg-[#9270E8]/20 text-[#9270E8] text-[10px] font-bold">
                    {userTier === 'admin' ? 'Administrador' : userTier === 'unlimited' ? 'Plano Ilimitado' : 'Plano Grátis'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    navigateSection('favoritos');
                    setProfileOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#10203A] dark:text-white hover:bg-[#F4F9FC] dark:hover:bg-[#121E36] flex items-center gap-2 cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 text-[#9270E8]" />
                  <span>Favoritos</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigateSection('historico');
                    setProfileOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#10203A] dark:text-white hover:bg-[#F4F9FC] dark:hover:bg-[#121E36] flex items-center gap-2 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-[#9270E8]" />
                  <span>Histórico de Operações</span>
                </button>

                {(userTier === 'admin' || currentUser.email === 'admin@stalohub.com') && (
                  <button
                    type="button"
                    onClick={() => {
                      navigateSection('admin' as any);
                      setProfileOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-[#C41E3A] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Painel Administrativo (/admin)</span>
                  </button>
                )}

                <div className="pt-1 border-t border-gray-100 dark:border-gray-800">
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setProfileOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sair da conta</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
};
