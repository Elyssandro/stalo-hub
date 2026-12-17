import React, { useState } from 'react';
import { useAuth, UserTier } from '../../context/AuthContext';
import { HUB_TOOLS } from '../../core/catalog/toolCatalog';
import { Shield, Users, Wrench, Settings, BarChart3, Bell, Lock, Activity, Search, Trash2, Check, X, AlertCircle } from 'lucide-react';

type AdminTab =
  | 'overview'
  | 'users'
  | 'tools'
  | 'limits'
  | 'stats'
  | 'announcements'
  | 'settings'
  | 'security'
  | 'logs';

export const AdminDashboardView: React.FC = () => {
  const {
    currentUser,
    userTier,
    allUsers,
    toolConfigs,
    activityLogs,
    updateToolConfig,
    updateUserTierAdmin,
    updateUserRoleAdmin,
    deleteUserAdmin,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [searchTerm, setSearchTerm] = useState('');

  // Check admin permission
  const isAdmin = userTier === 'admin';

  if (!isAdmin) {
    return (
      <div className="rounded-[24px] bg-white dark:bg-[#192948] p-8 text-center space-y-4 shadow-xl border border-red-200 dark:border-red-900">
        <div className="w-16 h-16 bg-red-100 dark:bg-red-950/40 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
          <Shield className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-extrabold text-[#10203A] dark:text-white">Acesso Restrito</h2>
        <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] max-w-md mx-auto leading-relaxed">
          Esta área é restrita a administradores do sistema. Faça login com uma conta administrativa para acessar o painel em <code className="bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded text-[#9270E8]">/admin</code>.
        </p>
      </div>
    );
  }

  const filteredUsers = allUsers.filter(
    u => u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Admin Header Banner */}
      <div className="rounded-[24px] bg-gradient-to-r from-[#172554] via-[#1E3A5F] to-[#2E1065] text-white p-6 sm:p-8 shadow-xl border border-[#9270E8]/40 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <div className="inline-flex items-center gap-2 bg-[#9270E8]/30 border border-[#9270E8]/50 px-3 py-1 rounded-full text-xs font-bold text-purple-200">
            <Shield className="w-3.5 h-3.5" />
            <span>PAINEL ADMINISTRATIVO — STALO HUB</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Central de Controle & Operações</h1>
          <p className="text-xs sm:text-sm text-blue-200/80 max-w-xl">
            Gerencie usuários, configure limites operacionais, ferramentas do estúdio e monitore o desempenho da plataforma.
          </p>
        </div>

        <div className="flex items-center gap-3 bg-black/30 p-4 rounded-2xl border border-white/10 text-center">
          <div>
            <span className="block text-2xl font-extrabold font-mono text-[#8DD4EB]">{allUsers.length}</span>
            <span className="text-[11px] uppercase text-gray-300">Usuários</span>
          </div>
          <div className="w-px h-8 bg-white/20 mx-2" />
          <div>
            <span className="block text-2xl font-extrabold font-mono text-[#A78BFA]">{HUB_TOOLS.length}</span>
            <span className="text-[11px] uppercase text-gray-300">Ferramentas</span>
          </div>
        </div>
      </div>

      {/* Admin Navigation Tabs */}
      <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-none">
        {[
          { id: 'overview', label: 'Visão geral', icon: <BarChart3 className="w-4 h-4" /> },
          { id: 'users', label: 'Usuários', icon: <Users className="w-4 h-4" /> },
          { id: 'tools', label: 'Ferramentas', icon: <Wrench className="w-4 h-4" /> },
          { id: 'limits', label: 'Limites', icon: <Lock className="w-4 h-4" /> },
          { id: 'stats', label: 'Estatísticas', icon: <BarChart3 className="w-4 h-4" /> },
          { id: 'announcements', label: 'Avisos', icon: <Bell className="w-4 h-4" /> },
          { id: 'settings', label: 'Configurações', icon: <Settings className="w-4 h-4" /> },
          { id: 'security', label: 'Segurança', icon: <Shield className="w-4 h-4" /> },
          { id: 'logs', label: 'Logs', icon: <Activity className="w-4 h-4" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as AdminTab)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? 'bg-[#9270E8] text-white shadow-md'
                : 'bg-white dark:bg-[#192948] text-[#5B6D85] dark:text-[#9FB4CF] hover:bg-[#F4F9FC] dark:hover:bg-[#20355B]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#273B61] p-6 shadow-xl">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Indicadores Principais</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] space-y-1">
                <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">Total de Usuários</p>
                <p className="text-2xl font-extrabold font-mono text-[#10203A] dark:text-white">{allUsers.length}</p>
                <p className="text-[10px] text-emerald-600 font-bold">↑ 12% este mês</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] space-y-1">
                <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">Operações Hoje</p>
                <p className="text-2xl font-extrabold font-mono text-[#9270E8]">142</p>
                <p className="text-[10px] text-emerald-600 font-bold">↑ 8% vs ontem</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] space-y-1">
                <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">Ferramentas Ativas</p>
                <p className="text-2xl font-extrabold font-mono text-[#57B8DC]">{HUB_TOOLS.length}</p>
                <p className="text-[10px] text-gray-500 font-bold">100% operacionais</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] space-y-1">
                <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">Status Supabase</p>
                <p className="text-xl font-extrabold text-emerald-600">Conectado</p>
                <p className="text-[10px] text-gray-500 font-bold">RLS Ativo</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Gerenciamento de Usuários</h2>
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-[#7E92AA]" />
                <input
                  type="search"
                  placeholder="Pesquisar por nome ou e-mail..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] text-xs text-[#10203A] dark:text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-800 text-[#5B6D85]">
                    <th className="pb-3 font-bold">Usuário</th>
                    <th className="pb-3 font-bold">Cargo / Função</th>
                    <th className="pb-3 font-bold">Nível de Acesso</th>
                    <th className="pb-3 font-bold">Cadastrado em</th>
                    <th className="pb-3 font-bold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {filteredUsers.map((u) => {
                    const userTierVal = (u as any).tier || 'free';
                    return (
                      <tr key={u.id} className="hover:bg-gray-50 dark:hover:bg-[#121E36]/50">
                        <td className="py-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                              style={{ backgroundColor: u.avatarColor || '#9270E8' }}
                            >
                              {u.name.substring(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[#10203A] dark:text-white truncate">{u.name}</p>
                              <p className="text-[11px] text-[#5B6D85] truncate">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3">
                          <select
                            value={u.role}
                            onChange={(e) => updateUserRoleAdmin(u.id, e.target.value as any)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] text-xs font-semibold text-[#10203A] dark:text-white focus:outline-hidden focus:border-[#9270E8]"
                          >
                            <option value="Designer Gráfico">Designer Gráfico</option>
                            <option value="Operador de Impressão">Operador de Impressão</option>
                            <option value="Pré-Impressão / CTP">Pré-Impressão / CTP</option>
                            <option value="Orçamentos / Atendimento">Orçamentos / Atendimento</option>
                            <option value="Gerente de Produção">Gerente de Produção</option>
                          </select>
                        </td>
                        <td className="py-3">
                          <select
                            value={userTierVal}
                            onChange={(e) => updateUserTierAdmin(u.id, e.target.value as UserTier)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] text-xs font-semibold text-[#9270E8] dark:text-[#A78BFA] focus:outline-hidden focus:border-[#9270E8]"
                          >
                            <option value="visitor">Visitante</option>
                            <option value="free">Gratuito</option>
                            <option value="unlimited">Ilimitado</option>
                            <option value="admin">Administrador</option>
                          </select>
                        </td>
                        <td className="py-3 text-[#5B6D85] dark:text-[#9FB4CF]">
                          {new Date(u.createdAt).toLocaleDateString('pt-BR')}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => deleteUserAdmin(u.id)}
                            className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                            title="Excluir usuário"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'tools' && (
          <div className="space-y-5">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Gerenciamento de Ferramentas</h2>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
              Ative, desative ou configure limites individuais para cada ferramenta do ecossistema STALO HUB.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {HUB_TOOLS.slice(0, 8).map((tool) => {
                const config = toolConfigs[tool.id] || { enabled: true, maxFilesPerOp: 20 };
                return (
                  <div key={tool.id} className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273B61] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold text-[#10203A] dark:text-white">{tool.name}</h3>
                      <input
                        type="checkbox"
                        checked={config.enabled}
                        onChange={(e) => updateToolConfig(tool.id, { enabled: e.target.checked })}
                        className="w-4 h-4 accent-[#9270E8] cursor-pointer"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#5B6D85]">
                      <span>Máx. arquivos por operação:</span>
                      <input
                        type="number"
                        value={config.maxFilesPerOp}
                        onChange={(e) => updateToolConfig(tool.id, { maxFilesPerOp: Number(e.target.value) })}
                        className="w-16 h-7 px-2 bg-white dark:bg-[#192948] border rounded text-right font-mono"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'limits' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Limites Globais de Utilização</h2>
            <div className="space-y-3 max-w-xl">
              <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#10203A] dark:text-white">Visitantes (Sem Login)</p>
                  <p className="text-[11px] text-[#5B6D85]">5 operações/dia · 3 arquivos · 25 MB/arq</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">Ativo</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#10203A] dark:text-white">Usuários Cadastrados (Grátis)</p>
                  <p className="text-[11px] text-[#5B6D85]">30 operações/dia · 20 arquivos · 100 MB/arq</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-bold">Ativo</span>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'stats' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Estatísticas de Utilização</h2>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">Gráficos de crescimento e ferramentas mais populares.</p>
            <div className="p-6 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border text-center space-y-2">
              <BarChart3 className="w-12 h-12 text-[#9270E8] mx-auto" />
              <p className="text-sm font-bold text-[#10203A] dark:text-white">Relatório analítico em tempo real</p>
              <p className="text-xs text-[#5B6D85]">142 operações realizadas hoje com 100% de sucesso local.</p>
            </div>
          </div>
        )}

        {activeTab === 'announcements' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Avisos e Comunicados</h2>
            <div className="p-4 rounded-2xl bg-[#F4F9FC] dark:bg-[#121E36] border space-y-3">
              <p className="text-xs font-bold text-[#10203A] dark:text-white">Novo Comunicado Global</p>
              <input type="text" placeholder="Título do aviso" className="w-full h-10 px-3 bg-white dark:bg-[#192948] border rounded-xl text-xs" />
              <textarea placeholder="Mensagem..." className="w-full h-20 p-3 bg-white dark:bg-[#192948] border rounded-xl text-xs" />
              <button type="button" className="px-4 py-2 bg-[#9270E8] text-white rounded-xl text-xs font-bold">Publicar Aviso</button>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Configurações Gerais</h2>
            <div className="space-y-3 max-w-xl">
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#F4F9FC] dark:bg-[#121E36] border cursor-pointer">
                <span className="text-xs font-bold text-[#10203A] dark:text-white">Permitir novos cadastros</span>
                <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#9270E8]" />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#F4F9FC] dark:bg-[#121E36] border cursor-pointer">
                <span className="text-xs font-bold text-[#10203A] dark:text-white">Permitir acesso sem login (Visitantes)</span>
                <input type="checkbox" defaultChecked className="w-4 h-4 accent-[#9270E8]" />
              </label>
              <label className="flex items-center justify-between p-3 rounded-xl bg-[#F4F9FC] dark:bg-[#121E36] border cursor-pointer">
                <span className="text-xs font-bold text-[#10203A] dark:text-white">Modo manutenção geral</span>
                <input type="checkbox" className="w-4 h-4 accent-[#9270E8]" />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'security' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Segurança & Supabase RLS</h2>
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 space-y-2">
              <p className="font-bold">Políticas RLS ativas no PostgreSQL</p>
              <p>As tabelas <code className="bg-white/50 px-1 rounded">profiles</code>, <code className="bg-white/50 px-1 rounded">user_usage</code> e <code className="bg-white/50 px-1 rounded">tool_configs</code> estão protegidas por Row Level Security.</p>
            </div>
          </div>
        )}

        {activeTab === 'logs' && (
          <div className="space-y-4">
            <h2 className="text-lg font-extrabold text-[#10203A] dark:text-white">Registros de Atividades (Logs)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-gray-200 dark:border-gray-800 text-[#5B6D85]">
                    <th className="pb-3 font-bold">Data / Hora</th>
                    <th className="pb-3 font-bold">Usuário</th>
                    <th className="pb-3 font-bold">Ferramenta</th>
                    <th className="pb-3 font-bold">Arquivos</th>
                    <th className="pb-3 font-bold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800 font-mono">
                  {activityLogs.length > 0 ? (
                    activityLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-[#121E36]/50">
                        <td className="py-3 text-[#5B6D85]">{new Date(log.timestamp).toLocaleTimeString('pt-BR')}</td>
                        <td className="py-3 font-sans font-bold text-[#10203A] dark:text-white">{log.userName}</td>
                        <td className="py-3 text-[#9270E8]">{log.toolName}</td>
                        <td className="py-3">{log.filesCount} arq.</td>
                        <td className="py-3 text-right text-emerald-600 font-bold">Sucesso</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#5B6D85]">Nenhuma atividade registrada nesta sessão ainda.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
