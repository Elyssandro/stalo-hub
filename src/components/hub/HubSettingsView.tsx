import React, { useRef, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Globe,
  Moon,
  RotateCcw,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallButton } from '../PWAInstallButton';

function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const HubSettingsView: React.FC = () => {
  const {
    settings,
    updateSettings,
    resetSettings,
    clearHistory,
    clearAllLocalData,
    storageStats,
    favorites,
    history,
    totalFilesProcessed,
    restoreBackup,
    isOnline,
  } = useHub();
  const { isInstalled } = usePWAInstall();

  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#10203A] dark:text-white tracking-tight">
          Configurações
        </h1>
        <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] mt-1">
          Preferências locais do STALO HUB, aparência claro/escuro, histórico, modo offline (PWA) e armazenamento.
        </p>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-2xl bg-[#DDF2FA] dark:bg-[#8DD4EB]/15 border border-[#8DD4EB] dark:border-[#8DD4EB]/35 text-xs font-semibold text-[#145573] dark:text-[#DDF2FA] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Aparência e Navegação */}
      <section className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-5 sm:p-6 space-y-5">
        <h2 className="text-sm font-extrabold text-[#10203A] dark:text-white">
          Aparência e interface
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#10203A] dark:text-white">
              Tema da plataforma
            </p>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
              Alterne entre o tema claro azul-bebê & branco ou o tema escuro azul-marinho & grafite.
            </p>
          </div>
          <div className="inline-flex rounded-xl p-1 bg-[#EEF8FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273C63] self-start">
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'light' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-[#9270E8] text-white shadow-xs'
                  : 'text-[#465A75] dark:text-[#9FB4CF]'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Claro</span>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-[#9270E8] text-white shadow-xs'
                  : 'text-[#465A75] dark:text-[#9FB4CF]'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Escuro</span>
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#10203A] dark:text-white">
              Menu lateral recolhido por padrão
            </p>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
              Mantém a barra lateral em ícones no desktop para ampliar o espaço das ferramentas.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.sidebarCollapsed}
            onClick={() => updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
              settings.sidebarCollapsed ? 'bg-[#9270E8]' : 'bg-[#CDE5F0] dark:bg-[#2A4068]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.sidebarCollapsed ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#10203A] dark:text-white">
              Modo compacto nos cards do catálogo
            </p>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
              Exibe mais ferramentas por tela ocultando as descrições longas nos grids.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.compactCards}
            onClick={() => updateSettings({ compactCards: !settings.compactCards })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
              settings.compactCards ? 'bg-[#9270E8]' : 'bg-[#CDE5F0] dark:bg-[#2A4068]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.compactCards ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#10203A] dark:text-white flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA]" />
              <span>Idioma da interface</span>
            </p>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
              Padrão nativo do sistema.
            </p>
          </div>
          <span className="text-xs font-semibold text-[#172554] dark:text-[#DDF2FA] px-3 py-1.5 rounded-xl bg-[#EEF8FC] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273C63]">
            Português (Brasil)
          </span>
        </div>
      </section>

      {/* Aplicativo e Uso Offline (PWA) */}
      <section className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#10203A] dark:text-white flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA]" />
            <span>Aplicativo e Modo Offline (PWA)</span>
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              isOnline ? 'text-[#1B7F6B] dark:text-[#8DD4EB]' : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{isOnline ? 'Conectado' : 'Modo offline'}</span>
          </span>
        </div>

        <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] leading-relaxed">
          O STALO HUB 1.0 possui Manifesto Web e Service Worker configurados para instalação em desktop ou celular e cache offline das ferramentas locais (PDF, gráfica, imagens, ZIP e utilitários).
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EDF6FB] dark:border-[#24395E]">
          <div className="text-xs space-y-0.5">
            <p className="font-semibold text-[#10203A] dark:text-white">
              Estado de instalação:{' '}
              <span className="text-[#9270E8] dark:text-[#A78BFA]">
                {isInstalled ? 'Instalado em modo aplicativo' : 'Executando via navegador'}
              </span>
            </p>
            <p className="text-[#5B6D85] dark:text-[#9FB4CF]">
              Carregamento sob demanda (code-splitting) ativo para inicialização rápida.
            </p>
          </div>
          <div className="shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </section>

      {/* Backup e restauração */}
      <section className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-sm font-extrabold text-[#10203A] dark:text-white">Backup e restauração</h2>
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-1">
            Exporte ou recupere favoritos, histórico, preferências e contador de arquivos. Os arquivos processados pelas ferramentas não são incluídos.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              const backup = {
                format: 'stalo-hub-backup',
                version: 1,
                exportedAt: new Date().toISOString(),
                data: { favorites, history, settings, totalFilesProcessed },
              };
              const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `stalo-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
              link.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              showTempFeedback('Backup exportado com sucesso.');
            }}
            className="px-3.5 py-2 rounded-xl bg-[#9270E8] hover:bg-[#805DDB] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar backup
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              try {
                const parsed = JSON.parse(await file.text()) as unknown;
                await restoreBackup(parsed);
                showTempFeedback('Backup restaurado. Seus dados locais foram atualizados.');
              } catch (error) {
                showTempFeedback(error instanceof Error ? error.message : 'Não foi possível restaurar o backup.');
              } finally {
                event.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] text-xs font-semibold text-[#172554] dark:text-[#E2EDF8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Restaurar backup
          </button>
        </div>
      </section>

      {/* Histórico e Armazenamento Local */}
      <section className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-[#10203A] dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA]" />
            <span>Dados locais (IndexedDB e LocalStorage)</span>
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#5B6D85] dark:text-[#8DD4EB] font-semibold">
            {formatStorageBytes(storageStats.usedBytes)} usados
          </span>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#10203A] dark:text-white">
              Registrar histórico de atividades
            </p>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
              Salva localmente quais ferramentas foram usadas e contagens de arquivos processados.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.saveHistory}
            onClick={() => updateSettings({ saveHistory: !settings.saveHistory })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
              settings.saveHistory ? 'bg-[#9270E8]' : 'bg-[#CDE5F0] dark:bg-[#2A4068]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                settings.saveHistory ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] grid grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#F4FAFD] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273C63]">
            <p className="text-[#5B6D85] dark:text-[#9FB4CF]">Favoritos salvos</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white mt-0.5">
              {favorites.length}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F4FAFD] dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#273C63]">
            <p className="text-[#5B6D85] dark:text-[#9FB4CF]">Registros no histórico</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white mt-0.5">
              {history.length}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              await clearHistory();
              showTempFeedback('Histórico de atividades apagado.');
            }}
            className="px-3.5 py-2 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] text-xs font-semibold text-[#172554] dark:text-[#E2EDF8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Limpar histórico</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetSettings();
              showTempFeedback('Preferências restauradas ao padrão.');
            }}
            className="px-3.5 py-2 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] text-xs font-semibold text-[#172554] dark:text-[#E2EDF8] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restaurar padrões</span>
          </button>

          {!confirmResetAll ? (
            <button
              type="button"
              onClick={() => setConfirmResetAll(true)}
              className="px-3.5 py-2 rounded-xl border border-rose-500/30 hover:bg-rose-500/10 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Apagar todos os dados locais</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await clearAllLocalData();
                  setConfirmResetAll(false);
                  showTempFeedback('Todos os dados locais foram limpos.');
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Confirmar exclusão total
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetAll(false)}
                className="px-3.5 py-2 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] text-xs font-medium text-[#5B6D85] dark:text-[#9FB4CF] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
