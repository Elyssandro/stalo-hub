import { createPortal } from 'react-dom';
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
    resetPassword,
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

  React.useEffect(()=>{setTab(authModalMode==='register'?'register':'login');setPassword('');setError('')},[isAuthModalOpen,authModalMode]);
  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if(loading)return;
    if(tab==='register'&&!name.trim())return setError('Preencha seu nome completo.');
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return setError('Informe um e-mail válido.');
    if(!password || (tab==='register'&&password.length<8))return setError(tab==='register'?'Use pelo menos 8 caracteres na senha.':'Digite sua senha.');
    setLoading(true);

    try {
      if (authModalMode === 'limit_reached' || tab === 'login') {
        const res = await loginWithEmail(email.trim(), password);
        if (!res.success) {
          setError(res.error || 'Erro ao entrar.');
        }
      } else {
        if (!name.trim()) {
          setError('Informe seu nome completo.');
          setLoading(false);
          return;
        }
        const res = await registerWithEmail(name, email.trim(), password, role);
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



  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Acesso ao STALO HUB" className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#121E36] text-[var(--tx)] border border-[#DCEEF7] dark:border-[#2A4068] rounded-3xl shadow-2xl max-w-md w-full p-6 sm:p-8 relative max-h-[92dvh] overflow-y-auto overscroll-contain animate-in fade-in zoom-in duration-200">
        <button
          aria-label="Fechar" onClick={closeAuthModal}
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
                onClick={() => {setTab('login');setError('')}}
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
                onClick={() => {setTab('register');setError('')}}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  tab === 'register'
                    ? 'bg-white dark:bg-[#121E36] text-[#9270E8] shadow-xs'
                    : 'text-[#5B6D85] dark:text-[#9FB4CF]'
                }`}
              >
                Cadastrar
              </button>
            </div>



            <form noValidate onSubmit={handleSubmit} className="space-y-4">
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
                    type="password" autoComplete={tab==='register'?'new-password':'current-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F4F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] text-xs sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[#9270E8]"
                  />
                </div>
              </div>

              {tab==='register'&&<p className="text-xs text-slate-500 dark:text-slate-300">Use pelo menos 8 caracteres na senha.</p>}
              {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white font-bold text-sm shadow-md transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Processando...' : tab === 'login' ? 'Entrar' : 'Criar minha conta'}
              </button>
            </form>

            {tab==='login'&&<><div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-gray-200 dark:border-gray-800" />
              <span className="flex-shrink mx-4 text-xs text-gray-400 uppercase">ou</span>
              <div className="flex-grow border-t border-gray-200 dark:border-gray-800" />
            </div>

            <button type="button" className="text-sm text-[#9270E8] w-full" onClick={async()=>{if(!email.trim())return setError('Preencha seu e-mail acima.');const r=await resetPassword(email.trim());setError(r.success?'Confira sua caixa de entrada para redefinir a senha.':r.error||'Não foi possível enviar.')}}>Esqueci minha senha</button></>}
          </div>
        )}
      </div>
    </div>, document.body
  );
};
