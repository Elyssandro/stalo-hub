import { AppearanceMode } from '../types/hub';

export interface GraphicsCapabilities {
  webgl2: boolean;
  backdropFilter: boolean;
  svgBackdropFilter: boolean;
  reducedMotion: boolean;
  rendererName: string | null;
  isLowPowerOrSoftware: boolean;
}

let cachedCapabilities: GraphicsCapabilities | null = null;

export function detectGraphicsCapabilities(): GraphicsCapabilities {
  if (cachedCapabilities) return cachedCapabilities;

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      webgl2: false,
      backdropFilter: true,
      svgBackdropFilter: false,
      reducedMotion: false,
      rendererName: null,
      isLowPowerOrSoftware: false,
    };
  }

  // 1. Reduced motion check
  let reducedMotion = false;
  try {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    reducedMotion = false;
  }

  // 2. CSS backdrop-filter check
  let backdropFilter = false;
  try {
    backdropFilter =
      typeof CSS !== 'undefined' &&
      typeof CSS.supports === 'function' &&
      (CSS.supports('backdrop-filter', 'blur(8px)') ||
        CSS.supports('-webkit-backdrop-filter', 'blur(8px)'));
  } catch {
    backdropFilter = true;
  }

  // 3. Chromium SVG backdrop-filter refraction check (used by Liqui Design)
  let svgBackdropFilter = false;
  try {
    const ua = navigator.userAgent || '';
    const isChromium = /Chrome|Chromium|Edg|OPR|Brave/i.test(ua) && !/Firefox|FxiOS/i.test(ua);
    svgBackdropFilter = isChromium && backdropFilter;
  } catch {
    svgBackdropFilter = false;
  }

  // 4. WebGL2 hardware capability + shader compilation check (used by Liquid Glass UI)
  let webgl2 = false;
  let rendererName: string | null = null;
  let isLowPowerOrSoftware = false;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      failIfMajorPerformanceCaveat: false,
    });

    if (gl) {
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        rendererName = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '') || null;
      }

      if (rendererName && /SwiftShader|llvmpipe|Software|Microsoft Basic Render/i.test(rendererName)) {
        isLowPowerOrSoftware = true;
      }

      // Heuristic for low-power mobile/entry-level devices or data-saver mode
      try {
        const cores = navigator.hardwareConcurrency || 8;
        const navExt = navigator as Navigator & {
          deviceMemory?: number;
          connection?: { saveData?: boolean; effectiveType?: string };
        };
        const mem = navExt.deviceMemory;
        const saveData = Boolean(navExt.connection?.saveData);
        const slowNet =
          navExt.connection?.effectiveType === '2g' ||
          navExt.connection?.effectiveType === 'slow-2g';
        if (cores <= 4 || (typeof mem === 'number' && mem <= 3) || saveData || slowNet) {
          isLowPowerOrSoftware = true;
        }
      } catch {
        // Ignore
      }

      // Quick shader sanity check so broken drivers trigger clean fallback
      const vs = gl.createShader(gl.VERTEX_SHADER);
      if (vs) {
        gl.shaderSource(vs, '#version 300 es\nvoid main(){gl_Position=vec4(0.0);}');
        gl.compileShader(vs);
        webgl2 = Boolean(gl.getShaderParameter(vs, gl.COMPILE_STATUS));
        gl.deleteShader(vs);
      } else {
        webgl2 = true;
      }

      // Release temporary test context immediately
      const loseCtx = gl.getExtension('WEBGL_lose_context');
      loseCtx?.loseContext();
    }
  } catch {
    webgl2 = false;
  }

  cachedCapabilities = {
    webgl2,
    backdropFilter,
    svgBackdropFilter,
    reducedMotion,
    rendererName,
    isLowPowerOrSoftware,
  };

  return cachedCapabilities;
}

export interface ResolvedAppearance {
  requested: AppearanceMode;
  effective: AppearanceMode;
  fallbackActive: boolean;
  fallbackReason: string | null;
  capabilities: GraphicsCapabilities;
}

export function resolveEffectiveAppearance(
  requested: AppearanceMode,
  reduceEffects = false
): ResolvedAppearance {
  const capabilities = detectGraphicsCapabilities();

  if (reduceEffects) {
    return {
      requested,
      effective: 'classic',
      fallbackActive: requested !== 'classic',
      fallbackReason:
        requested !== 'classic'
          ? 'Modo de redução de efeitos visuais ativo para máximo desempenho.'
          : null,
      capabilities,
    };
  }

  if (requested === 'classic') {
    return {
      requested,
      effective: 'classic',
      fallbackActive: false,
      fallbackReason: null,
      capabilities,
    };
  }

  if (requested === 'liquid-webgl') {
    if (!capabilities.webgl2) {
      const next: AppearanceMode = capabilities.backdropFilter ? 'liquid' : 'classic';
      return {
        requested,
        effective: next,
        fallbackActive: true,
        fallbackReason: capabilities.backdropFilter
          ? 'WebGL2 não disponível neste dispositivo. Aplicando modo Liquid Glass padrão automaticamente.'
          : 'WebGL2 e transparência avançada indisponíveis. Aplicando modo Clássico automaticamente.',
        capabilities,
      };
    }

    if (capabilities.reducedMotion || capabilities.isLowPowerOrSoftware) {
      return {
        requested,
        effective: 'liquid',
        fallbackActive: true,
        fallbackReason: capabilities.reducedMotion
          ? 'Movimento reduzido ativo nas preferências do sistema. Usando Liquid Glass suave para maior conforto visual.'
          : 'Dispositivo com perfil econômico detectado. Aplicando Liquid Glass otimizado para manter fluidez.',
        capabilities,
      };
    }

    return {
      requested,
      effective: 'liquid-webgl',
      fallbackActive: false,
      fallbackReason: null,
      capabilities,
    };
  }

  // requested === 'liquid'
  if (!capabilities.backdropFilter) {
    return {
      requested,
      effective: 'classic',
      fallbackActive: true,
      fallbackReason:
        'Transparência por backdrop-filter não suportada neste navegador. Aplicando modo Clássico automaticamente.',
      capabilities,
    };
  }

  return {
    requested,
    effective: 'liquid',
    fallbackActive: false,
    fallbackReason: null,
    capabilities,
  };
}

export function getDefaultAppearanceMode(): AppearanceMode {
  const caps = detectGraphicsCapabilities();
  if (caps.webgl2 && !caps.reducedMotion && !caps.isLowPowerOrSoftware) {
    return 'liquid-webgl';
  }
  if (caps.backdropFilter) {
    return 'liquid';
  }
  return 'classic';
}

export function shouldUseHeavyShaders(reduceEffects = false): boolean {
  if (reduceEffects) return false;
  const caps = detectGraphicsCapabilities();
  return caps.webgl2 && !caps.reducedMotion && !caps.isLowPowerOrSoftware;
}

