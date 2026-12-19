import React, { useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { HubProvider, useHub } from './context/HubContext';
import { HubSidebar } from './components/hub/HubSidebar';
import { HubHeader } from './components/hub/HubHeader';
import { HubHome } from './components/hub/HubHome';
import { HubCatalogView } from './components/hub/HubCatalogView';
import { HubToolWorkspace } from './components/hub/HubToolWorkspace';
import { HubFavoritesView } from './components/hub/HubFavoritesView';
import { HubHistoryView } from './components/hub/HubHistoryView';
import { HubSettingsView } from './components/hub/HubSettingsView';
import { AdminDashboardView } from './components/admin/AdminDashboardView';
import { HubAboutView } from './components/hub/HubAboutView';
import { MobileBottomNav } from './components/hub/MobileBottomNav';
import { OfflineBanner, PWAUpdateToast } from './components/PWAStatusBanners';
import { StaloToastProvider, StaloToaster } from './components/ui/StaloGlass';
import { GlassStyles } from './components/liquid-glass/glass-layer';
import { FloatingDock } from './components/ui/PremiumEffects';
import { StaloShaderBackground } from './components/ui/StaloShaderBackground';
import { StaloSplashIntro } from './components/ui/StaloSplashIntro';
import { CommandPalette } from './components/ui/CommandPalette';
import { HUB_TOOLS } from './core/catalog/toolCatalog';
import { HubCategoryId } from './types/hub';

const CATEGORY_SECTIONS: HubCategoryId[] = [
  'estudios',
  'pdf_documentos',
  'grafica_impressao',
  'imagens_design',
  'arquivos',
  'utilitarios',
  'analise_producao',
];

function HubShell() {
  const {
    activeSection,
    activeTool,
    appearanceState,
    settings,
    favorites,
    openTool,
    focusMode,
  } = useHub();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const favoriteTools = useMemo(
    () => HUB_TOOLS.filter((t) => favorites.includes(t.id)),
    [favorites]
  );

  const renderMainContent = () => {
    if (activeTool) {
      return <HubToolWorkspace />;
    }

    if (activeSection === 'inicio') {
      return <HubHome />;
    }

    if (activeSection === 'todas_ferramentas') {
      return <HubCatalogView />;
    }

    if (CATEGORY_SECTIONS.includes(activeSection as HubCategoryId)) {
      return <HubCatalogView lockedCategory={activeSection as HubCategoryId} />;
    }

    if (activeSection === 'favoritos') {
      return <HubFavoritesView />;
    }

    if (activeSection === 'historico') {
      return <HubHistoryView />;
    }

    if (activeSection === 'configuracoes') {
      return <HubSettingsView />;
    }

    if (activeSection === 'admin') {
      return <AdminDashboardView />;
    }

    return <HubAboutView />;
  };

  const viewKey = activeTool ? `tool-${activeTool.id}` : `section-${activeSection}`;
  const isFocusActive = Boolean(focusMode && activeTool);
  const animDuration = settings.reduceEffects
    ? 0
    : Math.max(0.08, 0.22 * ((settings.animationIntensity ?? 85) / 100));

  return (
    <MotionConfig reducedMotion={settings.reduceEffects ? 'always' : 'user'}>
      <div
        className={`min-h-dvh hub-canvas-bg text-[var(--tx)] flex flex-col transition-colors duration-200 relative ${
          isFocusActive ? 'p-0 sm:p-2' : 'p-0 sm:p-3 lg:p-5'
        }`}
      >
        <StaloSplashIntro />
        <StaloShaderBackground />
        {appearanceState.effective === 'liquid-webgl' && !settings.reduceEffects && <GlassStyles />}

        <div
          className={`stalo-shell relative z-10 flex-1 w-full mx-auto bg-white dark:bg-[#121E36] border border-white/80 dark:border-[#24385D]/80 hub-shell-shadow flex flex-col md:flex-row transition-all duration-200 ${
            isFocusActive
              ? 'max-w-full sm:rounded-[20px]'
              : 'max-w-[1440px] sm:rounded-[30px] lg:rounded-[34px]'
          }`}
        >
          {!isFocusActive && (
            <HubSidebar
              mobileOpen={mobileMenuOpen}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          )}

          <div className="flex-1 flex flex-col min-w-0">
            {!isFocusActive && (
              <HubHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />
            )}

            <main
              className={`flex-1 w-full min-w-0 ${
                isFocusActive
                  ? 'px-3 py-3 sm:px-5 sm:py-4'
                  : 'px-3.5 pt-2 pb-24 sm:px-6 sm:pb-8 lg:px-7 lg:pb-16'
              }`}
            >
              <OfflineBanner />
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={viewKey}
                  initial={settings.reduceEffects ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={settings.reduceEffects ? undefined : { opacity: 0, y: -6 }}
                  transition={{ duration: animDuration, ease: [0.22, 1, 0.36, 1] }}
                  className="min-w-0"
                >
                  {renderMainContent()}
                </motion.div>
              </AnimatePresence>
            </main>
          </div>
        </div>

        {/* Desktop Floating Favorites Dock */}
        {!isFocusActive && !activeTool && favoriteTools.length > 0 && (
          <FloatingDock tools={favoriteTools} onOpenTool={openTool} />
        )}

        {/* Mobile Floating Liquid Glass Bottom Nav */}
        <MobileBottomNav />

        {/* Global Ctrl+K Command Palette */}
        <CommandPalette />

        <PWAUpdateToast />
        <StaloToaster />
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <HubProvider>
        <StaloToastProvider>
          <HubShell />
        </StaloToastProvider>
      </HubProvider>
    </AuthProvider>
  );
}
