import React, { useState, useRef, useEffect } from 'react';
import { Bell, Menu, Moon, Search, Settings, Sun, X, WifiOff } from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { HubLogo } from './HubLogo';
import { PWAInstallButton } from '../PWAInstallButton';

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

  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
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

  return (
    <header className="sticky top-0 z-30 h-[76px] bg-white/90 dark:bg-[#121E36]/90 backdrop-blur-md px-4 sm:px-6 lg:px-7 flex items-center justify-between gap-3 shrink-0 sm:rounded-tr-[30px] lg:rounded-tr-[34px]">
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

      {/* Right: PWA Install, Real Notifications, Theme Toggle, Settings, Studio Profile */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="hidden lg:block">
          <PWAInstallButton compact />
        </div>

        {notifications.length > 0 && (
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative h-10 w-10 rounded-xl bg-[#EAE1FF] dark:bg-[#9270E8]/20 text-[#6F49D8] dark:text-[#D7C7FF] hover:bg-[#DDD0FF] dark:hover:bg-[#9270E8]/30 flex items-center justify-center transition-colors cursor-pointer"
              title="Notificações do sistema"
              aria-label="Notificações do sistema"
            >
              <Bell className="w-4 h-4" />
              <span className="sr-only">{notifications.length} notificações</span>
            </button>

            {notifOpen && (
              <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] shadow-2xl p-3 space-y-2 z-50">
                <div className="flex items-center justify-between px-1 pb-2 border-b border-[#EBF5FA] dark:border-[#253A5E]">
                  <span className="text-xs font-bold text-[#10203A] dark:text-white">
                    Notificações ({notifications.length})
                  </span>
                </div>
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="p-2.5 rounded-xl bg-[#F4F9FC] dark:bg-[#121E36] border border-[#E2F0F7] dark:border-[#253A5E] flex items-start gap-2.5"
                  >
                    <WifiOff className="w-4 h-4 text-[#9270E8] shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#10203A] dark:text-white">
                        {n.title}
                      </p>
                      <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5 leading-relaxed">
                        {n.message}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => dismissNotification(n.id)}
                      className="text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white p-0.5 cursor-pointer"
                      aria-label="Dispensar notificação"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={toggleTheme}
          className="h-10 px-3 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] hover:border-[#9270E8]/60 text-[#172554] dark:text-[#E2EDF8] flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          title={settings.theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
          aria-label={settings.theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
        >
          {settings.theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-[#8DD4EB]" />
              <span className="hidden sm:inline">Tema claro</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[#9270E8]" />
              <span className="hidden sm:inline">Tema escuro</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigateSection('configuracoes')}
          className={`h-10 w-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
            activeSection === 'configuracoes' && !activeTool
              ? 'border-[#9270E8] bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6F49D8] dark:text-[#EAE1FF]'
              : 'border-[#DCEEF7] dark:border-[#273B61] bg-[#F4F9FC] dark:bg-[#192948] hover:border-[#9270E8]/60 text-[#475D7A] dark:text-[#CBE3F7]'
          }`}
          title="Configurações"
          aria-label="Configurações"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Studio Workspace Badge (mirrors reference top-right profile cleanly without fake auth) */}
        <button
          type="button"
          onClick={() => navigateSection('sobre')}
          className="hidden xl:flex items-center gap-2.5 pl-1.5 pr-3 h-10 rounded-2xl hover:bg-[#F4F9FC] dark:hover:bg-[#192948] transition-colors cursor-pointer"
          title="Sobre o STALO HUB"
        >
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#8DD4EB] to-[#9270E8] text-white text-xs font-extrabold flex items-center justify-center shadow-xs">
            ST
          </div>
          <div className="text-left leading-tight">
            <p className="text-xs font-bold text-[#10203A] dark:text-[#F4F8FC] whitespace-nowrap">
              Estúdio Local
            </p>
            <p className="text-[10px] font-medium text-[#5B6D85] dark:text-[#8DD4EB] whitespace-nowrap">
              {isOnline ? 'Sincronizado' : 'Modo offline'}
            </p>
          </div>
        </button>
      </div>
    </header>
  );
};
