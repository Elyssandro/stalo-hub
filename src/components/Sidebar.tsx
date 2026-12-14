import React from 'react';
import { 
  Calculator, 
  Layers, 
  Combine, 
  Crop, 
  Grid3X3, 
  CheckSquare, 
  Home, 
  Download, 
  ShieldCheck, 
  X,
  Printer,
  Bookmark,
  Sun,
  Moon,
  Maximize2,
  BookOpen
} from 'lucide-react';
import { ViewMode } from '../types';
import { StaloLogo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  currentView: ViewMode;
  onSelectView: (view: ViewMode) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onDownloadSingleFile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  mobileOpen,
  onCloseMobile,
  onDownloadSingleFile,
}) => {
  const { theme, toggleTheme } = useAuth();

  const navItems: { id: ViewMode; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'inicio', label: 'Início', icon: <Home className="w-4 h-4" /> },
    { id: 'medidas', label: 'Conversor de medidas', icon: <Calculator className="w-4 h-4" /> },
    { id: 'folha', label: 'Páginas por folha (N-Up)', icon: <Layers className="w-4 h-4" /> },
    { id: 'livreto', label: 'Modo Livreto (Grampo Canoa)', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'combinar', label: 'Combinar PDF e imagens', icon: <Combine className="w-4 h-4" /> },
    { id: 'gabaritos', label: 'Gabaritos & Sangria', icon: <Crop className="w-4 h-4" /> },
    { id: 'aproveitamento', label: 'Aproveitamento de folha', icon: <Grid3X3 className="w-4 h-4" /> },
    { id: 'nesting', label: 'Aproveitamento Multi-Arquivos', icon: <Maximize2 className="w-4 h-4" /> },
    { id: 'ferramentas_pdf', label: 'Suíte de Ferramentas PDF', icon: <BookOpen className="w-4 h-4 text-amber-400" />, badge: '34 em 1' },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-xs z-40 md:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Aside Container */}
      <aside
        className={`fixed md:sticky top-0 left-0 z-50 h-screen w-72 bg-[var(--sf)] border-r border-[var(--bd)] flex flex-col justify-between p-4 transition-transform duration-200 ease-in-out ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="flex flex-col gap-4 overflow-y-auto pr-1">
          {/* Top Logo, Theme Toggle & Close Button */}
          <div className="flex items-center justify-between pt-1 px-1">
            <button
              onClick={() => {
                onSelectView('inicio');
                onCloseMobile();
              }}
              className="text-left focus:outline-hidden group"
              title="Ir para o início"
            >
              <StaloLogo className="w-40" />
              <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold text-amber-400 bg-amber-950/40 px-2 py-0.5 rounded-md border border-amber-500/30 w-fit">
                <span>🎄 Edição Natalina</span>
              </div>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                onClick={toggleTheme}
                className="p-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[var(--tx)] border border-[var(--bd)] transition-all"
                title={`Alternar para tema ${theme === 'dark' ? 'claro' : 'escuro'}`}
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4 text-[#0067f4]" />
                )}
              </button>

              <button
                onClick={onCloseMobile}
                className="md:hidden text-[var(--mt)] hover:text-[var(--tx)] p-1.5 rounded-lg border border-[var(--bd)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Nav List */}
          <nav className="flex flex-col gap-1">
            <span className="text-[11px] font-semibold text-[var(--mt)] tracking-wider uppercase px-3 py-1">
              Ferramentas de Pré-Impressão
            </span>
            {navItems.map((item) => {
              const isActive = currentView === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectView(item.id);
                    onCloseMobile();
                  }}
                  className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all text-left ${
                    isActive
                      ? 'bg-[#001b4a] text-white shadow-[inset_3px_0_0_#0067f4] font-semibold'
                      : 'text-[var(--tx)] hover:bg-[var(--sf2)] hover:text-[var(--tx)]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className={isActive ? 'text-[#0067f4]' : 'text-[var(--mt)]'}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        isActive
                          ? 'bg-[#0067f4]/20 text-[#60a5fa] border border-[#0067f4]/40'
                          : 'bg-[var(--sf3)] text-[var(--mt)] border border-[var(--bd)]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: PWA Offline & Status */}
        <div className="flex flex-col gap-2.5 pt-3 border-t border-[var(--bd)]">
          <PWAInstallButton />

          <div className="flex items-center justify-between text-[11px] text-[var(--mt)] px-1">
            <span className="flex items-center gap-1.5 font-medium text-[var(--tx)]">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Online & Offline (PWA)</span>
            </span>
            <span>v2.1</span>
          </div>
        </div>
      </aside>
    </>
  );
};
