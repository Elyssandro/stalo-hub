import React, { Component, useEffect, useState } from 'react';
import { MeshGradient } from '@paper-design/shaders-react';
import { useHub } from '../../context/HubContext';
import { shouldUseHeavyShaders } from '../../lib/appearanceSupport';

class ShaderErrorBoundary extends Component<
  { children: React.ReactNode; fallback: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; fallback: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const SHADER_PALETTES = {
  dark: ['#07132b', '#1d4ed8', '#7c3aed', '#06b6d4', '#a78bfa'],
  midnight: ['#030612', '#1e3a8a', '#6d28d9', '#0891b2', '#8b5cf6'],
  light: ['#dbeafe', '#a5f3fc', '#ddd6fe', '#bfdbfe', '#c4b5fd'],
};

/**
 * STALO Glass animated liquid shader backdrop powered by @paper-design/shaders-react.
 * - Uses rich blue, purple, lilac, and cyan palettes tailored to Light, Dark, and Midnight themes.
 * - Automatically disables WebGL on low-power devices, classic mode, or reduced-effects mode.
 * - Pauses shader motion when the browser tab is hidden to preserve battery.
 */
export const StaloShaderBackground: React.FC = () => {
  const { appearanceState, settings } = useHub();
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const onVisibility = () => {
      setTabVisible(!document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  if (settings.reduceEffects || appearanceState.effective === 'classic') {
    return null;
  }

  const canRunShader = shouldUseHeavyShaders(settings.reduceEffects);
  const theme = settings.theme;
  const palette = SHADER_PALETTES[theme] || SHADER_PALETTES.dark;
  const animScale = Math.max(0, Math.min(1, (settings.animationIntensity ?? 85) / 100));
  const speed = tabVisible ? Number((0.26 * animScale).toFixed(3)) : 0;

  const cssFallback = (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <div
        className="stalo-aurora-orb-a absolute -top-[18%] -left-[10%] h-[54vh] w-[54vw] rounded-full opacity-35 dark:opacity-28 blur-[88px]"
        style={{
          background:
            'radial-gradient(circle, rgba(var(--ac-rgb, 146, 112, 232), 0.58) 0%, transparent 70%)',
        }}
      />
      <div
        className="stalo-aurora-orb-b absolute -bottom-[16%] -right-[10%] h-[52vh] w-[52vw] rounded-full opacity-32 dark:opacity-22 blur-[96px]"
        style={{
          background:
            'radial-gradient(circle, rgba(6, 182, 212, 0.52) 0%, transparent 70%)',
        }}
      />
    </div>
  );

  if (!canRunShader) {
    return cssFallback;
  }

  return (
    <ShaderErrorBoundary fallback={cssFallback}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      >
        <MeshGradient
          colors={palette}
          distortion={0.78}
          swirl={0.28}
          speed={speed}
          className="w-full h-full"
          style={{
            width: '100%',
            height: '100%',
            opacity: theme === 'light' ? 0.52 : theme === 'midnight' ? 0.42 : 0.55,
          }}
        />
        {/* Soft optical vignette to keep foreground typography at high contrast */}
        <div
          className={
            theme === 'light'
              ? 'absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-[#dff3fc]/35'
              : theme === 'midnight'
              ? 'absolute inset-0 bg-gradient-to-b from-[#02040a]/45 via-[#030612]/35 to-[#02040a]/65'
              : 'absolute inset-0 bg-gradient-to-b from-[#061024]/30 via-transparent to-[#071229]/55'
          }
        />
      </div>
    </ShaderErrorBoundary>
  );
};
