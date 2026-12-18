import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { Lock, Mail, User, AlertTriangle, Sparkles } from 'lucide-react';
import { StaloButton, StaloModal, StaloTabs } from '../ui/StaloGlass';
import { HubLogo } from './HubLogo';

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

  React.useEffect(() => {
    setTab(authModalMode === 'register' ? 'register' : 'login');
    setPassword('');
    setError('');
  }, [isAuthModalOpen, authModalMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (loading) return;
    if (tab === 'register' && !name.trim()) return setError('Preencha seu nome completo.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Informe um e-mail válido.');
    if (!password || (tab === 'register' && password.length < 8)) {
      return setError(tab === 'register' ? 'Use pelo menos 8 caracteres na senha.' : 'Digite sua senha.');
    }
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

  return (
    <StaloModal
      open={isAuthModalOpen}
      onOpenChange={(open) => {
        if (!open) closeAuthModal();
      }}
    >
      {authModalMode === 'limit_reached' ? (
        <div className="space-y-5 text-center pt-2">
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

          <div className="space-y-2.5 pt-2 flex flex-col">
            <StaloButton
              variant="primary"
              size="lg"
              onClick={() => openAuthModal('register')}
              className="w-full"
            >
              Criar conta grátis (30 operações/dia)
            </StaloButton>
            <StaloButton
              variant="secondary"
              size="md"
              onClick={closeAuthModal}
              className="w-full"
            >
              Continuar navegando no modo visitante
            </StaloButton>
          </div>
        </div>
      ) : (
        <div className="space-y-5 pt-1 relative">
          {/* Subtle premium aurora header accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-6 inset-x-4 h-28 rounded-full blur-3xl opacity-30"
            style={{
              background:
                'radial-gradient(circle, var(--ac, #9270E8) 0%, rgba(141,212,235,0.6) 60%, transparent 100%)',
            }}
          />

          <div className="relative text-center space-y-2 flex flex-col items-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-2xl bg-[var(--ac-soft)] border border-[var(--ac,#9270E8)]/20 mb-0.5">
              <HubLogo compact />
              <span className="text-[11px] font-extrabold tracking-wide text-[var(--ac,#9270E8)] inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                STALO HUB
              </span>
            </div>
            <h3 className="text-2xl font-extrabold text-[#10203A] dark:text-white tracking-tight">
              {tab === 'login' ? 'Entrar na sua conta' : 'Criar conta gratuita'}
            </h3>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] max-w-xs">
              {tab === 'login'
                ? 'Acesse seu painel, preferências e histórico de produção gráfica'
                : 'Desbloqueie até 30 operações diárias e arquivos de até 100MB'}
            </p>
          </div>

          <div className="flex justify-center">
            <StaloTabs<'login' | 'register'>
              aria-label="Modo de autenticação"
              size="md"
              value={tab}
              onValueChange={(v) => {
                setTab(v);
                setError('');
              }}
              className="w-full justify-center"
              options={[
                { value: 'login', label: 'Entrar' },
                { value: 'register', label: 'Cadastrar' },
              ]}
            />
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
                      className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F4F9FC]/85 dark:bg-[#192948]/85 border border-[#DCEEF7] dark:border-[#273B61] text-base sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[var(--ac,#9270E8)] transition-colors"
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
                    className="w-full h-12 px-3 rounded-2xl bg-[#F4F9FC]/85 dark:bg-[#192948]/85 border border-[#DCEEF7] dark:border-[#273B61] text-base sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[var(--ac,#9270E8)] transition-colors"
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
                  className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F4F9FC]/85 dark:bg-[#192948]/85 border border-[#DCEEF7] dark:border-[#273B61] text-base sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[var(--ac,#9270E8)] transition-colors"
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
                  autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F4F9FC]/85 dark:bg-[#192948]/85 border border-[#DCEEF7] dark:border-[#273B61] text-base sm:text-sm text-[#10203A] dark:text-white focus:outline-hidden focus:border-[var(--ac,#9270E8)] transition-colors"
                />
              </div>
            </div>

            {tab === 'register' && (
              <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                Use pelo menos 8 caracteres na senha.
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 p-3 text-xs font-medium text-red-800 dark:text-red-300">
                {error}
              </p>
            )}

            <StaloButton
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading}
              className="w-full"
            >
              {loading ? 'Processando...' : tab === 'login' ? 'Entrar' : 'Criar minha conta'}
            </StaloButton>
          </form>

          {tab === 'login' && (
            <>
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-current/15" />
                <span className="flex-shrink mx-4 text-xs text-[#7E92AA] uppercase">ou</span>
                <div className="flex-grow border-t border-current/15" />
              </div>

              <button
                type="button"
                className="text-sm font-semibold text-[#9270E8] dark:text-[#A78BFA] hover:underline w-full cursor-pointer"
                onClick={async () => {
                  if (!email.trim()) return setError('Preencha seu e-mail acima.');
                  const r = await resetPassword(email.trim());
                  setError(
                    r.success
                      ? 'Confira sua caixa de entrada para redefinir a senha.'
                      : r.error || 'Não foi possível enviar.'
                  );
                }}
              >
                Esqueci minha senha
              </button>
            </>
          )}
        </div>
      )}
    </StaloModal>
  );
};
