import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, FolderOpen, Trash2, AlertCircle } from 'lucide-react';
import { getCategoryMeta, getToolById } from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubIcon } from './HubIcon';

export const HubHistoryView: React.FC = () => {
  const { history, totalFilesProcessed, openTool, clearHistory, navigateSection } = useHub();
  const [confirmClear, setConfirmClear] = useState(false);

  const handleConfirmClear = async () => {
    await clearHistory();
    setConfirmClear(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#10203A] dark:text-white tracking-tight">
            Histórico
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] mt-1">
            Registro local de ferramentas utilizadas e arquivos processados no navegador.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono tabular-nums text-[#5B6D85] dark:text-[#8DD4EB] font-semibold">
            {history.length} registro(s) · {totalFilesProcessed} arquivo(s)
          </span>

          {history.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] bg-white dark:bg-[#192948] hover:border-rose-500/40 text-xs font-semibold text-rose-600 dark:text-rose-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Limpar histórico</span>
            </button>
          )}

          {confirmClear && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmClear}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Confirmar limpeza
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="px-3 py-1.5 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] text-xs font-medium text-[#5B6D85] dark:text-[#9FB4CF] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {history.length === 0 ? (
        <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl mx-auto bg-[#DDF2FA] dark:bg-[#22355B] flex items-center justify-center text-[#9270E8] dark:text-[#8DD4EB]">
            <Clock className="w-6 h-6" />
          </div>
          <h2 className="text-sm font-bold text-[#10203A] dark:text-white">
            Histórico vazio
          </h2>
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] max-w-md mx-auto leading-relaxed">
            Suas ações recentes em ferramentas aparecem automaticamente aqui (apenas metadados locais; nenhum arquivo pesado é retido em disco).
          </p>
          <button
            type="button"
            onClick={() => navigateSection('todas_ferramentas')}
            className="px-4 py-2.5 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white text-xs font-semibold cursor-pointer"
          >
            Abrir catálogo
          </button>
        </div>
      ) : (
        <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow divide-y divide-[#EDF6FB] dark:divide-[#24395E] overflow-hidden">
          {history.map((entry) => {
            const tool = getToolById(entry.toolId);
            const category = getCategoryMeta(entry.category);
            const formattedDate = new Date(entry.timestamp).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={entry.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F5FAFD] dark:hover:bg-[#1F3257]/70 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#EAE1FF] dark:bg-[#9270E8]/22 flex items-center justify-center text-[#6F49D8] dark:text-[#C4B5FD] shrink-0">
                    <HubIcon name={tool?.iconName || 'FileText'} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#10203A] dark:text-white truncate">
                      {entry.toolName}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">
                      <span>{category.title}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{formattedDate}</span>
                      {entry.filesCount > 0 && (
                        <>
                          <span>·</span>
                          <span className="font-mono tabular-nums">
                            {entry.filesCount} arquivo(s)
                          </span>
                        </>
                      )}
                      {entry.detail && (
                        <>
                          <span>·</span>
                          <span className="truncate max-w-xs">{entry.detail}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      entry.status === 'sucesso'
                        ? 'text-[#1B7F6B] dark:text-[#8DD4EB]'
                        : entry.status === 'erro'
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-[#5B6D85] dark:text-[#9FB4CF]'
                    }`}
                  >
                    {entry.status === 'sucesso' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : entry.status === 'erro' ? (
                      <AlertCircle className="w-3.5 h-3.5" />
                    ) : (
                      <FolderOpen className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {entry.status === 'sucesso'
                        ? 'Concluído'
                        : entry.status === 'erro'
                        ? 'Erro'
                        : 'Aberto'}
                    </span>
                  </span>

                  {tool && (
                    <button
                      type="button"
                      onClick={() => openTool(tool)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#EAE1FF] dark:bg-[#9270E8]/22 hover:bg-[#DDD0FF] dark:hover:bg-[#9270E8]/35 text-xs font-bold text-[#6F49D8] dark:text-[#EAE1FF] transition-colors cursor-pointer"
                    >
                      <span>Abrir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
