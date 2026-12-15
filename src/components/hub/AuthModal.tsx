import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { Lock, Mail, User, Shield, CheckCircle2, AlertTriangle, X } from 'lucide-react';

const ROLES: UserRole[] = [
  'Designer Gráfico',
  'Operador de Impressão',
  'Pré-Impressão / CTP',
  'Orçamentos / Atendimento',
  'Gerente de Produção',
];

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    loginWithEmail,
    loginWithGoogle,
    registerWithEmail,
    usageStats,
    userTier,
  } = useAuth();

  const [tab, setTab] = useState<'login' | 'register'>(
    authModalMode === 'register' ? 'register' : 'login'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('Pré-Impressão / CTP');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (authModalMode === 'limit_reached' || tab === 'login') {
        const res = await loginWithEmail(email || 'operador@stalohub.com', password || '123456');
        if (!res.success) {
          setError(res.error || 'Erro ao entrar.');
        }
      } else {
        if (!name.trim()) {
          setError('Informe seu nome completo.');
          setLoading(false);
          return;
        }
        const res = await registerWithEmail(name, email || 'novo@stalohub.com', password || '123456', role);
        if (!res.success) {
          setError(res.error || 'Erro ao cadastrar.');
        }
      }
    } catch (e: any) {
      setError(e.message || 'Erro inesperado.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (e: any) {
      setError(e.message || 'Erro no Google Login.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#121E36] text-[var(--tx)] border border-[#DCEEF7] dark:border-[#2A4068] rounded-3xl shadow-2xl max-w-md w-full p-6 sm:p-8 relative overflow-hidden animate-in fade-in zoom-in duration-200">
        <button
          onClick={closeAuthModal}
          className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 dark:hover:text-white p-1 rounded-lg cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {authModalMode === 'limit_reached' ? (
          <div className="space-y-5 text-center">
            <div className="w-14 h-14 bg-amber-100 dark:bg-amber-950/40 text-amber-600 rounded-2xl flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-[#10203A] dark:text-white">
                Limite diário atingido
              </h3>
              <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-1.5 leading-relaxed">
                Você utilizou suas {usageStats.operationsToday} operações gratuitas como visitante hoje. Crie sua conta gratuita agora para obter 30 operações diárias, arquivos maiores e muito mais!
              </p>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="w-full py-3 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white font-bold text-sm shadow-md transition-colors cursor-pointer"
              >
                Criar conta grátis (30 operações/dia)
              </button>
              <button
                type="button"
                onClick={closeAuthModal}
                className="w-full py-2.5 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] text-[#5B6D85] dark:text-[#9FB4CF] font-semibold text-xs hover:bg-[#EAE1FF] transition-colors cursor-pointer"
              >
                Continuar navegando no modo visitante
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="text-center space-y-1">
              <h3 className="text-2xl font-extrabold text-[#10203A] dark:text-white">
                {tab === 'login' ? 'Entrar no Stalo Hub' : 'Criar conta gratuita'}
              </h3>
              <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                {tab === 'login'
                  ? 'Acesse seu painel e histórico de produção gráfica'
                  : 'Desbloqueie até 30 operações diárias e arquivos de até 100MB'}
              </p>
            </div>

            {/* Tab switch */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#F4F9FC] dark:bg-[#192948]">
              <button
                type="button"
                onClick={() => setTab('login')}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'login'
                    ? 'bg-white dark:bg-[#121E36] text-[#9270E8] shadow-xs'
                    : 'text-[#5B6D85] dark:text-[#9FB4CF]'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => setTab('register')}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'register'
                    ? 'bg-white dark:bg-[#121E36] text-[#9270E8] shadow-xs'
                    : 'text-[#5B6D85] dark:text-[#9FB4CF]'
                }`}
              >
                Cadastrar
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {tab === 'register' && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-[#10203A] dark:text-[#F4F8FC] mb-1.5">
                      Nome completo
                    </label>
                    <div className="relative flex items-center">
                      <User className="absolute left-3.5 w-4 h-4 text-[#7E92AA]" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex: Carlos Silva"
                        className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-xs sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[#9270E8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#10203A] dark:text-[#F4F8FC] mb-1.5">
                      Função na Gráfica / Estúdio
                    </label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full h-11 px-3 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-xs sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[#9270E8]"
                    >
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-bold text-[#10203A] dark:text-[#F4F8FC] mb-1.5">
                  E-mail profissional
                </label>
                <div className="relative flex items-center">
                  <Mail className="absolute left-3.5 w-4 h-4 text-[#7E92AA]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu.email@empresa.com"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-xs sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[#9270E8]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#10203A] dark:text-[#F4F8FC] mb-1.5">
                  Senha
                </label>
                <div className="relative flex items-center">
                  <Lock className="absolute left-3.5 w-4 h-4 text-[#7E92AA]" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-xs sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[#9270E8]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white font-bold text-sm shadow-md transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Processando...' : tab === 'login' ? 'Entrar' : 'Criar minha conta'}
              </button>
            </form>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-gray-200 dark:border-gray-800" />
              <span className="flex-shrink mx-4 text-xs text-gray-400 uppercase">ou</span>
              <div className="flex-grow border-t border-gray-200 dark:border-gray-800" />
            </div>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-[#10203A] dark:text-white font-bold text-xs hover:bg-[#EAE1FF]/40 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.19v3.15C3.2 21.32 7.28 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.19C.43 8.1 0 9.98 0 12s.43 3.9 1.19 5.42l4.09-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.28 0 3.2 2.68 1.19 6.58l4.09 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                />
              </svg>
              <span>Continuar com Google</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
