import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Database,
  Download,
  Droplets,
  Gauge,
  Globe,
  Layers,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stars,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { PWAInstallButton } from '../PWAInstallButton';
import { AppearanceMode, ThemeMode } from '../../types/hub';
import {
  StaloButton,
  StaloPanel,
  StaloSlideToConfirm,
  StaloSlider,
  StaloSwitch,
  StaloTabs,
  useStaloToast,
} from '../ui/StaloGlass';
import { triggerCircularThemeTransition } from '../ui/PremiumEffects';

function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const APPEARANCE_OPTIONS: {
  id: AppearanceMode;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ReactNode;
}[] = [
  {
    id: 'classic',
    title: 'Clássico',
    subtitle: 'Visual sólido, ultra leve e direto, sem camadas de vidro ou shaders GPU.',
    badge: 'Desempenho máximo',
    icon: <Layers className="w-5 h-5" />,
  },
  {
    id: 'liquid',
    title: 'Liquid Glass',
    subtitle: 'Transparência Liqui Design com reflexos suaves, profundidade e refração SVG.',
    badge: 'Equilibrado',
    icon: <Droplets className="w-5 h-5" />,
  },
  {
    id: 'liquid-webgl',
    title: 'Liquid Glass avançado com WebGL2',
    subtitle: 'Refração óptica física em tempo real, lentes deslizantes e molas elásticas por GPU.',
    badge: 'WebGL2 + GPU',
    icon: <Sparkles className="w-5 h-5" />,
  },
];

interface ThemePresetCard {
  id: string;
  label: string;
  desc: string;
  previewClass: string;
  icon: React.ReactNode;
  isActive: (theme: ThemeMode, appearance: AppearanceMode) => boolean;
  apply: () => Partial<{ theme: ThemeMode; appearance: AppearanceMode; reduceEffects: boolean }>;
}

const THEME_PRESETS: ThemePresetCard[] = [
  {
    id: 'preset_classic',
    label: 'Tema Clássico',
    desc: 'Sólido e nítido',
    previewClass: 'from-[#162544] to-[#0C172C]',
    icon: <Layers className="w-4 h-4" />,
    isActive: (_, app) => app === 'classic',
    apply: () => ({ appearance: 'classic' }),
  },
  {
    id: 'preset_light',
    label: 'Tema Claro',
    desc: 'Azul-bebê & branco',
    previewClass: 'from-[#DDF2FA] to-[#FFFFFF] text-slate-900',
    icon: <Sun className="w-4 h-4 text-amber-500" />,
    isActive: (theme) => theme === 'light',
    apply: () => ({ theme: 'light' }),
  },
  {
    id: 'preset_dark',
    label: 'Tema Escuro',
    desc: 'Marinho & violeta',
    previewClass: 'from-[#192948] to-[#0A162E]',
    icon: <Moon className="w-4 h-4 text-[#A78BFA]" />,
    isActive: (theme) => theme === 'dark',
    apply: () => ({ theme: 'dark' }),
  },
  {
    id: 'preset_liquid',
    label: 'Tema Liquid Glass',
    desc: 'Vidro translúcido',
    previewClass: 'from-[#7C5CE6]/80 via-[#4DA8DA]/70 to-[#192948]',
    icon: <Droplets className="w-4 h-4 text-sky-200" />,
    isActive: (_, app) => app === 'liquid' || app === 'liquid-webgl',
    apply: () => ({ appearance: 'liquid', reduceEffects: false }),
  },
  {
    id: 'preset_midnight',
    label: 'Tema Midnight',
    desc: 'Obsidian OLED',
    previewClass: 'from-[#090F24] to-[#02040A]',
    icon: <Stars className="w-4 h-4 text-sky-400" />,
    isActive: (theme) => theme === 'midnight',
    apply: () => ({ theme: 'midnight' }),
  },
];

const ACCENT_SWATCHES = [
  { name: 'Roxo STALO', hex: '#9270E8' },
  { name: 'Ciano Gráfica', hex: '#0EA5E9' },
  { name: 'Índigo Studio', hex: '#6366F1' },
  { name: 'Esmeralda', hex: '#10B981' },
  { name: 'Magenta CMYK', hex: '#EC4899' },
  { name: 'Âmbar Precisão', hex: '#F59E0B' },
];

export const HubSettingsView: React.FC = () => {
  const {
    settings,
    appearanceState,
    updateSettings,
    resetSettings,
    clearHistory,
    clearAllLocalData,
    storageStats,
    favorites,
    history,
    isOnline,
  } = useHub();
  const { isInstalled } = usePWAInstall();
  const { toast } = useStaloToast();

  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const notify = (
    title: string,
    description?: string,
    variant: 'success' | 'info' | 'danger' = 'success'
  ) => {
    toast({ title, description, variant });
  };

  const handleAppearanceChange = (mode: AppearanceMode) => {
    updateSettings({ appearance: mode, reduceEffects: mode === 'classic' ? settings.reduceEffects : false });
    const meta = APPEARANCE_OPTIONS.find((o) => o.id === mode);
    notify(
      `Modo ${meta?.title || mode} ativado`,
      mode === 'liquid-webgl' && !appearanceState.capabilities.webgl2
        ? 'Seu navegador não suporta WebGL2 — o fallback automático manterá a interface fluida.'
        : 'Preferência salva localmente. Artes e documentos exportados permanecem sem efeitos.',
      'info'
    );
  };

  const handleThemeChange = (nextTheme: ThemeMode, e?: React.MouseEvent<HTMLElement>) => {
    triggerCircularThemeTransition(
      e ?? null,
      () => updateSettings({ theme: nextTheme }),
      settings.reduceEffects
    );
  };

  const handleExportBackupJson = () => {
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      storageType: 'IndexedDB & LocalStorage (100% Local)',
      favorites,
      history,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stalo_hub_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    notify('Backup JSON exportado', 'Favoritos, histórico e preferências salvos em arquivo.');
  };

  const handleImportBackupJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const json = JSON.parse(evt.target?.result as string);
        if (json && typeof json === 'object') {
          if (Array.isArray(json.favorites)) {
            localStorage.setItem('stalo_hub_favorites_v1', JSON.stringify(json.favorites));
          }
          if (Array.isArray(json.history)) {
            localStorage.setItem('stalo_hub_history_v1', JSON.stringify(json.history));
          }
          if (json.settings && typeof json.settings === 'object') {
            localStorage.setItem('stalo_hub_settings_v1', JSON.stringify(json.settings));
          }
          notify('Backup restaurado', 'Recarregando dados locais...');
          setTimeout(() => window.location.reload(), 1200);
        } else {
          notify('Arquivo de backup inválido', undefined, 'danger');
        }
      } catch {
        notify('Erro ao ler arquivo JSON de backup', undefined, 'danger');
      }
    };
    reader.readAsText(file);
  };

  const caps = appearanceState.capabilities;

  return (
    <div className="space-y-6 max-w-3xl min-w-0">
      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#10203A] dark:text-white tracking-tight">
          Configurações & Aparência
        </h1>
        <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] mt-1">
          Personalize temas, cor principal, transparência Liquid Glass, intensidade das animações, desempenho e dados locais.
        </p>
      </div>

      {/* Aparência e Personalização Visual */}
      <StaloPanel refract className="p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#10203A] dark:text-white">
              Aparência & Temas
            </h2>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-0.5">
              Todas as preferências são salvas automaticamente. Artes, PDFs e exportações permanecem 100% preservados.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-[var(--ac-soft)] text-[var(--ac,#9270E8)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Artes 100% isoladas</span>
          </span>
        </div>

        {/* 5 Requested Theme Presets */}
        <div className="space-y-2.5">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Temas Rápidos
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {THEME_PRESETS.map((preset) => {
              const active = preset.isActive(settings.theme, settings.appearance);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={(e) => {
                    const patch = preset.apply();
                    triggerCircularThemeTransition(
                      e,
                      () => updateSettings(patch),
                      settings.reduceEffects
                    );
                    notify(`${preset.label} aplicado`, 'Preferência salva localmente.', 'info');
                  }}
                  className={`group text-left p-3 rounded-2xl border transition-all cursor-pointer flex flex-col gap-2 min-h-[88px] ${
                    active
                      ? 'border-[var(--ac,#9270E8)] bg-[var(--ac-soft)] shadow-sm'
                      : 'border-slate-200 dark:border-[#273C63] bg-white/70 dark:bg-[#121E36]/70 hover:border-[var(--ac,#9270E8)]/60'
                  }`}
                >
                  <div
                    className={`h-8 w-full rounded-xl bg-gradient-to-br flex items-center justify-between px-2.5 text-white border border-white/20 ${preset.previewClass}`}
                  >
                    {preset.icon}
                    {active && <Check className="w-3.5 h-3.5" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#10203A] dark:text-white truncate">
                      {preset.label}
                    </p>
                    <p className="text-[10px] text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                      {preset.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Paleta Base: Claro / Escuro / Midnight */}
        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#10203A] dark:text-white">
              Paleta de cor do sistema
            </p>
            <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
              Escolha entre Claro, Escuro ou Midnight (OLED profundo) com transição circular.
            </p>
          </div>
          <StaloTabs<ThemeMode>
            aria-label="Paleta de cor"
            size="md"
            value={settings.theme}
            onValueChange={(t) => handleThemeChange(t)}
            options={[
              { value: 'light', label: 'Claro', icon: <Sun className="w-3.5 h-3.5" /> },
              { value: 'dark', label: 'Escuro', icon: <Moon className="w-3.5 h-3.5" /> },
              { value: 'midnight', label: 'Midnight', icon: <Stars className="w-3.5 h-3.5" /> },
            ]}
          />
        </div>

        {/* Motor Visual: Clássico / Liquid Glass / WebGL2 */}
        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Motor Óptico da Interface
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {APPEARANCE_OPTIONS.map((opt) => {
              const selected = settings.appearance === opt.id;
              const isWebGLOption = opt.id === 'liquid-webgl';
              const webglUnavailable = isWebGLOption && !caps.webgl2;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleAppearanceChange(opt.id)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    selected
                      ? 'bg-[var(--ac-soft)] border-[var(--ac,#9270E8)] shadow-[0_10px_24px_-12px_rgba(var(--ac-rgb,146,112,232),0.55)]'
                      : 'bg-white/60 dark:bg-[#121E36]/60 border-[#DCEEF7] dark:border-[#273C63] hover:border-[var(--ac,#9270E8)]/60'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                          selected
                            ? 'bg-[var(--ac,#9270E8)] text-white'
                            : 'bg-[#DDF2FA] dark:bg-[#192948] text-[var(--ac,#9270E8)]'
                        }`}
                      >
                        {opt.icon}
                      </div>
                      {selected && (
                        <span className="w-5 h-5 rounded-full bg-[var(--ac,#9270E8)] text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-[#10203A] dark:text-white leading-snug">
                        {opt.title}
                      </p>
                      <p className="text-[11px] text-[#5B6D85] dark:text-[#9FB4CF] mt-1 leading-relaxed">
                        {opt.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-1 border-t border-current/10">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--ac,#9270E8)]">
                      {opt.badge}
                    </span>
                    {webglUnavailable && (
                      <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                        Fallback auto
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {appearanceState.fallbackActive && appearanceState.fallbackReason && (
            <div
              role="status"
              className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-300/70 dark:border-amber-700/50 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <p className="leading-relaxed">{appearanceState.fallbackReason}</p>
            </div>
          )}
        </div>

        {/* Personalização da Cor Principal */}
        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#10203A] dark:text-white flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[var(--ac,#9270E8)]" />
                <span>Cor principal da interface</span>
              </p>
              <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                Personalize botões, destaques, barra inferior e foco visual.
              </p>
            </div>
            <button
              type="button"
              onClick={() => updateSettings({ accentColor: '#9270E8' })}
              className="text-xs font-bold text-[var(--ac,#9270E8)] hover:underline cursor-pointer"
            >
              Padrão STALO
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_SWATCHES.map((swatch) => {
              const active = (settings.accentColor || '#9270E8').toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => updateSettings({ accentColor: swatch.hex })}
                  title={swatch.name}
                  aria-label={`Cor principal ${swatch.name}`}
                  className={`inline-flex items-center gap-2 h-10 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'border-[var(--ac,#9270E8)] bg-[var(--ac-soft)] text-[#10203A] dark:text-white'
                      : 'border-slate-200 dark:border-[#273C63] bg-white/75 dark:bg-[#121E36]/75 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shadow-inner shrink-0 flex items-center justify-center text-white"
                    style={{ backgroundColor: swatch.hex }}
                  >
                    {active && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span>{swatch.name}</span>
                </button>
              );
            })}

            <label className="inline-flex items-center gap-2 h-10 px-3 rounded-xl border border-slate-200 dark:border-[#273C63] bg-white/75 dark:bg-[#121E36]/75 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="color"
                value={settings.accentColor || '#9270E8'}
                onChange={(e) => updateSettings({ accentColor: e.target.value })}
                aria-label="Escolher cor personalizada"
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="font-mono uppercase">{settings.accentColor || '#9270E8'}</span>
            </label>
          </div>
        </div>

        {/* Sliders de Transparência e Intensidade das Animações */}
        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] grid grid-cols-1 sm:grid-cols-2 gap-5">
          <StaloSlider
            label="Transparência e refração do vidro"
            unit="%"
            min={25}
            max={100}
            step={5}
            value={settings.glassIntensity ?? 75}
            onChange={(val) => updateSettings({ glassIntensity: val })}
          />

          <StaloSlider
            label="Intensidade das animações"
            unit="%"
            min={0}
            max={100}
            step={5}
            value={settings.animationIntensity ?? 85}
            onChange={(val) => updateSettings({ animationIntensity: val })}
          />
        </div>

        {/* Reduzir efeitos visuais (Performance & Acessibilidade) */}
        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E]">
          <StaloSwitch
            checked={Boolean(settings.reduceEffects)}
            onChange={(checked) => updateSettings({ reduceEffects: checked })}
            label="Reduzir efeitos visuais (Modo Desempenho)"
            description="Desativa Aurora, desfoques pesados e transições complexas para maior fluidez e economia de bateria em celulares mais simples."
          />
          {caps.isLowPowerOrSoftware && !settings.reduceEffects && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              <Gauge className="w-3.5 h-3.5" />
              Dispositivo com perfil econômico detectado — ativar esta opção pode deixar a navegação ainda mais leve.
            </p>
          )}
        </div>

        {/* Outras preferências de layout */}
        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] space-y-4">
          <StaloSwitch
            checked={settings.sidebarCollapsed}
            onChange={(checked) => updateSettings({ sidebarCollapsed: checked })}
            label="Menu lateral recolhido por padrão"
            description="Mantém a barra lateral em ícones no desktop para ampliar o espaço das ferramentas."
          />

          <StaloSwitch
            checked={settings.compactCards}
            onChange={(checked) => updateSettings({ compactCards: checked })}
            label="Modo compacto nos cards do catálogo"
            description="Exibe mais ferramentas por tela ocultando as descrições longas nos grids."
          />
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E]">
          <StaloSlider
            label="Limite de aviso para arquivos grandes"
            unit=" MB"
            min={25}
            max={500}
            step={25}
            value={settings.maxUploadHintMb}
            onChange={(val) => updateSettings({ maxUploadHintMb: val })}
          />
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#10203A] dark:text-white flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-[var(--ac,#9270E8)]" />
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
      </StaloPanel>

      {/* Aplicativo e Uso Offline (PWA) */}
      <StaloPanel className="p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#10203A] dark:text-white flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[var(--ac,#9270E8)]" />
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
          O STALO HUB opera 100% no seu navegador via IndexedDB e LocalStorage. Nenhum arquivo de PDF, imagem ou dado de projeto é enviado a servidores externos. Instale como aplicativo nativo no celular ou desktop.
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#EDF6FB] dark:border-[#24395E]">
          <div className="text-xs space-y-0.5">
            <p className="font-semibold text-[#10203A] dark:text-white">
              Estado de instalação:{' '}
              <span className="text-[var(--ac,#9270E8)]">
                {isInstalled ? 'Instalado em modo aplicativo' : 'Executando via navegador'}
              </span>
            </p>
            <p className="text-[#5B6D85] dark:text-[#9FB4CF]">
              Carregamento sob demanda e suporte a áreas seguras iOS/Android ativos.
            </p>
          </div>
          <div className="shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </StaloPanel>

      {/* Histórico e Armazenamento Local */}
      <StaloPanel className="p-4 sm:p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#10203A] dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[var(--ac,#9270E8)]" />
            <span>Dados locais (IndexedDB e LocalStorage)</span>
          </h2>
          <span className="text-xs font-mono tabular-nums text-[#5B6D85] dark:text-[#8DD4EB] font-semibold">
            {formatStorageBytes(storageStats.usedBytes)} usados
          </span>
        </div>

        <StaloSwitch
          checked={settings.saveHistory}
          onChange={(checked) => updateSettings({ saveHistory: checked })}
          label="Registrar histórico de atividades"
          description="Salva localmente quais ferramentas foram usadas e contagens de arquivos processados."
        />

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] grid grid-cols-2 gap-3 sm:gap-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#F4FAFD]/80 dark:bg-[#121E36]/75 border border-[#DCEEF7] dark:border-[#273C63]">
            <p className="text-[#5B6D85] dark:text-[#9FB4CF]">Favoritos salvos</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white mt-0.5">
              {favorites.length}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#F4FAFD]/80 dark:bg-[#121E36]/75 border border-[#DCEEF7] dark:border-[#273C63]">
            <p className="text-[#5B6D85] dark:text-[#9FB4CF]">Registros no histórico</p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-[#10203A] dark:text-white mt-0.5">
              {history.length}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] flex flex-wrap items-center gap-2.5">
          <StaloButton
            variant="primary"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExportBackupJson}
            className="min-h-[40px]"
          >
            Exportar Backup (JSON)
          </StaloButton>

          <label className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-[#DCEEF7] dark:border-[#273C63] bg-white/70 dark:bg-[#192948]/70 hover:bg-[#EEF8FC] dark:hover:bg-[#22355B] text-xs font-semibold text-[#172554] dark:text-[#E2EDF8] cursor-pointer transition-colors">
            <Upload className="w-3.5 h-3.5" />
            <span>Importar Backup</span>
            <input type="file" accept="application/json" onChange={handleImportBackupJson} className="hidden" />
          </label>

          <StaloButton
            variant="secondary"
            size="sm"
            icon={<Trash2 className="w-3.5 h-3.5" />}
            className="min-h-[40px]"
            onClick={async () => {
              await clearHistory();
              notify('Histórico apagado', 'Todos os registros locais foram removidos.');
            }}
          >
            Limpar histórico
          </StaloButton>

          <StaloButton
            variant="secondary"
            size="sm"
            icon={<RotateCcw className="w-3.5 h-3.5" />}
            className="min-h-[40px]"
            onClick={() => {
              resetSettings();
              notify('Padrões restaurados', 'Preferências da interface redefinidas.');
            }}
          >
            Restaurar padrões
          </StaloButton>

          {!confirmResetAll ? (
            <button
              type="button"
              onClick={() => setConfirmResetAll(true)}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-rose-500/30 hover:bg-rose-500/10 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5 cursor-pointer sm:ml-auto"
            >
              <span>Apagar todos os dados locais</span>
            </button>
          ) : (
            <div className="w-full pt-2 flex justify-end">
              <StaloSlideToConfirm
                label="Deslize para apagar tudo"
                pendingLabel="Apagando..."
                successLabel="Dados limpos"
                destructive
                onCancel={() => setConfirmResetAll(false)}
                onConfirm={async () => {
                  await clearAllLocalData();
                  setConfirmResetAll(false);
                  notify('Dados locais apagados', 'Favoritos, histórico e ajustes foram limpos.');
                }}
              />
            </div>
          )}
        </div>
      </StaloPanel>
    </div>
  );
};
