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
  updateUserRoleAdmin: (userId: string, role: UserRole) => void;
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
  const api = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const sessionKey='stalo-hub-session';
  const [currentUser,setCurrentUser]=useState<UserAccount|null>(null);
  const [userTier,setUserTier]=useState<UserTier>('visitor');
  const [allUsers,setAllUsers]=useState<UserAccount[]>([]);
  const [toolConfigs,setToolConfigs]=useState<Record<string,ToolConfigEntry>>({});
  const [activityLogs,setActivityLogs]=useState<ActivityLogEntry[]>([]);
  const [recovery,setRecovery]=useState('');
  const token=React.useRef('');
  const request=async(path:string,data?:any,bearer='',method=data?'POST':'GET')=>{
    if(!api||!key)throw Error('Serviço indisponível.');
    const res=await fetch(api+path,{method,headers:{apikey:key,'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},body:data?JSON.stringify(data):undefined});
    const json=await res.json().catch(()=>null);
    if(!res.ok)throw Error(json?.msg||json?.message||'Falha na conexão');
    return json;
  };
  const account=(p:any)=>({...p,avatarColor:p.avatar_color,emailVerified:p.email_verified,createdAt:p.created_at,isBlocked:p.is_blocked});
  const logout=async()=>{
    const old=token.current;
    token.current='';localStorage.removeItem(sessionKey);
    setCurrentUser(null);setUserTier('visitor');setAllUsers([]);setActivityLogs([]);
    if(old)await request('/auth/v1/logout?scope=local',{},old).catch(()=>{});
  };
  const activate=async(s:any)=>{
    const jwt=s.access_token;
    const u=await request('/auth/v1/user',undefined,jwt);
    const [p]=await request('/rest/v1/profiles?id=eq.'+u.id,undefined,jwt);
    if(!p||p.is_blocked||!p.email_verified)throw Error('Conta indisponível ou pendente de confirmação.');
    token.current=jwt;
    localStorage.setItem(sessionKey,JSON.stringify(s));
    setCurrentUser(account(p));setUserTier(p.tier);setIsAuthModalOpen(false);
    if(p.tier==='admin'){
      const users=await request('/rest/v1/profiles?order=created_at.desc',undefined,jwt);
      if(token.current===jwt)setAllUsers(users.map(account));
    }
    const logs=await request('/rest/v1/activity_logs?order=created_at.desc&limit=100',undefined,jwt);
    if(token.current===jwt)setActivityLogs(logs.map((l:any)=>({id:l.id,userId:l.user_id,userName:'Usuário',toolId:l.tool_id,toolName:l.tool_name,filesCount:l.files_count,status:l.status,timestamp:l.created_at})));
  };
  useEffect(()=>{
    const hash=new URLSearchParams(location.hash.slice(1));
    if(hash.has('access_token')){
      history.replaceState(null,'',location.pathname);
      if(hash.get('type')==='recovery'){setRecovery(hash.get('access_token')!);return;}
      alert('E-mail confirmado. Entre com sua senha.');openAuthModal('login');
    }
    const restore=async()=>{
      const saved=JSON.parse(localStorage.getItem(sessionKey)||'null');
      if(!saved)return;
      if(saved.expires_at*1000<Date.now()+90000){
        const fresh=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:saved.refresh_token});
        if(localStorage.getItem(sessionKey))await activate(fresh);
      }else if(!token.current)await activate(saved);
    };
    const tick=()=>restore().catch(()=>logout());
    tick();const interval=setInterval(tick,60000);return ()=>clearInterval(interval);
  },[]);
  const authAction=async(fn:()=>Promise<void>)=>{
    try{await fn();return {success:true}}catch(e:any){return {success:false,error:e.message==='Invalid login credentials'?'E-mail ou senha incorretos.':e.message}}
  };
  const loginWithEmail=(email:string,password:string)=>authAction(async()=>activate(await request('/auth/v1/token?grant_type=password',{email,password})));
  const registerWithEmail=(name:string,email:string,password:string,role:UserRole)=>authAction(async()=>{
    if(!name.trim()||password.length<8)throw Error('Informe seu nome e uma senha de pelo menos 8 caracteres.');
    const s=await request('/auth/v1/signup',{email,password,data:{name,role}});
    if(s.access_token)await activate(s);
    else{alert('Verifique seu e-mail para confirmar o cadastro.');openAuthModal('login');}
  });
  const resetPassword=(email:string)=>authAction(async()=>{await request('/auth/v1/recover',{email})});
  const loginWithGoogle=async()=>({success:false,error:'Google indisponível.'});
  const resendVerificationEmail=async()=>({success:false,error:'Confira seu e-mail.'});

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

  const [usageStats,setUsageStats]=useState<UsageStats>({operationsToday:0,maxOperations:5,maxFiles:3,maxFileSizeMb:25});
  const [day,setDay]=useState(getTodayKey);
  useEffect(()=>{const id=setInterval(()=>setDay(getTodayKey()),15000);return ()=>clearInterval(id)},[]);
  const usageKey='hub_count_'+(currentUser?.id||'visitor')+'_'+day;
  useEffect(()=>{
    setUsageStats(prev=>({...prev,operationsToday:Number(localStorage.getItem(usageKey)||0)}));
    if(currentUser&&token.current){
      const start=encodeURIComponent(day+'T00:00:00-03:00');
      const active=token.current;
      request('/rest/v1/activity_logs?select=id&user_id=eq.'+currentUser.id+'&created_at=gte.'+start,undefined,active).then(rows=>{
        if(active===token.current)setUsageStats(prev=>({...prev,operationsToday:Math.max(prev.operationsToday,rows.length)}))
      }).catch(()=>{});
    }
  },[usageKey]);
  const [savedData, setSavedData] = useState<UserSavedData>(() => {
    try {
      const raw = localStorage.getItem('stalo_saved_data');
      if (raw) return JSON.parse(raw);
    } catch {}
    return EMPTY_SAVED_DATA;
  });

  // Sync effect for currentUser / userTier changes
  useEffect(()=>{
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
    if(token.current&&currentUser)request('/rest/v1/activity_logs',{user_id:currentUser.id,tool_id:toolId,tool_name:toolName,files_count:filesCount,status:'sucesso'},token.current).catch(()=>{});
    setUsageStats(prev => {
      const next = { ...prev, operationsToday: prev.operationsToday + 1 };
      try {
        localStorage.setItem(usageKey,String(next.operationsToday));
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
    setAllUsers(prev => prev.map(u => u.id === userId ? { ...u, tier } : u));
    if (currentUser?.id === userId) {
      setUserTier(tier);
    }
  };

  const updateUserRoleAdmin = (userId: string, role: UserRole) => {
    setAllUsers(prev => prev.map(u => u.id === userId ? { ...u, role } : u));
    if (currentUser?.id === userId) {
      setCurrentUser(prev => prev ? { ...prev, role } : null);
    }
  };

  const toggleBlockUserAdmin = (userId: string) => {
    setAllUsers(prev => prev.map(u => u.id === userId ? { ...u, isBlocked: !(u as any).isBlocked } : u));
  };

  const deleteUserAdmin = (userId: string) => {
    if (allUsers.length <= 1) return;
    setAllUsers(prev => prev.filter(u => u.id !== userId));
    if (currentUser?.id === userId) {
      logout();
    }
  };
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
        updateUserRoleAdmin,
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
        login: (email, pwd) => loginWithEmail(email, pwd || ''),
        register: (name, email, role, pwd) => registerWithEmail(name, email, pwd || '', role),
        switchUser: () => {},
        users: allUsers,
      }}
    >
      {recovery && <div className="fixed inset-0 z-[9999] grid place-items-center bg-black/70"><form className="bg-white text-slate-900 p-8 rounded-xl grid gap-4" onSubmit={async e=>{e.preventDefault();const password=new FormData(e.currentTarget).get('password');try{await request('/auth/v1/user',{password},recovery,'PUT');setRecovery('');await logout();openAuthModal('login')}catch{alert('Confira a senha ou solicite um novo link.')}}}><strong>Redefinir senha</strong><input className="border rounded p-2" type="password" minLength={8} name="password" required placeholder="Mínimo de 8 caracteres"/><button>Salvar nova senha</button><button type="button" onClick={()=>setRecovery('')}>Cancelar</button></form></div>}{children}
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
