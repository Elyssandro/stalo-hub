import { HubHistoryEntry, HubSettings } from '../../types/hub';

const DB_NAME = 'stalo_hub_db';
const DB_VERSION = 1;
const STORE_KV = 'kv';

const LS_FAVORITES = 'stalo_hub_favorites_v1';
const LS_HISTORY = 'stalo_hub_history_v1';
const LS_SETTINGS = 'stalo_hub_settings_v1';
const LS_PROCESSED_COUNT = 'stalo_hub_processed_files_v1';

export const DEFAULT_BENTO_ORDER = ['hero', 'studios', 'metrics', 'gallery', 'quick'];

export const DEFAULT_HUB_SETTINGS: HubSettings = {
  theme: 'dark',
  appearance: 'liquid',
  glassIntensity: 75,
  accentColor: '#9270E8',
  animationIntensity: 85,
  reduceEffects: false,
  bentoOrder: DEFAULT_BENTO_ORDER,
  hiddenBentoBlocks: [],
  language: 'pt-BR',
  sidebarCollapsed: false,
  saveHistory: true,
  compactCards: false,
  maxUploadHintMb: 100,
};

export interface PersistedHubState {
  favorites: string[];
  history: HubHistoryEntry[];
  settings: HubSettings;
  totalFilesProcessed: number;
}

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbClearAll(): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readLsJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLsJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

export function loadInitialHubStateSync(): PersistedHubState {
  const legacyTheme = (() => {
    try {
      const stored = localStorage.getItem('stalo_theme');
      if (stored === 'light' || stored === 'dark' || stored === 'midnight') return stored;
      return 'dark';
    } catch {
      return 'dark';
    }
  })();

  const storedAppearance = (() => {
    try {
      const val = localStorage.getItem('stalo_appearance');
      if (val === 'classic' || val === 'liquid' || val === 'liquid-webgl') return val;
      return undefined;
    } catch {
      return undefined;
    }
  })();

  const storedSettings = readLsJson<Partial<HubSettings>>(LS_SETTINGS, {});
  const settings: HubSettings = {
    ...DEFAULT_HUB_SETTINGS,
    theme: legacyTheme,
    ...(storedAppearance ? { appearance: storedAppearance } : {}),
    ...storedSettings,
    bentoOrder:
      Array.isArray(storedSettings.bentoOrder) && storedSettings.bentoOrder.length > 0
        ? storedSettings.bentoOrder
        : DEFAULT_BENTO_ORDER,
    hiddenBentoBlocks: Array.isArray(storedSettings.hiddenBentoBlocks)
      ? storedSettings.hiddenBentoBlocks
      : [],
  };

  return {
    favorites: readLsJson<string[]>(LS_FAVORITES, []),
    history: readLsJson<HubHistoryEntry[]>(LS_HISTORY, []),
    settings,
    totalFilesProcessed: readLsJson<number>(LS_PROCESSED_COUNT, 0),
  };
}

export async function hydrateHubStateFromIndexedDb(): Promise<Partial<PersistedHubState>> {
  const [favorites, history, settings, totalFilesProcessed] = await Promise.all([
    idbGet<string[]>('favorites'),
    idbGet<HubHistoryEntry[]>('history'),
    idbGet<HubSettings>('settings'),
    idbGet<number>('totalFilesProcessed'),
  ]);
  const out: Partial<PersistedHubState> = {};
  if (Array.isArray(favorites)) out.favorites = favorites;
  if (Array.isArray(history)) out.history = history;
  if (settings) out.settings = { ...DEFAULT_HUB_SETTINGS, ...settings };
  if (typeof totalFilesProcessed === 'number') out.totalFilesProcessed = totalFilesProcessed;
  return out;
}

export async function persistFavorites(favorites: string[]): Promise<void> {
  writeLsJson(LS_FAVORITES, favorites);
  await idbSet('favorites', favorites);
}

export async function persistHistory(history: HubHistoryEntry[], totalFilesProcessed: number): Promise<void> {
  const trimmed = history.slice(0, 120);
  writeLsJson(LS_HISTORY, trimmed);
  writeLsJson(LS_PROCESSED_COUNT, totalFilesProcessed);
  await Promise.all([
    idbSet('history', trimmed),
    idbSet('totalFilesProcessed', totalFilesProcessed),
  ]);
}

export async function persistSettings(settings: HubSettings): Promise<void> {
  writeLsJson(LS_SETTINGS, settings);
  try {
    localStorage.setItem('stalo_theme', settings.theme);
    localStorage.setItem('stalo_appearance', settings.appearance);
  } catch {
    // Ignore
  }
  await idbSet('settings', settings);
}

export async function clearHubHistoryStorage(): Promise<void> {
  writeLsJson(LS_HISTORY, []);
  await idbSet('history', []);
}

export async function clearAllHubStorage(): Promise<void> {
  try {
    localStorage.removeItem(LS_FAVORITES);
    localStorage.removeItem(LS_HISTORY);
    localStorage.removeItem(LS_SETTINGS);
    localStorage.removeItem(LS_PROCESSED_COUNT);
    localStorage.removeItem('stalo_saved_data');
    localStorage.removeItem('stalo_shift_notes');
  } catch {
    // Ignore
  }
  await idbClearAll();
}

export async function measureLocalStorageUsage(): Promise<{ usedBytes: number; quotaBytes: number | null }> {
  let lsBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k) {
        const v = localStorage.getItem(k) || '';
        lsBytes += (k.length + v.length) * 2;
      }
    }
  } catch {
    // Ignore
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      return {
        usedBytes: Math.max(lsBytes, est.usage || 0),
        quotaBytes: est.quota || null,
      };
    }
  } catch {
    // Ignore
  }

  return { usedBytes: lsBytes, quotaBytes: null };
}
