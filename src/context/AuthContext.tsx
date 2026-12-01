import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  UserAccount, 
  UserRole, 
  UserSavedData, 
  ThemeMode,
  SyncStatus,
  SavedImpositionProject,
  SavedGabarito,
  SavedCalculation,
  SavedAudit 
} from '../types';

interface AuthContextType {
  currentUser: UserAccount | null;
  loadingAuth: boolean;
  syncStatus: SyncStatus;
  theme: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  // Auth operations (no-ops for offline local mode)
  loginWithEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; error?: string }>;
  registerWithEmail: (name: string, email: string, password: string, role: UserRole) => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  resendVerificationEmail: () => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateUserRole: (role: UserRole) => Promise<void>;
  updateShiftNotes: (notes: string) => Promise<void>;
  shiftNotes: string;
  // Auth Modal Controls
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  // Data operations (100% local in localStorage)
  savedData: UserSavedData;
  saveImpositionProject: (project: Omit<SavedImpositionProject, 'id' | 'createdAt'>) => Promise<void>;
  saveCustomGabarito: (gabarito: Omit<SavedGabarito, 'id' | 'createdAt'>) => Promise<void>;
  saveCalculation: (calc: Omit<SavedCalculation, 'id' | 'createdAt'>) => Promise<void>;
  saveAudit: (audit: Omit<SavedAudit, 'id' | 'createdAt'>) => Promise<void>;
  removeSavedItem: (type: 'imposition' | 'gabarito' | 'calculation' | 'audit', id: string) => Promise<void>;
  // Migration & backup
  hasLocalItemsToMigrate: boolean;
  localItemsCount: number;
  migrateLocalDataToCloud: () => Promise<{ success: boolean; count: number; error?: string }>;
  exportBackupJson: () => string;
  importBackupJson: (jsonStr: string) => Promise<{ success: boolean; message: string }>;
  // Compatibility wrappers
  login: (emailOrName: string, password?: string) => Promise<{ success: boolean; error?: string }>;
  register: (name: string, email: string, role: UserRole, password?: string) => Promise<{ success: boolean; error?: string }>;
  switchUser: (userId: string) => void;
  users: UserAccount[];
}

const EMPTY_SAVED_DATA: UserSavedData = {
  impositionProjects: [],
  customGabaritos: [],
  calculations: [],
  audits: [],
};

const LOCAL_STORAGE_DATA_KEY = 'stalo_saved_data';
const LOCAL_STORAGE_NOTES_KEY = 'stalo_shift_notes';
const LOCAL_STORAGE_THEME_KEY = 'stalo_theme';

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Theme state
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_THEME_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  // Shift notes state
  const [shiftNotes, setShiftNotes] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_STORAGE_NOTES_KEY) || '';
    } catch {
      return '';
    }
  });

  // Local saved data state
  const [savedData, setSavedData] = useState<UserSavedData>(() => {
    try {
      // Check current key or legacy keys
      const raw = localStorage.getItem(LOCAL_STORAGE_DATA_KEY) 
        || localStorage.getItem('stalo_saved_data_guest');
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignored
    }
    return EMPTY_SAVED_DATA;
  });

  // Persist saved data to localStorage on changes
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_DATA_KEY, JSON.stringify(savedData));
    } catch {
      // Ignored
    }
  }, [savedData]);

  // Apply theme to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.body.classList.toggle('light', theme === 'light');
    document.body.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(LOCAL_STORAGE_THEME_KEY, theme);
    } catch {
      // Ignored
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const setThemeMode = (mode: ThemeMode) => setTheme(mode);

  // Update shift notes
  const updateShiftNotes = async (notes: string) => {
    setShiftNotes(notes);
    try {
      localStorage.setItem(LOCAL_STORAGE_NOTES_KEY, notes);
    } catch {
      // Ignored
    }
  };

  // Local save helpers
  const saveImpositionProject = async (project: Omit<SavedImpositionProject, 'id' | 'createdAt'>) => {
    const newItem: SavedImpositionProject = {
      ...project,
      id: `proj_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setSavedData((prev) => ({
      ...prev,
      impositionProjects: [newItem, ...prev.impositionProjects],
    }));
  };

  const saveCustomGabarito = async (gabarito: Omit<SavedGabarito, 'id' | 'createdAt'>) => {
    const newItem: SavedGabarito = {
      ...gabarito,
      id: `gab_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setSavedData((prev) => ({
      ...prev,
      customGabaritos: [newItem, ...prev.customGabaritos],
    }));
  };

  const saveCalculation = async (calc: Omit<SavedCalculation, 'id' | 'createdAt'>) => {
    const newItem: SavedCalculation = {
      ...calc,
      id: `calc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setSavedData((prev) => ({
      ...prev,
      calculations: [newItem, ...prev.calculations],
    }));
  };

  const saveAudit = async (audit: Omit<SavedAudit, 'id' | 'createdAt'>) => {
    const newItem: SavedAudit = {
      ...audit,
      id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    setSavedData((prev) => ({
      ...prev,
      audits: [newItem, ...prev.audits],
    }));
  };

  const removeSavedItem = async (type: 'imposition' | 'gabarito' | 'calculation' | 'audit', id: string) => {
    setSavedData((prev) => ({
      impositionProjects: type === 'imposition' ? prev.impositionProjects.filter((x) => x.id !== id) : prev.impositionProjects,
      customGabaritos: type === 'gabarito' ? prev.customGabaritos.filter((x) => x.id !== id) : prev.customGabaritos,
      calculations: type === 'calculation' ? prev.calculations.filter((x) => x.id !== id) : prev.calculations,
      audits: type === 'audit' ? prev.audits.filter((x) => x.id !== id) : prev.audits,
    }));
  };

  // Export JSON backup
  const exportBackupJson = () => {
    return JSON.stringify(
      {
        version: '1.0',
        exportedAt: new Date().toISOString(),
        shiftNotes,
        savedData,
      },
      null,
      2
    );
  };

  // Import JSON backup
  const importBackupJson = async (jsonStr: string): Promise<{ success: boolean; message: string }> => {
    try {
      const parsed = JSON.parse(jsonStr);
      let count = 0;

      if (parsed.shiftNotes) {
        updateShiftNotes(parsed.shiftNotes);
      }

      if (parsed.savedData) {
        const d = parsed.savedData as UserSavedData;
        setSavedData((prev) => {
          const merged: UserSavedData = {
            impositionProjects: [...(d.impositionProjects || []), ...prev.impositionProjects],
            customGabaritos: [...(d.customGabaritos || []), ...prev.customGabaritos],
            calculations: [...(d.calculations || []), ...prev.calculations],
            audits: [...(d.audits || []), ...prev.audits],
          };
          count = 
            (d.impositionProjects?.length || 0) + 
            (d.customGabaritos?.length || 0) + 
            (d.calculations?.length || 0) + 
            (d.audits?.length || 0);
          return merged;
        });
        return { success: true, message: `Backup importado com sucesso! ${count} item(ns) adicionados.` };
      }

      return { success: false, message: 'Arquivo de backup em formato inválido.' };
    } catch (e: any) {
      return { success: false, message: 'Erro ao ler arquivo de backup: ' + e.message };
    }
  };

  // Default local user representation
  const currentUser: UserAccount = {
    id: 'local_user',
    name: 'Operador Gráfico',
    email: '',
    role: 'Pré-Impressão / CTP',
    avatarColor: '#0067f4',
    createdAt: new Date().toISOString(),
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loadingAuth: false,
        syncStatus: 'synced',
        theme,
        toggleTheme,
        setThemeMode,
        // No-ops for auth operations in local offline mode
        loginWithEmail: async () => ({ success: true }),
        loginWithGoogle: async () => ({ success: true }),
        registerWithEmail: async () => ({ success: true }),
        resetPassword: async () => ({ success: true }),
        resendVerificationEmail: async () => ({ success: true }),
        logout: async () => {},
        updateUserRole: async () => {},
        updateShiftNotes,
        shiftNotes,
        isAuthModalOpen: false,
        openAuthModal: () => {},
        closeAuthModal: () => {},
        savedData,
        saveImpositionProject,
        saveCustomGabarito,
        saveCalculation,
        saveAudit,
        removeSavedItem,
        hasLocalItemsToMigrate: false,
        localItemsCount: 0,
        migrateLocalDataToCloud: async () => ({ success: true, count: 0 }),
        exportBackupJson,
        importBackupJson,
        login: async () => ({ success: true }),
        register: async () => ({ success: true }),
        switchUser: () => {},
        users: [currentUser],
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return context;
};
