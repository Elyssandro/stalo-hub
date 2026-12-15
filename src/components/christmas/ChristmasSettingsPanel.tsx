import React from 'react';
import { useChristmas, ChristmasIntensity, ChristmasMode } from './ChristmasContext';

export const ChristmasSettingsPanel: React.FC = () => {
  const { settings, updateSettings, isChristmasActive, restoreOriginal, openSettingsModal, setOpenSettingsModal } = useChristmas();

  return (
    <>
      {/* Floating Button */}
      <button
        onClick={() => setOpenSettingsModal(true)}
        title="Personalização de Natal — Stalo Hub"
        className="fixed bottom-6 right-6 z-50 bg-gradient-to-br from-[#C41E3A] to-[#046A38] text-white p-3.5 rounded-full shadow-2xl border-2 border-[#D4AF37] hover:scale-110 transition-all duration-300 flex items-center justify-center group ring-4 ring-[#D4AF37]/20"
      >
        <span className="text-xl group-hover:rotate-12 transition-transform duration-300">🎄</span>
        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-[#D4AF37] rounded-full animate-ping" />
        <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-[#D4AF37] rounded-full" />
      </button>

      {/* Modal Settings */}
      {openSettingsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#080F1E] text-[var(--tx)] border border-[#D4AF37]/60 rounded-3xl shadow-2xl max-w-lg w-full p-6 sm:p-8 relative overflow-hidden animate-in fade-in zoom-in duration-200">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-200 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <span className="text-2xl">🎄</span>
                <div>
                  <h3 className="text-lg font-bold text-[#046A38] dark:text-emerald-400">Personalização de Natal</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">STALO HUB — Christmas Edition 2026</p>
                </div>
              </div>
              <button
                onClick={() => setOpenSettingsModal(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white p-2 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div className="py-5 space-y-5 max-h-[65vh] overflow-y-auto pr-1">
              {/* Status Banner */}
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">Status do Tema Natalino</span>
                  <span className="text-xs text-emerald-600 dark:text-emerald-400">
                    {isChristmasActive ? '⭐ Ativo e Funcionando' : '⏸️ Inativo (fora do período automático)'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => updateSettings({ mode: 'enabled' })}
                    className={`px-3 py-1 text-xs font-bold rounded-lg ${
                      settings.mode === 'enabled' ? 'bg-[#046A38] text-white' : 'bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    Ativar
                  </button>
                  <button
                    onClick={() => updateSettings({ mode: 'auto' })}
                    className={`px-3 py-1 text-xs font-bold rounded-lg ${
                      settings.mode === 'auto' ? 'bg-[#D4AF37] text-gray-950' : 'bg-gray-200 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                  >
                    Auto
                  </button>
                </div>
              </div>

              {/* Intensity Levels */}
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-2 uppercase tracking-wide">
                  Nível de Intensidade
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['minimal', 'premium', 'magical'] as ChristmasIntensity[]).map(lvl => (
                    <button
                      key={lvl}
                      onClick={() => updateSettings({ intensity: lvl })}
                      className={`py-2 px-3 rounded-xl border text-xs font-bold capitalize transition-all ${
                        settings.intensity === lvl
                          ? 'bg-[#C41E3A] text-white border-amber-400 shadow-md'
                          : 'bg-gray-50 dark:bg-gray-900 border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      {lvl === 'minimal' ? 'Minimalista' : lvl === 'premium' ? 'Natal Premium' : 'Natal Mágico'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggle Switches */}
              <div className="space-y-3 pt-2">
                <span className="block text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">
                  Elementos Visuais
                </span>

                {[
                  { key: 'snow', label: 'Neve caindo na tela', icon: '❄️' },
                  { key: 'lights', label: 'Cordão de luzes no topo', icon: '💡' },
                  { key: 'santa', label: 'Papai Noel e trenó voador', icon: '🛷' },
                  { key: 'countdown', label: 'Contagem regressiva para o Natal', icon: '⏳' },
                  { key: 'audio', label: 'Música instrumental natalina', icon: '🎵' },
                ].map(({ key, label, icon }) => {
                  const val = Boolean(settings[key as keyof typeof settings]);
                  return (
                    <div key={key} className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-900/60 border border-gray-100 dark:border-gray-800">
                      <div className="flex items-center gap-2.5">
                        <span className="text-base">{icon}</span>
                        <span className="text-xs font-medium text-gray-800 dark:text-gray-200">{label}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={val}
                        onChange={e => updateSettings({ [key]: e.target.checked })}
                        className="w-4 h-4 accent-[#046A38] rounded cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-800 flex items-center justify-between gap-3">
              <button
                onClick={() => {
                  restoreOriginal();
                  setOpenSettingsModal(false);
                }}
                className="px-4 py-2 text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-colors"
              >
                Restaurar visual original
              </button>
              <button
                onClick={() => setOpenSettingsModal(false)}
                className="px-5 py-2.5 bg-[#046A38] text-white text-xs font-bold rounded-xl shadow hover:bg-[#062D21] transition-colors"
              >
                Salvar & Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
