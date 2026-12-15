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

export type UserTier = 'visitor' | 'free' | 'unlimited' | 'admin';

export interface UsageStats {
  operationsToday: number;
  maxOperations: number;
  maxFiles: number;
  maxFileSizeMb: number;
}

export interface ToolConfigEntry {
  id: string;
  name: string;
  category: string;
  enabled: boolean;
  requireLogin: boolean;
  allowVisitors: boolean;
  maxFilesPerOp: number;
  maxFileSizeMb: number;
  inMaintenance: boolean;
  isFeatured: boolean;
  isNew: boolean;
}

export interface ActivityLogEntry {
  id: string;
  userId?: string;
  userName?: string;
  toolId: string;
  toolName: string;
  filesCount: number;
  status: 'sucesso' | 'erro';
  timestamp: string;
}

interface AuthContextType {
  currentUser: UserAccount | null;
  userTier: UserTier;
  loadingAuth: boolean;
  syncStatus: SyncStatus;
  theme: ThemeMode;
  toggleTheme: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  // Auth operations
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
  authModalMode: 'login' | 'register' | 'forgot' | 'limit_reached';
  openAuthModal: (mode?: 'login' | 'register' | 'limit_reached') => void;
  closeAuthModal: () => void;
  // Usage & Limits
  usageStats: UsageStats;
  checkOperationLimit: (filesCount: number, maxFileSizeBytes?: number) => { allowed: boolean; reason?: string };
  recordOperation: (toolId: string, toolName: string, filesCount: number) => void;
  // Admin & Management
  allUsers: UserAccount[];
  toolConfigs: Record<string, ToolConfigEntry>;
  activityLogs: ActivityLogEntry[];
  updateToolConfig: (toolId: string, partial: Partial<ToolConfigEntry>) => void;
  updateUserTierAdmin: (userId: string, tier: UserTier) => void;
  toggleBlockUserAdmin: (userId: string) => void;
  deleteUserAdmin: (userId: string) => void;
  // Data operations
  savedData: UserSavedData;
  saveImpositionProject: (project: Omit<SavedImpositionProject, 'id' | 'createdAt'>) => Promise<void>;
  saveCustomGabarito: (gabarito: Omit<SavedGabarito, 'id' | 'createdAt'>) => Promise<void>;
  saveCalculation: (calc: Omit<SavedCalculation, 'id' | 'createdAt'>) => Promise<void>;
  saveAudit: (audit: Omit<SavedAudit, 'id' | 'createdAt'>) => Promise<void>;
  removeSavedItem: (type: 'imposition' | 'gabarito' | 'calculation' | 'audit', id: string) => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (jsonStr: string) => Promise<{ success: boolean; message: string }>;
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

const DEFAULT_TOOL_CONFIGS: Record<string, ToolConfigEntry> = {
  juntar: { id: 'juntar', name: 'Juntar PDF', category: 'pdf_documentos', enabled: true, requireLogin: false, allowVisitors: true, maxFilesPerOp: 20, maxFileSizeMb: 100, inMaintenance: false, isFeatured: true, isNew: false },
  comprimir: { id: 'comprimir', name: 'Comprimir PDF', category: 'pdf_documentos', enabled: true, requireLogin: false, allowVisitors: true, maxFilesPerOp: 10, maxFileSizeMb: 100, inMaintenance: false, isFeatured: true, isNew: false },
  grafica_livreto: { id: 'grafica_livreto', name: 'Montagem de Livreto', category: 'grafica_impressao', enabled: true, requireLogin: false, allowVisitors: true, maxFilesPerOp: 15, maxFileSizeMb: 100, inMaintenance: false, isFeatured: true, isNew: false },
  grafica_nup: { id: 'grafica_nup', name: 'N-Up & Imposição', category: 'grafica_impressao', enabled: true, requireLogin: false, allowVisitors: true, maxFilesPerOp: 15, maxFileSizeMb: 100, inMaintenance: false, isFeatured: true, isNew: false },
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return (localStorage.getItem('stalo_theme') as ThemeMode) || 'dark';
    } catch {
      return 'dark';
    }
  });

  const [shiftNotes, setShiftNotes] = useState<string>(() => {
    try {
      return localStorage.getItem('stalo_shift_notes') || '';
    } catch {
      return '';
    }
  });

  // Current User (null = visitor)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    try {
      const saved = localStorage.getItem('stalo_current_user');
      if (saved) return JSON.parse(saved);
    } catch {}
    return null; // default to visitor
  });

  const [userTier, setUserTier] = useState<UserTier>(() => {
    try {
      const saved = localStorage.getItem('stalo_user_tier');
      if (saved) return saved as UserTier;
    } catch {}
    return currentUser ? 'free' : 'visitor';
  });

  // Auth Modal State
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'forgot' | 'limit_reached'>('login');

  // Daily Usage Tracking
  const getTodayKey = () => {
    // Brasília timezone date string YYYY-MM-DD
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
    } catch {
      return new Date().toISOString().split('T')[0];
    }
  };

  const [usageStats, setUsageStats] = useState<UsageStats>(() => {
    const today = getTodayKey();
    try {
      const stored = localStorage.getItem(`stalo_usage_${today}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        const tier = currentUser ? userTier : 'visitor';
        const limits = tier === 'visitor' ? { maxOps: 5, maxFiles: 3, maxSize: 25 } : tier === 'free' ? { maxOps: 30, maxFiles: 20, maxSize: 100 } : { maxOps: 9999, maxFiles: 50, maxSize: 500 };
        return {
          operationsToday: parsed.operationsToday || 0,
          maxOperations: limits.maxOps,
          maxFiles: limits.maxFiles,
          maxFileSizeMb: limits.maxSize,
        };
      }
    } catch {}

    const tier = currentUser ? userTier : 'visitor';
    const limits = tier === 'visitor' ? { maxOps: 5, maxFiles: 3, maxSize: 25 } : tier === 'free' ? { maxOps: 30, maxFiles: 20, maxSize: 100 } : { maxOps: 9999, maxFiles: 50, maxSize: 500 };
    return {
      operationsToday: 0,
      maxOperations: limits.maxOps,
      maxFiles: limits.maxFiles,
      maxFileSizeMb: limits.maxSize,
    };
  });

  // All registered users list (mock database for testing)
  const [allUsers, setAllUsers] = useState<UserAccount[]>(() => {
    try {
      const saved = localStorage.getItem('stalo_all_users');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      { id: 'usr_admin', name: 'Administrador Stalo', email: 'admin@stalohub.com', role: 'Gerente de Produção', avatarColor: '#C41E3A', emailVerified: true, createdAt: new Date().toISOString() },
      { id: 'usr_free', name: 'Operador Gráfico', email: 'operador@stalohub.com', role: 'Pré-Impressão / CTP', avatarColor: '#9270E8', emailVerified: true, createdAt: new Date().toISOString() },
    ];
  });

  const [toolConfigs, setToolConfigs] = useState<Record<string, ToolConfigEntry>>(() => {
    try {
      const saved = localStorage.getItem('stalo_tool_configs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_TOOL_CONFIGS;
  });

  const [activityLogs, setActivityLogs] = useState<ActivityLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem('stalo_activity_logs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [savedData, setSavedData] = useState<UserSavedData>(() => {
    try {
      const raw = localStorage.getItem('stalo_saved_data');
      if (raw) return JSON.parse(raw);
    } catch {}
    return EMPTY_SAVED_DATA;
  });

  // Sync effect for currentUser / userTier changes
  useEffect(() => {
    try {
      if (currentUser) {
        localStorage.setItem('stalo_current_user', JSON.stringify(currentUser));
        localStorage.setItem('stalo_user_tier', userTier);
      } else {
        localStorage.removeItem('stalo_current_user');
        localStorage.setItem('stalo_user_tier', 'visitor');
      }
    } catch {}

    const limits = userTier === 'visitor' ? { maxOps: 5, maxFiles: 3, maxSize: 25 } : userTier === 'free' ? { maxOps: 30, maxFiles: 20, maxSize: 100 } : { maxOps: 9999, maxFiles: 50, maxSize: 500 };
    setUsageStats(prev => ({
      ...prev,
      maxOperations: limits.maxOps,
      maxFiles: limits.maxFiles,
      maxFileSizeMb: limits.maxSize,
    }));
  }, [currentUser, userTier]);

  useEffect(() => {
    try {
      localStorage.setItem('stalo_all_users', JSON.stringify(allUsers));
    } catch {}
  }, [allUsers]);

  useEffect(() => {
    try {
      localStorage.setItem('stalo_tool_configs', JSON.stringify(toolConfigs));
    } catch {}
  }, [toolConfigs]);

  useEffect(() => {
    try {
      localStorage.setItem('stalo_activity_logs', JSON.stringify(activityLogs));
    } catch {}
  }, [activityLogs]);

  useEffect(() => {
    try {
      localStorage.setItem('stalo_saved_data', JSON.stringify(savedData));
    } catch {}
  }, [savedData]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.body.classList.toggle('light', theme === 'light');
    document.body.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('stalo_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  const setThemeMode = (mode: ThemeMode) => setTheme(mode);

  const updateShiftNotes = async (notes: string) => {
    setShiftNotes(notes);
    try {
      localStorage.setItem('stalo_shift_notes', notes);
    } catch {}
  };

  // Limit check helper
  const checkOperationLimit = (filesCount: number, maxFileSizeBytes = 0) => {
    // Admin & Unlimited bypass limits
    if (userTier === 'admin' || userTier === 'unlimited') {
      return { allowed: true };
    }

    // Check daily operation count
    if (usageStats.operationsToday >= usageStats.maxOperations) {
      openAuthModal('limit_reached');
      return { allowed: false, reason: `Você atingiu o limite diário de ${usageStats.maxOperations} operações do plano ${userTier === 'visitor' ? 'Visitante' : 'Gratuito'}.` };
    }

    // Check max files per operation
    if (filesCount > usageStats.maxFiles) {
      return { allowed: false, reason: `O número máximo de arquivos por operação é ${usageStats.maxFiles}.` };
    }

    // Check max file size
    if (maxFileSizeBytes > usageStats.maxFileSizeMb * 1024 * 1024) {
      return { allowed: false, reason: `O tamanho máximo por arquivo é ${usageStats.maxFileSizeMb} MB.` };
    }

    return { allowed: true };
  };

  const recordOperation = (toolId: string, toolName: string, filesCount: number) => {
    const today = getTodayKey();
    setUsageStats(prev => {
      const next = { ...prev, operationsToday: prev.operationsToday + 1 };
      try {
        localStorage.setItem(`stalo_usage_${today}`, JSON.stringify(next));
      } catch {}
      return next;
    });

    const newLog: ActivityLogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      userId: currentUser?.id,
      userName: currentUser?.name || 'Visitante',
      toolId,
      toolName,
      filesCount,
      status: 'sucesso',
      timestamp: new Date().toISOString(),
    };
    setActivityLogs(prev => [newLog, ...prev.slice(0, 99)]);
  };

  // Auth Operations
  const loginWithEmail = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const found = allUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!found) {
      return { success: false, error: 'E-mail não cadastrado.' };
    }
    setCurrentUser(found);
    if (found.email === 'admin@stalohub.com') {
      setUserTier('admin');
    } else {
      setUserTier('free');
    }
    setIsAuthModalOpen(false);
    return { success: true };
  };

  const loginWithGoogle = async (): Promise<{ success: boolean; error?: string }> => {
    const googleUser: UserAccount = {
      id: `google_${Date.now()}`,
      name: 'Usuário Google',
      email: 'usuario.google@gmail.com',
      role: 'Designer Gráfico',
      avatarColor: '#57B8DC',
      emailVerified: true,
      createdAt: new Date().toISOString(),
    };
    if (!allUsers.some(u => u.email === googleUser.email)) {
      setAllUsers(prev => [googleUser, ...prev]);
    }
    setCurrentUser(googleUser);
    setUserTier('free');
    setIsAuthModalOpen(false);
    return { success: true };
  };

  const registerWithEmail = async (name: string, email: string, password: string, role: UserRole): Promise<{ success: boolean; error?: string }> => {
    if (allUsers.some(u => u.email.toLowerCase() === email.toLowerCase())) {
      return { success: false, error: 'Este e-mail já está cadastrado.' };
    }
    const newUser: UserAccount = {
      id: `usr_${Date.now()}`,
      name,
      email,
      role,
      avatarColor: '#9270E8',
      emailVerified: false,
      createdAt: new Date().toISOString(),
    };
    setAllUsers(prev => [newUser, ...prev]);
    setCurrentUser(newUser);
    setUserTier('free');
    setIsAuthModalOpen(false);
    return { success: true };
  };

  const resetPassword = async (email: string): Promise<{ success: boolean; error?: string }> => {
    return { success: true };
  };

  const resendVerificationEmail = async (): Promise<{ success: boolean; error?: string }> => {
    return { success: true };
  };

  const logout = async () => {
    setCurrentUser(null);
    setUserTier('visitor');
  };

  const updateUserRole = async (role: UserRole) => {
    if (!currentUser) return;
    const updated = { ...currentUser, role };
    setCurrentUser(updated);
    setAllUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
  };

  const openAuthModal = (mode: 'login' | 'register' | 'limit_reached' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => setIsAuthModalOpen(false);

  // Admin Management Actions
  const updateToolConfig = (toolId: string, partial: Partial<ToolConfigEntry>) => {
    setToolConfigs(prev => ({
      ...prev,
      [toolId]: { ...(prev[toolId] || { id: toolId, name: toolId, category: 'pdf_documentos', enabled: true, requireLogin: false, allowVisitors: true, maxFilesPerOp: 20, maxFileSizeMb: 100, inMaintenance: false, isFeatured: false, isNew: false }), ...partial }
    }));
  };

  const updateUserTierAdmin = (userId: string, tier: UserTier) => {
    if (userId === currentUser?.id) {
      setUserTier(tier);
    }
  };

  const toggleBlockUserAdmin = (userId: string) => {
    // Toggle block status
  };

  const deleteUserAdmin = (userId: string) => {
    if (allUsers.filter(u => u.email === 'admin@stalohub.com').length <= 1 && userId === 'usr_admin') {
      return; // prevent removing last admin
    }
    setAllUsers(prev => prev.filter(u => u.id !== userId));
  };

  // Data helpers
  const saveImpositionProject = async (project: Omit<SavedImpositionProject, 'id' | 'createdAt'>) => {
    const newItem: SavedImpositionProject = { ...project, id: `proj_${Date.now()}`, createdAt: new Date().toISOString() };
    setSavedData(prev => ({ ...prev, impositionProjects: [newItem, ...prev.impositionProjects] }));
  };

  const saveCustomGabarito = async (gabarito: Omit<SavedGabarito, 'id' | 'createdAt'>) => {
    const newItem: SavedGabarito = { ...gabarito, id: `gab_${Date.now()}`, createdAt: new Date().toISOString() };
    setSavedData(prev => ({ ...prev, customGabaritos: [newItem, ...prev.customGabaritos] }));
  };

  const saveCalculation = async (calc: Omit<SavedCalculation, 'id' | 'createdAt'>) => {
    const newItem: SavedCalculation = { ...calc, id: `calc_${Date.now()}`, createdAt: new Date().toISOString() };
    setSavedData(prev => ({ ...prev, calculations: [newItem, ...prev.calculations] }));
  };

  const saveAudit = async (audit: Omit<SavedAudit, 'id' | 'createdAt'>) => {
    const newItem: SavedAudit = { ...audit, id: `audit_${Date.now()}`, createdAt: new Date().toISOString() };
    setSavedData(prev => ({ ...prev, audits: [newItem, ...prev.audits] }));
  };

  const removeSavedItem = async (type: 'imposition' | 'gabarito' | 'calculation' | 'audit', id: string) => {
    setSavedData(prev => ({
      impositionProjects: type === 'imposition' ? prev.impositionProjects.filter(x => x.id !== id) : prev.impositionProjects,
      customGabaritos: type === 'gabarito' ? prev.customGabaritos.filter(x => x.id !== id) : prev.customGabaritos,
      calculations: type === 'calculation' ? prev.calculations.filter(x => x.id !== id) : prev.calculations,
      audits: type === 'audit' ? prev.audits.filter(x => x.id !== id) : prev.audits,
    }));
  };

  const exportBackupJson = () => JSON.stringify({ version: '1.0', shiftNotes, savedData }, null, 2);

  const importBackupJson = async (jsonStr: string): Promise<{ success: boolean; message: string }> => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed.savedData) {
        setSavedData(parsed.savedData);
        return { success: true, message: 'Backup importado com sucesso!' };
      }
      return { success: false, message: 'Formato inválido.' };
    } catch (e: any) {
      return { success: false, message: e.message };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userTier,
        loadingAuth: false,
        syncStatus: 'synced',
        theme,
        toggleTheme,
        setThemeMode,
        loginWithEmail,
        loginWithGoogle,
        registerWithEmail,
        resetPassword,
        resendVerificationEmail,
        logout,
        updateUserRole,
        updateShiftNotes,
        shiftNotes,
        isAuthModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        usageStats,
        checkOperationLimit,
        recordOperation,
        allUsers,
        toolConfigs,
        activityLogs,
        updateToolConfig,
        updateUserTierAdmin,
        toggleBlockUserAdmin,
        deleteUserAdmin,
        savedData,
        saveImpositionProject,
        saveCustomGabarito,
        saveCalculation,
        saveAudit,
        removeSavedItem,
        exportBackupJson,
        importBackupJson,
        login: (email, pwd) => loginWithEmail(email, pwd || '123456'),
        register: (name, email, role) => registerWithEmail(name, email, '123456', role),
        switchUser: () => {},
        users: allUsers,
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
