import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Smartphone, CheckCircle, X, Laptop } from 'lucide-react';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  // If already installed (standalone mode)
  if (isInstalled) {
    if (compact) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#DDF2FA] dark:bg-[#8DD4EB]/15 border border-[#8DD4EB]/60 dark:border-[#8DD4EB]/30 text-[#14658A] dark:text-[#8DD4EB] text-xs font-semibold whitespace-nowrap">
          <CheckCircle className="w-3.5 h-3.5" />
          <span>App Instalado</span>
        </span>
      );
    }
    return (
      <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-white/80 dark:bg-[#1F3257] border border-[#8DD4EB]/60 dark:border-[#8DD4EB]/30 text-[#14658A] dark:text-[#8DD4EB] text-xs">
        <CheckCircle className="w-4 h-4 shrink-0" />
        <div className="leading-tight">
          <p className="font-bold text-[#10203A] dark:text-white text-[11px]">
            Modo Aplicativo Ativo
          </p>
          <p className="text-[10px] text-[#5B6D85] dark:text-[#9FB4CF]">
            Funciona localmente offline
          </p>
        </div>
      </div>
    );
  }

  // Chromium / Android / Desktop with beforeinstallprompt ready
  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center gap-1.5 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] font-semibold text-white transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2 text-xs w-full justify-center'
        }`}
        title="Instalar STALO HUB no computador ou celular para uso offline"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Instalar App</span>
      </button>
    );
  }

  // iOS Safari flow
  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className={`flex items-center gap-1.5 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] bg-[#F4F9FC] dark:bg-[#192948] hover:border-[#9270E8] text-[#172554] dark:text-[#E2EDF8] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            compact ? 'px-3 py-2 text-xs' : 'px-3 py-2 text-xs w-full justify-center'
          }`}
          title="Instalar STALO HUB no iPhone ou iPad"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#9270E8] dark:text-[#A78BFA]" />
          <span>Instalar no iOS</span>
        </button>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A162E]/60 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-[24px] bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] p-5 shadow-2xl text-[#10203A] dark:text-white">
              <div className="flex items-center justify-between pb-3 border-b border-[#EDF6FB] dark:border-[#24395E]">
                <h3 className="text-sm font-bold flex items-center gap-2 text-[#10203A] dark:text-white">
                  <Smartphone className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA]" />
                  <span>Instalar no iPhone / iPad</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1 rounded-lg text-[#5B6D85] hover:text-[#10203A] dark:text-[#9FB4CF] dark:hover:text-white cursor-pointer"
                  aria-label="Fechar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3.5 space-y-2.5 text-xs text-[#5B6D85] dark:text-[#CBE3F7] leading-relaxed">
                <p>
                  1. No Safari, toque no ícone de <strong>Compartilhar</strong> (quadrado com seta para cima).
                </p>
                <p>
                  2. Role as opções e escolha <strong>"Adicionar à Tela de Início"</strong>.
                </p>
                <p>
                  3. Toque em <strong>Adicionar</strong>. O STALO HUB ficará salvo e pronto para abrir offline a qualquer hora.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="mt-4 w-full rounded-xl bg-[#9270E8] py-2 text-xs font-semibold text-white hover:bg-[#7F5CE0] cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // Fallback for desktop browsers
  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className={`flex items-center gap-1.5 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] bg-white/85 dark:bg-[#192948] hover:border-[#9270E8] text-[#172554] dark:text-[#E2EDF8] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-3 py-2 text-xs' : 'px-3 py-2 text-xs w-full justify-center'
        }`}
        title="Como usar e instalar o STALO HUB offline"
      >
        <Download className="w-3.5 h-3.5 text-[#9270E8] dark:text-[#A78BFA]" />
        <span>Instalar App</span>
      </button>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A162E]/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-[24px] bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] p-5 shadow-2xl text-[#10203A] dark:text-white">
            <div className="flex items-center justify-between pb-3 border-b border-[#EDF6FB] dark:border-[#24395E]">
              <h3 className="text-sm font-bold flex items-center gap-2 text-[#10203A] dark:text-white">
                <Laptop className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA]" />
                <span>Instalação e Uso Offline (PWA)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 rounded-lg text-[#5B6D85] hover:text-[#10203A] dark:text-[#9FB4CF] dark:hover:text-white cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3.5 space-y-3 text-xs text-[#5B6D85] dark:text-[#CBE3F7] leading-relaxed">
              <div className="p-3 rounded-xl bg-[#DDF2FA] dark:bg-[#8DD4EB]/15 border border-[#8DD4EB]/60 dark:border-[#8DD4EB]/30 flex items-start gap-2.5">
                <CheckCircle className="w-4 h-4 text-[#14658A] dark:text-[#8DD4EB] shrink-0 mt-0.5" />
                <p className="text-[#10203A] dark:text-[#DDF2FA]">
                  <strong>Pronto para cache offline:</strong> Quando publicado em produção com Service Worker ativo, todas as ferramentas locais continuam funcionando mesmo sem internet.
                </p>
              </div>

              <div>
                <p className="font-bold text-[#10203A] dark:text-white mb-1.5">
                  Para instalar como aplicativo:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Google Chrome / Edge:</strong> Clique no ícone de instalação na barra de endereço (lado direito).
                  </li>
                  <li>
                    <strong>Celular (Android):</strong> No menu do navegador, toque em <em>"Instalar aplicativo"</em> ou <em>"Adicionar à tela inicial"</em>.
                  </li>
                  <li>
                    <strong>Celular (iOS / Safari):</strong> Toque em compartilhar e selecione <em>"Adicionar à Tela de Início"</em>.
                  </li>
                </ul>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="mt-4 w-full rounded-xl bg-[#9270E8] py-2 text-xs font-semibold text-white hover:bg-[#7F5CE0] cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </>
  );
};
