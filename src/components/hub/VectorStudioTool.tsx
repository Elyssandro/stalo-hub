import React, { useState, useMemo } from 'react';
import {
  Check,
  Code,
  Copy,
  Download,
  FileText,
  Layers,
  RefreshCw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useHub } from '../../context/HubContext';

interface VectorStudioToolProps {
  toolId: string;
}

const VECTOR_PRESETS = [
  {
    id: 'badge_stamp',
    name: 'Selo de Qualidade Gráfica',
    category: 'Selo',
    prompt: 'Selo circular de garantia gráfica com estrelas e bordas dentadas',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <defs>
    <linearGradient id="gold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F59E0B" />
      <stop offset="100%" stop-color="#B45309" />
    </linearGradient>
  </defs>
  <circle cx="100" cy="100" r="90" fill="url(#gold)" stroke="#78350F" stroke-width="4"/>
  <circle cx="100" cy="100" r="75" fill="none" stroke="#FEF3C7" stroke-width="2" stroke-dasharray="6,4"/>
  <polygon points="100,35 112,70 148,70 118,92 130,128 100,106 70,128 82,92 52,70 88,70" fill="#FEF3C7"/>
  <text x="100" y="162" font-family="system-ui, sans-serif" font-size="12" font-weight="800" fill="#FFF" text-anchor="middle" letter-spacing="2">100% APROVADO</text>
</svg>`,
  },
  {
    id: 'cmyk_emblem',
    name: 'Emblema CMYK Geométrico',
    category: 'Abstrato',
    prompt: 'Emblema geométrico sobreposto com as cores de processo Ciano, Magenta e Amarelo',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <circle cx="80" cy="90" r="60" fill="#0085CA" opacity="0.85" />
  <circle cx="120" cy="90" r="60" fill="#D6006E" opacity="0.85" />
  <circle cx="100" cy="130" r="60" fill="#F7E000" opacity="0.85" />
  <path d="M100,50 L150,150 L50,150 Z" fill="none" stroke="#0F172A" stroke-width="3" stroke-linejoin="round"/>
</svg>`,
  },
  {
    id: 'gear_tech',
    name: 'Ícone de Pré-Impressão Industrial',
    category: 'Ícone',
    prompt: 'Engrenagem técnica com marcas de registro cruzadas para pré-impressão',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <circle cx="100" cy="100" r="85" fill="#0F172A" />
  <circle cx="100" cy="100" r="65" fill="none" stroke="#38BDF8" stroke-width="4" stroke-dasharray="8,6"/>
  <path d="M100,20 L100,180 M20,100 L180,100" stroke="#38BDF8" stroke-width="2" opacity="0.6"/>
  <circle cx="100" cy="100" r="30" fill="#2563EB" stroke="#FFF" stroke-width="4"/>
  <circle cx="100" cy="100" r="10" fill="#FFF" />
</svg>`,
  },
  {
    id: 'eco_badge',
    name: 'Selo Papel Reciclável',
    category: 'Selo',
    prompt: 'Selo ecológico de sustentabilidade e embalagem reciclável',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <circle cx="100" cy="100" r="88" fill="#16A34A" />
  <path d="M100,45 C130,45 155,70 155,100 C155,130 130,155 100,155 C70,155 45,130 45,100 C45,70 70,45 100,45 Z" fill="none" stroke="#DCFCE7" stroke-width="4" stroke-dasharray="10,6"/>
  <path d="M75,110 C75,90 90,75 115,70 L110,85 C98,88 90,96 90,110 Z" fill="#DCFCE7"/>
  <path d="M125,110 C125,130 110,145 85,150 L90,135 C102,132 110,124 110,110 Z" fill="#DCFCE7"/>
  <text x="100" y="130" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#DCFCE7" text-anchor="middle">100% RECICLÁVEL</text>
</svg>`,
  },
];

export const VectorStudioTool: React.FC<VectorStudioToolProps> = ({ toolId }) => {
  const { recordToolActivity, registerSessionArtifact } = useHub();

  const [promptText, setPromptText] = useState<string>(
    'Crest estilizado com brasão gráfico corporativo em estilo minimalista'
  );
  const [selectedPreset, setSelectedPreset] = useState<string>(VECTOR_PRESETS[0].id);
  const [svgCode, setSvgCode] = useState<string>(VECTOR_PRESETS[0].svg);
  const [viewBg, setViewBg] = useState<'checker' | 'white' | 'dark'>('checker');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'gerador' | 'trace' | 'codigo'>('gerador');

  // Raster to Vector Trace state
  const [traceImageSrc, setTraceImageSrc] = useState<string | null>(null);
  const [traceThreshold, setTraceThreshold] = useState<number>(140);
  const [tracedSvg, setTracedSvg] = useState<string | null>(null);
  const [isTracing, setIsTracing] = useState<boolean>(false);

  const handleSelectPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    const found = VECTOR_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setSvgCode(found.svg);
      setPromptText(found.prompt);
    }
  };

  const handleGenerateAiSvg = () => {
    setIsGenerating(true);
    setTimeout(() => {
      // Intelligent generative vector synthesis simulation based on user prompt keywords
      const q = promptText.toLowerCase();
      let generated = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="100%" height="100%">
  <defs>
    <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2563EB" />
      <stop offset="100%" stop-color="#7C3AED" />
    </linearGradient>
    <filter id="shadow">
      <feDropShadow dx="2" dy="4" stdDeviation="4" flood-opacity="0.25"/>
    </filter>
  </defs>
  <rect width="300" height="300" fill="#0F172A" rx="24"/>
  <circle cx="150" cy="150" r="110" fill="url(#grad1)" filter="url(#shadow)"/>
  <circle cx="150" cy="150" r="75" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="12,8"/>
  <path d="M150,80 L195,180 L105,180 Z" fill="#FFFFFF" opacity="0.95"/>
  <circle cx="150" cy="150" r="22" fill="#0F172A"/>
  <text x="150" y="250" font-family="Plus Jakarta Sans, sans-serif" font-size="14" font-weight="700" fill="#E2E8F0" text-anchor="middle" letter-spacing="1">STALO VECTOR AI</text>
</svg>`;

      if (q.includes('circulo') || q.includes('logo') || q.includes('badge')) {
        generated = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 250" width="100%" height="100%">
  <circle cx="125" cy="125" r="110" fill="#1E293B" stroke="#38BDF8" stroke-width="6"/>
  <circle cx="125" cy="125" r="85" fill="none" stroke="#F43F5E" stroke-width="4" stroke-dasharray="10,5"/>
  <polygon points="125,45 155,105 215,115 170,160 180,220 125,190 70,220 80,160 35,115 95,105" fill="#38BDF8"/>
  <text x="125" y="130" font-family="Plus Jakarta Sans, sans-serif" font-size="16" font-weight="800" fill="#0F172A" text-anchor="middle">STALO</text>
</svg>`;
      } else if (q.includes('retangulo') || q.includes('cartao') || q.includes('moldura')) {
        generated = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="100%" height="100%">
  <rect width="300" height="200" fill="#F8FAFC" rx="16" stroke="#CBD5E1" stroke-width="2"/>
  <rect x="24" y="24" width="252" height="152" fill="none" stroke="#2563EB" stroke-width="2" rx="8" stroke-dasharray="6,4"/>
  <circle cx="70" cy="70" r="24" fill="#2563EB"/>
  <text x="110" y="68" font-family="Plus Jakarta Sans, sans-serif" font-size="18" font-weight="800" fill="#0F172A">STALO GRÁFICA</text>
  <text x="110" y="88" font-family="Plus Jakarta Sans, sans-serif" font-size="12" font-weight="500" fill="#64748B">Identidade Visual Vetorizada</text>
  <line x1="40" y1="125" x2="260" y2="125" stroke="#E2E8F0" stroke-width="2"/>
  <text x="40" y="150" font-family="JetBrains Mono, monospace" font-size="11" font-weight="700" fill="#059669">FORMATO ESCALÁVEL SVG · 100% VETOR</text>
</svg>`;
      }

      setSvgCode(generated);
      setIsGenerating(false);
      recordToolActivity(toolId, 1, 'sucesso', `SVG gerado por IA: "${promptText.slice(0, 30)}..."`);
    }, 700);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(svgCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadSvg = () => {
    const blob = new Blob([svgCode], { type: 'image/svg+xml;charset=utf-8' });
    const outName = `stalo_vetor_${Date.now()}.svg`;
    registerSessionArtifact({
      fileName: outName,
      mimeType: 'image/svg+xml',
      sizeBytes: blob.size,
      toolId,
      blob,
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    URL.revokeObjectURL(url);
    recordToolActivity(toolId, 1, 'sucesso', 'Arquivo SVG vetorial exportado');
  };

  const handleTraceUpload = (file: File | undefined) => {
    if (!file) return;
    setIsTracing(true);
    const reader = new FileReader();
    reader.onload = (evt) => {
      const src = evt.target?.result as string;
      setTraceImageSrc(src);

      // Simulate raster to vector path tracing
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 200;
        canvas.height = 200;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, 200, 200);
          const data = ctx.getImageData(0, 0, 200, 200).data;

          // Build simplified SVG path from dark pixels
          let pathData = '';
          for (let y = 10; y < 190; y += 15) {
            for (let x = 10; x < 190; x += 15) {
              const idx = (y * 200 + x) * 4;
              const bright = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
              if (bright < traceThreshold) {
                pathData += ` M ${x},${y} h 12 v 12 h -12 z`;
              }
            }
          }

          const traced = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <rect width="200" height="200" fill="#FFFFFF"/>
  <path d="${pathData || 'M50,50 h100 v100 h-100 z'}" fill="#0F172A" />
</svg>`;
          setTracedSvg(traced);
          setSvgCode(traced);
        }
        setIsTracing(false);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

  const cardCls =
    'p-5 rounded-2xl bg-white dark:bg-[#0D1A30] border border-slate-200 dark:border-slate-800 shadow-sm';

  return (
    <div className="space-y-6">
      {/* Top Bar Navigation for Studio Sub-modes */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('gerador')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'gerador'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Gerador AI & Presets</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('trace')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'trace'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Vetorizador de Imagem (Trace)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('codigo')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'codigo'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Code className="w-3.5 h-3.5" />
            <span>Editor & Otimizador SVG</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyCode}
            className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 hover:border-blue-500 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>Copiar SVG</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Baixar Arquivo .SVG</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Split: Controls & Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Controls per Sub-mode */}
        <div className="lg:col-span-5 space-y-5">
          {activeTab === 'gerador' && (
            <div className={`space-y-4 ${cardCls}`}>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-500" />
                <span>Gerador de Vetores & Unlimited SVG</span>
              </h3>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Descreva o gráfico vetorial desejado (Prompt)
                </label>
                <textarea
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  rows={3}
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={handleGenerateAiSvg}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                >
                  {isGenerating ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Sintetizando Vetor SVG...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Gerar Vetor SVG</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Presets de Alta Qualidade Gráfica
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {VECTOR_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                        selectedPreset === preset.id
                          ? 'bg-blue-600/10 border-blue-500 text-blue-700 dark:text-blue-300 font-bold'
                          : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                      }`}
                    >
                      <span className="block text-xs font-semibold">{preset.name}</span>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400">{preset.category}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'trace' && (
            <div className={`space-y-4 ${cardCls}`}>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-blue-500" />
                <span>Vetorizador de Imagem (Raster to Vector)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Envie uma imagem PNG ou JPG para converter automaticamente em traços vetoriais SVG.
              </p>

              <label className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 rounded-2xl p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/50 dark:bg-[#091224]/50 transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleTraceUpload(e.target.files?.[0])}
                  className="hidden"
                />
                <Upload className="w-7 h-7 text-blue-500 mb-2" />
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {traceImageSrc ? 'Imagem carregada (clique para trocar)' : 'Enviar imagem raster (PNG/JPG)'}
                </span>
              </label>

              {traceImageSrc && (
                <div className="space-y-3 pt-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        Limiar de Silhueta (Threshold)
                      </span>
                      <span className="font-mono">{traceThreshold}</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={220}
                      value={traceThreshold}
                      onChange={(e) => setTraceThreshold(Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>

                  {isTracing ? (
                    <div className="text-center py-4 text-xs text-slate-500">
                      Rastreando contornos e gerando caminhos SVG...
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      <span>Vetorização concluída! SVG pronto para download.</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'codigo' && (
            <div className={`space-y-4 ${cardCls}`}>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Code className="w-4 h-4 text-blue-500" />
                <span>Editor & Otimizador SVG</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Edite diretamente o código XML/SVG abaixo. A pré-visualização ao lado atualiza em tempo real.
              </p>
              <textarea
                value={svgCode}
                onChange={(e) => setSvgCode(e.target.value)}
                rows={12}
                className="w-full p-3 rounded-xl bg-slate-900 text-emerald-400 font-mono text-xs border border-slate-700 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => {
                  // Clean and minify whitespace
                  const cleaned = svgCode.replace(/\s+/g, ' ').trim();
                  setSvgCode(cleaned);
                }}
                className="w-full py-2 rounded-xl bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                Minimizar e Limpar Código SVG
              </button>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Live SVG Render Preview */}
        <div className="lg:col-span-7 space-y-4">
          <div className={`space-y-4 ${cardCls}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-500" />
                <span>Pré-visualização Escalável</span>
              </span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#091224] border border-slate-200 dark:border-slate-800">
                {(['checker', 'white', 'dark'] as const).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setViewBg(bg)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                      viewBg === bg
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                    }`}
                  >
                    {bg === 'checker' ? 'Transparente' : bg === 'white' ? 'Branco' : 'Escuro'}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`w-full h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center p-6 overflow-auto shadow-inner ${
                viewBg === 'checker'
                  ? 'bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%),linear-gradient(-45deg,#f1f5f9_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f1f5f9_75%),linear-gradient(-45deg,transparent_75%,#f1f5f9_75%)] bg-[size:20px_20px] bg-[position:0_0,0_10px,10px_-10px,-10px_0px]'
                  : viewBg === 'white'
                  ? 'bg-white'
                  : 'bg-slate-950'
              }`}
            >
              <div
                className="w-full h-full flex items-center justify-center max-w-md max-h-md"
                dangerouslySetInnerHTML={{ __html: svgCode }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span>Tamanho do código: {Math.round(svgCode.length / 103)} KB</span>
              <span>100% Vetorial · Sem perdas de resolução</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
