import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  HubHistoryEntry,
  HubNotification,
  HubSectionId,
  HubSessionArtifact,
  HubSettings,
  HubToolDefinition,
} from '../types/hub';
import {
  clearAllHubStorage,
  clearHubHistoryStorage,
  DEFAULT_HUB_SETTINGS,
  hydrateHubStateFromIndexedDb,
  loadInitialHubStateSync,
  measureLocalStorageUsage,
  PersistedHubState,
  persistFavorites,
  persistHistory,
  persistSettings,
} from '../core/database/localStore';
import { getToolById, HUB_TOOLS, resolveEffectiveAvailability } from '../core/catalog/toolCatalog';
import { ResolvedAppearance, resolveEffectiveAppearance } from '../lib/appearanceSupport';
import { useAuth } from './AuthContext';
import { toast } from '../components/liqui/toast';

function hexToRgbChannels(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return { r: 146, g: 112, b: 232 };
  }
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

function lightenHex(hex: string, amount = 28): string {
  const { r, g, b } = hexToRgbChannels(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const nr = clamp(r + amount);
  const ng = clamp(g + amount);
  const nb = clamp(b + amount);
  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

interface HubContextValue {
  activeSection: HubSectionId;
  activeTool: HubToolDefinition | null;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  favorites: string[];
  history: HubHistoryEntry[];
  settings: HubSettings;
  appearanceState: ResolvedAppearance;
  totalFilesProcessed: number;
  isOnline: boolean;
  aiApiReady: boolean;
  notifications: HubNotification[];
  storageStats: { usedBytes: number; quotaBytes: number | null };
  sessionArtifacts: HubSessionArtifact[];
  focusMode: boolean;
  setFocusMode: (enabled: boolean) => void;
  toggleFocusMode: () => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  navigateSection: (section: HubSectionId) => void;
  openTool: (toolOrId: HubToolDefinition | string) => void;
  closeTool: () => void;
  toggleFavorite: (toolId: string) => void;
  reorderFavorites: (nextOrder: string[]) => void;
  isFavorite: (toolId: string) => boolean;
  recordToolActivity: (toolId: string, filesCount?: number, status?: 'sucesso' | 'aberto' | 'erro', detail?: string) => void;
  registerSessionArtifact: (artifact: {
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    toolId: string;
    blob: Blob;
  }) => HubSessionArtifact;
  removeSessionArtifact: (id: string) => void;
  clearSessionArtifacts: () => void;
  clearHistory: () => Promise<void>;
  clearAllLocalData: () => Promise<void>;
  updateSettings: (patch: Partial<HubSettings>) => void;
  resetSettings: () => void;
  dismissNotification: (id: string) => void;
  refreshStorageStats: () => Promise<void>;
}

const HubContext = createContext<HubContextValue | undefined>(undefined);

const VALID_SECTIONS: HubSectionId[] = [
  'inicio',
  'todas_ferramentas',
  'estudios',
  'pdf_documentos',
  'grafica_impressao',
  'imagens_design',
  'arquivos',
  'utilitarios',
  'analise_producao',
  'favoritos',
  'historico',
  'configuracoes',
  'sobre',
];

const LEGACY_VIEW_TO_TOOL_ID: Record<string, string> = {
  medidas: 'grafica_medidas',
  folha: 'grafica_nup',
  livreto: 'grafica_livreto',
  combinar: 'grafica_combinar',
  gabaritos: 'grafica_gabaritos',
  aproveitamento: 'grafica_aproveitamento',
  nesting: 'grafica_nesting',
};

export const HubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { setThemeMode, recordOperation, checkOperationLimit, usageStats, userTier } = useAuth();
  const initialSync = useMemo<PersistedHubState>(() => loadInitialHubStateSync(), []);

  const [activeSection, setActiveSection] = useState<HubSectionId>('inicio');
  const [activeTool, setActiveTool] = useState<HubToolDefinition | null>(null);
  const [globalSearch, setGlobalSearch] = useState<string>('');

  const [favorites, setFavorites] = useState<string[]>(initialSync.favorites);
  const [history, setHistory] = useState<HubHistoryEntry[]>(initialSync.history);
  const [settings, setSettings] = useState<HubSettings>(initialSync.settings);
  const [totalFilesProcessed, setTotalFilesProcessed] = useState<number>(initialSync.totalFilesProcessed);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const aiApiReady = false;
  const [dismissedNotifIds, setDismissedNotifIds] = useState<string[]>([]);
  const [storageStats, setStorageStats] = useState<{ usedBytes: number; quotaBytes: number | null }>({
    usedBytes: 0,
    quotaBytes: null,
  });
  const [sessionArtifacts, setSessionArtifacts] = useState<HubSessionArtifact[]>([]);
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);

  const toggleFocusMode = useCallback(() => {
    setFocusMode((prev) => !prev);
  }, []);

  const refreshStorageStats = useCallback(async () => {
    const stats = await measureLocalStorageUsage();
    setStorageStats(stats);
  }, []);

  // Hydrate from IndexedDB on mount
  useEffect(() => {
    let active = true;
    hydrateHubStateFromIndexedDb().then((hydrated) => {
      if (!active) return;
      if (hydrated.favorites && hydrated.favorites.length > 0 && initialSync.favorites.length === 0) {
        setFavorites(hydrated.favorites);
      }
      if (hydrated.history && hydrated.history.length > 0 && initialSync.history.length === 0) {
        setHistory(hydrated.history);
      }
      if (typeof hydrated.totalFilesProcessed === 'number' && initialSync.totalFilesProcessed === 0) {
        setTotalFilesProcessed(hydrated.totalFilesProcessed);
      }
    });
    refreshStorageStats();
    return () => {
      active = false;
    };
  }, [initialSync, refreshStorageStats]);

  const appearanceState = useMemo<ResolvedAppearance>(
    () => resolveEffectiveAppearance(settings.appearance || 'liquid', Boolean(settings.reduceEffects)),
    [settings.appearance, settings.reduceEffects]
  );

  // Sync theme, appearance, accent color, animation scale, and reduce-effects on documentElement
  useEffect(() => {
    const root = document.documentElement;
    const isLight = settings.theme === 'light';
    const isMidnight = settings.theme === 'midnight';
    const accent = settings.accentColor || '#9270E8';
    const { r, g, b } = hexToRgbChannels(accent);
    const accentLight = lightenHex(accent, 24);
    const animScale = settings.reduceEffects
      ? 0
      : Math.max(0, Math.min(1.5, (settings.animationIntensity ?? 85) / 100));

    root.setAttribute('data-theme', settings.theme);
    root.setAttribute('data-appearance', appearanceState.effective);
    root.setAttribute('data-appearance-requested', appearanceState.requested);
    root.setAttribute('data-reduce-effects', settings.reduceEffects ? 'true' : 'false');
    root.setAttribute(
      'data-low-power',
      appearanceState.capabilities.isLowPowerOrSoftware || appearanceState.capabilities.reducedMotion
        ? 'true'
        : 'false'
    );

    root.style.setProperty(
      '--stalo-glass-intensity',
      String(settings.reduceEffects ? 0 : Math.max(0.2, Math.min(1, (settings.glassIntensity ?? 75) / 100)))
    );
    root.style.setProperty('--stalo-anim-scale', String(animScale));
    root.style.setProperty('--ac', accent);
    root.style.setProperty('--ac2', accentLight);
    root.style.setProperty('--ac-violet', accentLight);
    root.style.setProperty('--ac-rgb', `${r}, ${g}, ${b}`);
    root.style.setProperty('--ac-soft', isLight ? `rgba(${r}, ${g}, ${b}, 0.14)` : `rgba(${r}, ${g}, ${b}, 0.2)`);
    root.style.setProperty('--lq-accent', accent);

    // Midnight inherits Tailwind dark: utilities while applying deeper obsidian tokens via [data-theme="midnight"]
    root.classList.toggle('dark', !isLight);
    root.classList.toggle('light', isLight);
    root.classList.toggle('midnight', isMidnight);

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', isMidnight ? '#04060d' : isLight ? '#ddf2fa' : accent);
    }

    setThemeMode(isLight ? 'light' : 'dark');
  }, [
    settings.theme,
    settings.glassIntensity,
    settings.accentColor,
    settings.animationIntensity,
    settings.reduceEffects,
    appearanceState.effective,
    appearanceState.requested,
    setThemeMode,
  ]);

  // Monitor online/offline state (100% static/local hub)
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Hash navigation sync
  useEffect(() => {
    const applyHash = () => {
      const raw = window.location.hash.replace(/^#/, '').trim();
      if (!raw) {
        setActiveSection('inicio');
        setActiveTool(null);
        return;
      }
      const [head, param] = raw.split('/');
      if (head === 'tool' && param) {
        const found = getToolById(param);
        if (found) {
          setActiveTool(found);
          setActiveSection(found.category);
          return;
        }
      }
      if (LEGACY_VIEW_TO_TOOL_ID[head]) {
        const found = getToolById(LEGACY_VIEW_TO_TOOL_ID[head]);
        if (found) {
          setActiveTool(found);
          setActiveSection(found.category);
          return;
        }
      }
      if (head === 'ferramentas_pdf' && param) {
        const found = HUB_TOOLS.find((t) => t.target?.kind === 'pdf_tool' && t.target.toolId === param);
        if (found) {
          setActiveTool(found);
          setActiveSection(found.category);
          return;
        }
      }
      if (VALID_SECTIONS.includes(head as HubSectionId)) {
        setActiveSection(head as HubSectionId);
        setActiveTool(null);
      }
    };

    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, []);

  const recordToolActivity = useCallback(
    (
      toolId: string,
      filesCount = 0,
      status: 'sucesso' | 'aberto' | 'erro' = 'aberto',
      detail?: string
    ) => {
      const tool = getToolById(toolId);
      if (!tool) return;
      if (status === 'sucesso') recordOperation(tool.id,tool.name,Math.max(0,filesCount));
      if (!settings.saveHistory) return;

      const entry: HubHistoryEntry = {
        id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        toolId: tool.id,
        toolName: tool.name,
        category: tool.category,
        timestamp: new Date().toISOString(),
        filesCount: Math.max(0, filesCount),
        status,
        detail,
      };

      setHistory((prev) => {
        const next = [entry, ...prev].slice(0, 120);
        setTotalFilesProcessed((prevCount) => {
          const nextCount = prevCount + Math.max(0, filesCount);
          persistHistory(next, nextCount);
          return nextCount;
        });
        return next;
      });
      refreshStorageStats();
    },
    [settings.saveHistory, refreshStorageStats, recordOperation]
  );

  useEffect(()=>{
    if(!activeTool)return;
    if(!checkOperationLimit(0).allowed){setActiveTool(null);window.location.hash='';return;}
    const validate=(event:Event)=>{
      const target=event.target;
      const list=event instanceof DragEvent ? event.dataTransfer?.files : target instanceof HTMLInputElement ? target.files : null;
      if(!list?.length)return;
      const result=checkOperationLimit(list.length,Array.from(list).reduce((m,file)=>Math.max(m,file.size),0));
      if(!result.allowed){
        event.preventDefault();event.stopImmediatePropagation();
        if(target instanceof HTMLInputElement)target.value='';
        if(result.reason)toast.warning('Limite do plano', { description: result.reason });
      }
    };
    window.addEventListener('change',validate,true);window.addEventListener('drop',validate,true);
    return ()=>{window.removeEventListener('change',validate,true);window.removeEventListener('drop',validate,true)};
  },[activeTool?.id,userTier,usageStats.maxFiles,usageStats.maxFileSizeMb]);
  const navigateSection = useCallback((section: HubSectionId) => {
    setActiveSection(section);
    setActiveTool(null);
    setFocusMode(false);
    window.location.hash = section;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openTool = useCallback(
    (toolOrId: HubToolDefinition | string) => {
      const tool = typeof toolOrId === 'string' ? getToolById(toolOrId) : toolOrId;
      if (!tool) return;
      setActiveTool(tool);
      setActiveSection(tool.category);
      window.location.hash = `tool/${tool.id}`;
      window.scrollTo({ top: 0, behavior: 'smooth' });

      const eff = resolveEffectiveAvailability(tool, aiApiReady);
      if (eff === 'disponivel') {
        recordToolActivity(tool.id, 0, 'aberto');
      }
    },
    [aiApiReady, recordToolActivity]
  );

  const closeTool = useCallback(() => {
    setActiveTool(null);
    setFocusMode(false);
    window.location.hash = activeSection;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeSection]);

  const toggleFavorite = useCallback((toolId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(toolId);
      const next = exists ? prev.filter((id) => id !== toolId) : [toolId, ...prev];
      persistFavorites(next);
      return next;
    });
  }, []);

  const reorderFavorites = useCallback((nextOrder: string[]) => {
    setFavorites(nextOrder);
    persistFavorites(nextOrder);
  }, []);

  const isFavorite = useCallback(
    (toolId: string) => favorites.includes(toolId),
    [favorites]
  );

  const registerSessionArtifact = useCallback(
    (input: {
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      toolId: string;
      blob: Blob;
    }): HubSessionArtifact => {
      const tool = getToolById(input.toolId);
      const downloadUrl = URL.createObjectURL(input.blob);
      const isImage = input.mimeType.startsWith('image/');
      const artifact: HubSessionArtifact = {
        id: `art_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        toolId: input.toolId,
        toolName: tool?.name || input.toolId,
        createdAt: new Date().toISOString(),
        downloadUrl,
        thumbnailUrl: isImage ? downloadUrl : undefined,
      };
      setSessionArtifacts((prev) => [artifact, ...prev].slice(0, 60));
      return artifact;
    },
    []
  );

  const removeSessionArtifact = useCallback((id: string) => {
    setSessionArtifacts((prev) => {
      const found = prev.find((a) => a.id === id);
      if (found) URL.revokeObjectURL(found.downloadUrl);
      return prev.filter((a) => a.id !== id);
    });
  }, []);

  const clearSessionArtifacts = useCallback(() => {
    setSessionArtifacts((prev) => {
      prev.forEach((a) => URL.revokeObjectURL(a.downloadUrl));
      return [];
    });
  }, []);

  const clearHistory = useCallback(async () => {
    setHistory([]);
    await clearHubHistoryStorage();
    await refreshStorageStats();
  }, [refreshStorageStats]);

  const clearAllLocalData = useCallback(async () => {
    setFavorites([]);
    setHistory([]);
    setTotalFilesProcessed(0);
    setSettings(DEFAULT_HUB_SETTINGS);
    clearSessionArtifacts();
    await clearAllHubStorage();
    await persistSettings(DEFAULT_HUB_SETTINGS);
    await refreshStorageStats();
  }, [refreshStorageStats, clearSessionArtifacts]);

  const updateSettings = useCallback((patch: Partial<HubSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      persistSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_HUB_SETTINGS);
    persistSettings(DEFAULT_HUB_SETTINGS);
  }, []);

  const notifications = useMemo<HubNotification[]>(() => {
    const list: HubNotification[] = [];
    if (!isOnline) {
      list.push({
        id: 'offline-mode',
        title: 'Modo offline ativo',
        message: 'Ferramentas locais de PDF e Gráfica continuam operando no navegador. Recursos que dependem de IA via rede estão pausados.',
        level: 'warning',
        timestamp: new Date().toISOString(),
      });
    }
    return list.filter((n) => !dismissedNotifIds.includes(n.id));
  }, [isOnline, dismissedNotifIds]);

  const dismissNotification = useCallback((id: string) => {
    setDismissedNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  return (
    <HubContext.Provider
      value={{
        activeSection,
        activeTool,
        globalSearch,
        setGlobalSearch,
        favorites,
        history,
        settings,
        appearanceState,
        totalFilesProcessed,
        isOnline,
        aiApiReady,
        notifications,
        storageStats,
        sessionArtifacts,
        focusMode,
        setFocusMode,
        toggleFocusMode,
        commandPaletteOpen,
        setCommandPaletteOpen,
        navigateSection,
        openTool,
        closeTool,
        toggleFavorite,
        reorderFavorites,
        isFavorite,
        recordToolActivity,
        registerSessionArtifact,
        removeSessionArtifact,
        clearSessionArtifacts,
        clearHistory,
        clearAllLocalData,
        updateSettings,
        resetSettings,
        dismissNotification,
        refreshStorageStats,
      }}
    >
      {children}
    </HubContext.Provider>
  );
};

export function useHub() {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error('useHub deve ser utilizado dentro de HubProvider');
  return ctx;
}
