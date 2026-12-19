import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, WifiOff, X } from 'lucide-react';
import { useHub } from '../context/HubContext';
import {
  applyPWAUpdate,
  dismissNeedRefresh,
  dismissOfflineReady,
  getPWAStatusState,
  PWAStatusState,
  subscribePWAStatus,
} from '../lib/pwaEvents';
import { StaloButton, StaloPanel } from './ui/StaloGlass';

export const OfflineBanner: React.FC = () => {
  const { isOnline } = useHub();

  if (isOnline) return null;

  return (
    <StaloPanel
      role="status"
      aria-live="polite"
      className="mb-5 rounded-2xl bg-[#EAE1FF] dark:bg-[#9270E8]/20 border-[#9270E8]/40 px-4 py-3 flex items-start sm:items-center gap-3 text-xs"
    >
      <WifiOff className="w-4 h-4 text-[#6F49D8] dark:text-[#C4B5FD] shrink-0 mt-0.5 sm:mt-0" />
      <p className="text-[#172554] dark:text-[#EAE1FF] leading-relaxed">
        <strong>Modo offline ativo:</strong> Você está sem conexão com a internet. Todas as ferramentas locais (PDF, gráfica, imagens, arquivos, utilitários e recursos inteligentes locais) seguem operando normalmente no dispositivo.
      </p>
    </StaloPanel>
  );
};

export const PWAUpdateToast: React.FC = () => {
  const [pwaState, setPwaState] = useState<PWAStatusState>(() => getPWAStatusState());

  useEffect(() => {
    return subscribePWAStatus(setPwaState);
  }, []);

  if (!pwaState.needRefresh && !pwaState.offlineReady) {
    return null;
  }

  return (
    <div className="fixed bottom-24 md:bottom-5 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] space-y-2">
      {pwaState.needRefresh && (
        <StaloPanel
          refract
          radius={20}
          role="dialog"
          aria-label="Atualização disponível"
          className="border-[#9270E8]/50 shadow-2xl p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <RefreshCw className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-[#10203A] dark:text-white">
                  Nova versão do STALO HUB pronta
                </p>
                <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5 leading-relaxed">
                  Atualize para aplicar as otimizações mais recentes e o novo cache offline.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissNeedRefresh}
              className="p-1 rounded-lg text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white cursor-pointer"
              aria-label="Fechar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-2">
            <StaloButton variant="secondary" size="sm" onClick={dismissNeedRefresh}>
              Depois
            </StaloButton>
            <StaloButton
              variant="primary"
              size="sm"
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => applyPWAUpdate()}
            >
              Atualizar agora
            </StaloButton>
          </div>
        </StaloPanel>
      )}

      {pwaState.offlineReady && !pwaState.needRefresh && (
        <StaloPanel
          refract
          radius={18}
          role="status"
          aria-live="polite"
          className="border-[#8DD4EB] dark:border-[#8DD4EB]/40 shadow-xl px-4 py-3 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#1B7F6B] dark:text-[#8DD4EB] shrink-0" />
            <p className="text-xs text-[#10203A] dark:text-white font-semibold truncate">
              STALO HUB pronto para uso offline.
            </p>
          </div>
          <button
            type="button"
            onClick={dismissOfflineReady}
            className="p-1 rounded-lg text-[#7E92AA] hover:text-[#10203A] dark:hover:text-white cursor-pointer shrink-0"
            aria-label="Dispensar"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </StaloPanel>
      )}
    </div>
  );
};
