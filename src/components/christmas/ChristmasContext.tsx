import React, { createContext, useContext, useState, useEffect } from 'react';

export type ChristmasIntensity = 'minimal' | 'premium' | 'magical';
export type ChristmasMode = 'auto' | 'enabled' | 'disabled';

interface ChristmasSettings {
  mode: ChristmasMode;
  intensity: ChristmasIntensity;
  snow: boolean;
  lights: boolean;
  particles: boolean;
  santa: boolean;
  tree: boolean;
  audio: boolean;
  countdown: boolean;
  cursor: boolean;
  interactive: boolean;
}

interface ChristmasContextType {
  settings: ChristmasSettings;
  updateSettings: (partial: Partial<ChristmasSettings>) => void;
  isChristmasActive: boolean;
  restoreOriginal: () => void;
  openSettingsModal: boolean;
  setOpenSettingsModal: (open: boolean) => void;
}

const DEFAULT_SETTINGS: ChristmasSettings = {
  mode: 'auto',
  intensity: 'premium',
  snow: true,
  lights: true,
  particles: true,
  santa: true,
  tree: true,
  audio: false,
  countdown: true,
  cursor: false,
  interactive: true,
};

const ChristmasContext = createContext<ChristmasContextType | undefined>(undefined);

export const ChristmasProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<ChristmasSettings>(() => {
    try {
      const saved = localStorage.getItem('stalo_christmas_settings');
      if (saved) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
      }
    } catch {}
    return DEFAULT_SETTINGS;
  });

  const [openSettingsModal, setOpenSettingsModal] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('stalo_christmas_settings', JSON.stringify(settings));
    } catch {}
  }, [settings]);

  // Determine if Christmas is currently active
  const checkIsActive = () => {
    if (settings.mode === 'enabled') return true;
    if (settings.mode === 'disabled') return false;

    // Auto mode: Dec 1 to Dec 26 (America/Fortaleza timezone)
    try {
      const now = new Date();
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Fortaleza',
        month: 'numeric',
        day: 'numeric',
      });
      const parts = formatter.formatToParts(now);
      const month = parseInt(parts.find(p => p.type === 'month')?.value || '1', 10);
      const day = parseInt(parts.find(p => p.type === 'day')?.value || '1', 10);

      // Dec 1 to Dec 26
      if (month === 12 && day >= 1 && day <= 26) {
        return true;
      }
    } catch {
      // Fallback date check
      const now = new Date();
      if (now.getMonth() === 11 && now.getDate() >= 1 && now.getDate() <= 26) {
        return true;
      }
    }
    return false;
  };

  const isChristmasActive = checkIsActive();

  const updateSettings = (partial: Partial<ChristmasSettings>) => {
    setSettings(prev => ({ ...prev, ...partial }));
  };

  const restoreOriginal = () => {
    const disabledSettings: ChristmasSettings = {
      ...DEFAULT_SETTINGS,
      mode: 'disabled',
      snow: false,
      lights: false,
      particles: false,
      santa: false,
      tree: false,
      audio: false,
      countdown: false,
      cursor: false,
      interactive: false,
    };
    setSettings(disabledSettings);
  };

  return (
    <ChristmasContext.Provider
      value={{
        settings,
        updateSettings,
        isChristmasActive,
        restoreOriginal,
        openSettingsModal,
        setOpenSettingsModal,
      }}
    >
      {children}
    </ChristmasContext.Provider>
  );
};

export const useChristmas = () => {
  const context = useContext(ChristmasContext);
  if (!context) {
    throw new Error('useChristmas must be used within a ChristmasProvider');
  }
  return context;
};
