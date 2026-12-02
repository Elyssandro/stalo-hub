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
  persistProcessedCount,
  persistSettings,
} from '../core/database/localStore';
import { getToolById, HUB_TOOLS, resolveEffectiveAvailability } from '../core/catalog/toolCatalog';
import { useAuth } from './AuthContext';

interface HubContextValue {
  activeSection: HubSectionId;
  activeTool: HubToolDefinition | null;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  favorites: string[];
  history: HubHistoryEntry[];
  settings: HubSettings;
  totalFilesProcessed: number;
  restoreBackup: (backup: unknown) => Promise<void>;
  isOnline: boolean;
  aiApiReady: boolean;
  notifications: HubNotification[];
  storageStats: { usedBytes: number; quotaBytes: number | null };
  sessionArtifacts: HubSessionArtifact[];
  navigateSection: (section: HubSectionId) => void;
  openTool: (toolOrId: HubToolDefinition | string) => void;
  closeTool: () => void;
  toggleFavorite: (toolId: string) => void;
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
  const { setThemeMode } = useAuth();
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
      if (hydrated.settings) {
        setSettings(hydrated.settings);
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

  // Keep the processed-file counter persistent even when activity history is disabled.
  useEffect(() => {
    void persistProcessedCount(totalFilesProcessed);
  }, [totalFilesProcessed]);

  // Sync theme on documentElement and AuthContext
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.classList.toggle('dark', settings.theme === 'dark');
    root.classList.toggle('light', settings.theme === 'light');
    setThemeMode(settings.theme);
  }, [settings.theme, setThemeMode]);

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

      if (filesCount > 0) {
        setTotalFilesProcessed((previous) => previous + Math.max(0, Math.floor(filesCount)));
      }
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
        persistHistory(next);
        return next;
      });
      refreshStorageStats();
    },
    [settings.saveHistory, refreshStorageStats]
  );

  const navigateSection = useCallback((section: HubSectionId) => {
    setActiveSection(section);
    setActiveTool(null);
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
      const artifact: HubSessionArtifact = {
        id: `art_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        toolId: input.toolId,
        toolName: tool?.name || input.toolId,
        createdAt: new Date().toISOString(),
        downloadUrl,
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

  const restoreBackup = useCallback(async (rawBackup: unknown) => {
    if (!rawBackup || typeof rawBackup !== 'object') {
      throw new Error('Arquivo de backup inválido.');
    }
    const backup = rawBackup as {
      format?: string;
      version?: number;
      data?: {
        favorites?: unknown;
        history?: unknown;
        settings?: unknown;
        totalFilesProcessed?: unknown;
      };
    };
    if (backup.format !== 'stalo-hub-backup' || backup.version !== 1 || !backup.data) {
      throw new Error('Este arquivo não é um backup compatível do STALO HUB.');
    }
    const data = backup.data;
    if (!Array.isArray(data.favorites) || !Array.isArray(data.history) ||
        !data.settings || typeof data.settings !== 'object' ||
        typeof data.totalFilesProcessed !== 'number' || !Number.isFinite(data.totalFilesProcessed)) {
      throw new Error('O backup está incompleto ou contém dados inválidos.');
    }
    const nextFavorites = data.favorites.filter((item): item is string => typeof item === 'string');
    const nextHistory = data.history.filter((item): item is HubHistoryEntry => {
      if (!item || typeof item !== 'object') return false;
      const entry = item as HubHistoryEntry;
      return typeof entry.id === 'string' && typeof entry.toolId === 'string' &&
        typeof entry.toolName === 'string' && typeof entry.timestamp === 'string' &&
        typeof entry.filesCount === 'number' &&
        ['sucesso', 'aberto', 'erro'].includes(entry.status);
    }).slice(0, 120);
    const nextSettings = { ...DEFAULT_HUB_SETTINGS, ...(data.settings as Partial<HubSettings>) };
    if (!['dark', 'light'].includes(nextSettings.theme) ||
        typeof nextSettings.saveHistory !== 'boolean' ||
        typeof nextSettings.sidebarCollapsed !== 'boolean' ||
        typeof nextSettings.compactCards !== 'boolean') {
      throw new Error('As configurações presentes no backup são inválidas.');
    }
    const nextCount = Math.max(0, Math.floor(data.totalFilesProcessed));

    setFavorites(nextFavorites);
    setHistory(nextHistory);
    setSettings(nextSettings);
    setTotalFilesProcessed(nextCount);
    await Promise.all([
      persistFavorites(nextFavorites),
      persistHistory(nextHistory),
      persistSettings(nextSettings),
      persistProcessedCount(nextCount),
    ]);
    await refreshStorageStats();
  }, [refreshStorageStats]);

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
        totalFilesProcessed,
        restoreBackup,
        isOnline,
        aiApiReady,
        notifications,
        storageStats,
        sessionArtifacts,
        navigateSection,
        openTool,
        closeTool,
        toggleFavorite,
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
