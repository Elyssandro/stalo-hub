import React, { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { HubProvider, useHub } from './context/HubContext';
import { ChristmasProvider } from './components/christmas/ChristmasContext';
import { ChristmasSnow } from './components/christmas/ChristmasSnow';
import { ChristmasLights } from './components/christmas/ChristmasLights';
import { SantaSleigh } from './components/christmas/SantaSleigh';
import { ChristmasAudio } from './components/christmas/ChristmasAudio';
import { ChristmasSettingsPanel } from './components/christmas/ChristmasSettingsPanel';
import { HubSidebar } from './components/hub/HubSidebar';
import { HubHeader } from './components/hub/HubHeader';
import { HubHome } from './components/hub/HubHome';
import { HubCatalogView } from './components/hub/HubCatalogView';
import { HubToolWorkspace } from './components/hub/HubToolWorkspace';
import { HubFavoritesView } from './components/hub/HubFavoritesView';
import { HubHistoryView } from './components/hub/HubHistoryView';
import { HubSettingsView } from './components/hub/HubSettingsView';
import { HubAboutView } from './components/hub/HubAboutView';
import { OfflineBanner, PWAUpdateToast } from './components/PWAStatusBanners';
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
  const { activeSection, activeTool } = useHub();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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

    return <HubAboutView />;
  };

  return (
    <div className="min-h-screen hub-canvas-bg text-[var(--tx)] p-0 sm:p-3 lg:p-5 flex flex-col transition-colors duration-200 relative">
      <ChristmasSnow />
      <ChristmasLights />
      <SantaSleigh />
      <ChristmasAudio />
      <ChristmasSettingsPanel />

      <div className="flex-1 w-full max-w-[1440px] mx-auto bg-white dark:bg-[#121E36] sm:rounded-[30px] lg:rounded-[34px] border border-white/80 dark:border-[#24385D]/80 hub-shell-shadow flex flex-col md:flex-row relative">
        <HubSidebar
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <HubHeader onOpenMobileMenu={() => setMobileMenuOpen(true)} />

          <main className="flex-1 px-4 pb-6 pt-1 sm:px-6 sm:pb-7 lg:px-7 lg:pb-8 w-full">
            <OfflineBanner />
            {renderMainContent()}
          </main>
        </div>
      </div>

      <PWAUpdateToast />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <HubProvider>
        <ChristmasProvider>
          <HubShell />
        </ChristmasProvider>
      </HubProvider>
    </AuthProvider>
  );
}

