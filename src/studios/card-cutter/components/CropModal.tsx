import React, { useState, useEffect, useRef } from 'react';
import { X, Check, Wand2, RotateCcw, Lock, Unlock, Eye, Sparkles, ScanLine, Layers } from 'lucide-react';
import { AutoCropStrategy, CardItem, CropBox } from '../types/card';
import { analyzeCardImage, CardBoundsAnalysis } from '../utils/imageProcessing';

interface CropModalProps {
  card: CardItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveCrop: (cardId: string, cropBox: CropBox, cropMode: 'none' | 'auto' | 'manual', applyToAll?: boolean) => void;
  cardWidthMm: number;
  cardHeightMm: number;
}

const DEFAULT_CROP: CropBox = { x: 0, y: 0, width: 1, height: 1 };

export const CropModal: React.FC<CropModalProps> = ({
  card,
  isOpen,
  onClose,
  onSaveCrop,
  cardWidthMm,
  cardHeightMm,
}) => {
  const [cropBox, setCropBox] = useState<CropBox>(card?.cropBox || DEFAULT_CROP);
  const [cropMode, setCropMode] = useState<'none' | 'auto' | 'manual'>(card?.cropMode || 'none');
  const [strategy, setStrategy] = useState<AutoCropStrategy>('smart-card');
  const [analysis, setAnalysis] = useState<CardBoundsAnalysis | null>(null);
  const [showZonesOverlay, setShowZonesOverlay] = useState(true);
  const [lockAspect, setLockAspect] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [previewMode, setPreviewMode] = useState<'split' | 'crop-only'>('split');

  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const activeHandleRef = useRef<string | null>(null);
  const dragStartRef = useRef<{ clientX: number; clientY: number; initialBox: CropBox }>({
    clientX: 0,
    clientY: 0,
    initialBox: cropBox,
  });

  useEffect(() => {
    if (!card) return;
    setCropBox(card.cropBox);
    setCropMode(card.cropMode);
    setAnalysis(null);
  }, [card]);

  // Run lightweight background/border/artwork analysis when opening a card
  useEffect(() => {
    if (!isOpen || !card) return;
    let cancelled = false;
    analyzeCardImage(card.originalUrl, {
      strategy,
      targetAspectRatio: cardWidthMm / cardHeightMm,
    }).then((res) => {
      if (!cancelled) setAnalysis(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, card?.id, card?.originalUrl]);

  if (!isOpen || !card) return null;

  const targetRatio = cardWidthMm / cardHeightMm;

  const handleAutoDetect = async (chosenStrategy: AutoCropStrategy = strategy) => {
    if (!card) return;
    setStrategy(chosenStrategy);
    setIsDetecting(true);
    try {
      const res = await analyzeCardImage(card.originalUrl, {
        strategy: chosenStrategy,
        targetAspectRatio: targetRatio,
      });
      setAnalysis(res);
      setCropBox(res.cropBox);
      setCropMode('auto');
      if (chosenStrategy === 'aspect-safe') {
        setLockAspect(true);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsDetecting(false);
    }
  };

  const handleReset = () => {
    setCropBox({ x: 0, y: 0, width: 1, height: 1 });
    setCropMode('none');
  };

  // Pointer drag for handles
  const onPointerDownHandle = (e: React.PointerEvent, handle: string) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeHandleRef.current = handle;
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      initialBox: { ...cropBox },
    };
    setCropMode('manual');
  };

  const onPointerMoveContainer = (e: React.PointerEvent) => {
    if (!activeHandleRef.current || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const deltaX = (e.clientX - dragStartRef.current.clientX) / rect.width;
    const deltaY = (e.clientY - dragStartRef.current.clientY) / rect.height;
    const init = dragStartRef.current.initialBox;

    const newBox = { ...init };
    const handle = activeHandleRef.current;

    if (handle === 'move') {
      newBox.x = Math.max(0, Math.min(1 - init.width, init.x + deltaX));
      newBox.y = Math.max(0, Math.min(1 - init.height, init.y + deltaY));
    } else {
      if (handle.includes('e')) {
        newBox.width = Math.max(0.1, Math.min(1 - init.x, init.width + deltaX));
      }
      if (handle.includes('s')) {
        newBox.height = Math.max(0.1, Math.min(1 - init.y, init.height + deltaY));
      }
      if (handle.includes('w')) {
        const potentialW = init.width - deltaX;
        if (potentialW >= 0.1 && init.x + deltaX >= 0) {
          newBox.x = init.x + deltaX;
          newBox.width = potentialW;
        }
      }
      if (handle.includes('n')) {
        const potentialH = init.height - deltaY;
        if (potentialH >= 0.1 && init.y + deltaY >= 0) {
          newBox.y = init.y + deltaY;
          newBox.height = potentialH;
        }
      }

      if (lockAspect) {
        // Enforce aspect ratio
        const imgRatio = card.originalWidth / card.originalHeight;
        const desiredCropRatio = targetRatio / imgRatio;
        newBox.height = newBox.width / desiredCropRatio;
        if (newBox.y + newBox.height > 1) {
          newBox.height = 1 - newBox.y;
          newBox.width = newBox.height * desiredCropRatio;
        }
      }
    }

    setCropBox(newBox);
  };

  const onPointerUpContainer = () => {
    activeHandleRef.current = null;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-neutral-900 border border-neutral-800 rounded-2xl flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-neutral-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-neutral-100 flex items-center gap-2">
              <span>Recorte Inteligente da Carta: {card.name}</span>
              <span className="text-xs font-mono text-neutral-400">
                {card.originalWidth} × {card.originalHeight} px
              </span>
            </h3>
            <p className="text-xs text-neutral-400">
              Detecção de bordas Sobel com separação entre fundo, borda da carta e arte interna.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-5 py-2.5 bg-neutral-950/60 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => handleAutoDetect('smart-card')}
              disabled={isDetecting}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors border ${
                cropMode === 'auto' && strategy === 'smart-card'
                  ? 'text-neutral-950 bg-amber-400 border-amber-300 font-semibold'
                  : 'text-amber-300 bg-amber-500/20 hover:bg-amber-500/30 border-amber-500/30'
              }`}
              title="Remove fundo/scanner preservando a borda original e elementos visuais da carta"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>{isDetecting && strategy === 'smart-card' ? 'Analisando...' : 'Auto: Carta Completa'}</span>
            </button>

            <button
              onClick={() => handleAutoDetect('artwork-only')}
              disabled={isDetecting || (analysis !== null && !analysis.hasCardBorder)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition-colors border ${
                cropMode === 'auto' && strategy === 'artwork-only'
                  ? 'text-neutral-950 bg-cyan-400 border-cyan-300 font-semibold'
                  : 'text-cyan-300 bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-500/30 disabled:opacity-40 disabled:pointer-events-none'
              }`}
              title={
                analysis && !analysis.hasCardBorder
                  ? 'Nenhuma borda externa uniforme detectada nesta carta'
                  : 'Remove fundo E a borda externa uniforme, isolando a arte interna'
              }
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto: Apenas Arte</span>
            </button>

            <button
              onClick={() => handleAutoDetect('aspect-safe')}
              disabled={isDetecting}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition-colors border ${
                cropMode === 'auto' && strategy === 'aspect-safe'
                  ? 'text-neutral-950 bg-emerald-400 border-emerald-300 font-semibold'
                  : 'text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/30'
              }`}
              title={`Ajusta os limites detectados exatamente para a proporção ${cardWidthMm}×${cardHeightMm} mm`}
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>Auto: Proporção {cardWidthMm}×{cardHeightMm}</span>
            </button>

            <button
              onClick={handleReset}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium text-neutral-300 bg-neutral-800 hover:bg-neutral-700 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Sem Recorte</span>
            </button>

            <button
              onClick={() => setLockAspect(!lockAspect)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md font-medium transition-colors ${
                lockAspect
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  : 'bg-neutral-800 text-neutral-400 hover:text-neutral-200'
              }`}
            >
              {lockAspect ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>Travar Proporção</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {analysis?.artworkBox && (
              <button
                type="button"
                onClick={() => setShowZonesOverlay(!showZonesOverlay)}
                className={`flex items-center gap-1 px-2 py-1 rounded transition-colors ${
                  showZonesOverlay
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                    : 'bg-neutral-800 text-neutral-400 hover:text-white'
                }`}
                title="Exibe o contorno da arte interna detectado dentro da borda da carta"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Zonas</span>
              </button>
            )}

            <button
              onClick={() => setPreviewMode(previewMode === 'split' ? 'crop-only' : 'split')}
              className="flex items-center gap-1 text-neutral-300 hover:text-white"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewMode === 'split' ? 'Antes / Depois' : 'Apenas Ajuste'}</span>
            </button>
          </div>
        </div>

        {/* Detection Analysis Diagnostics Bar */}
        {analysis && (
          <div className="px-5 py-1.5 bg-neutral-900/90 border-b border-neutral-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    analysis.confidence >= 80
                      ? 'bg-emerald-400'
                      : analysis.confidence >= 55
                      ? 'bg-amber-400'
                      : 'bg-neutral-500'
                  }`}
                />
                <span>
                  Confiança da detecção:{' '}
                  <strong className="text-neutral-200 font-mono">{analysis.confidence}%</strong>
                </span>
              </span>
              <span>·</span>
              <span>
                Fundo externo:{' '}
                <strong className={analysis.hasBackground ? 'text-emerald-300' : 'text-neutral-400'}>
                  {analysis.hasBackground ? 'Detectado e isolado' : 'Full-bleed / Sem margem'}
                </strong>
              </span>
              <span>·</span>
              <span>
                Borda impressa:{' '}
                <strong className={analysis.hasCardBorder ? 'text-cyan-300' : 'text-neutral-400'}>
                  {analysis.hasCardBorder
                    ? `Detectada (~${analysis.borderThicknessPct}%)`
                    : 'Sem borda uniforme'}
                </strong>
              </span>
            </div>
            {analysis.edgeStrength > 0 && (
              <span className="font-mono text-[10px] text-neutral-500">
                Sobel grad: {analysis.edgeStrength}
              </span>
            )}
          </div>
        )}

        {/* Editor Body */}
        <div
          ref={containerRef}
          onPointerMove={onPointerMoveContainer}
          onPointerUp={onPointerUpContainer}
          className="flex-1 overflow-auto p-4 sm:p-6 bg-neutral-950 flex items-center justify-center select-none"
        >
          <div className="flex flex-col md:flex-row items-center justify-center gap-6 max-h-full">
            {/* Interactive Image Frame */}
            <div className="relative inline-block max-h-[60vh] max-w-full shadow-2xl rounded border border-neutral-800 bg-neutral-900">
              <img
                ref={imgRef}
                src={card.originalUrl}
                alt={card.name}
                className="max-h-[60vh] max-w-full object-contain pointer-events-none block"
              />

              {/* Detected Inner Artwork Zone Indicator (Cyan dashed) */}
              {showZonesOverlay && analysis?.artworkBox && (
                <div
                  style={{
                    left: `${analysis.artworkBox.x * 100}%`,
                    top: `${analysis.artworkBox.y * 100}%`,
                    width: `${analysis.artworkBox.width * 100}%`,
                    height: `${analysis.artworkBox.height * 100}%`,
                  }}
                  className="absolute border border-dashed border-cyan-400/80 pointer-events-none z-10"
                >
                  <span className="absolute top-0.5 left-1 text-[9px] font-mono bg-cyan-950/85 text-cyan-300 px-1 rounded">
                    Arte Interna
                  </span>
                </div>
              )}

              {/* Crop box overlay */}
              <div
                style={{
                  left: `${cropBox.x * 100}%`,
                  top: `${cropBox.y * 100}%`,
                  width: `${cropBox.width * 100}%`,
                  height: `${cropBox.height * 100}%`,
                }}
                className="absolute border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] cursor-move touch-none z-20"
                onPointerDown={(e) => onPointerDownHandle(e, 'move')}
              >
                {/* 3x3 Rule of thirds guide lines */}
                <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3 opacity-30">
                  <div className="border-r border-b border-amber-300"></div>
                  <div className="border-r border-b border-amber-300"></div>
                  <div className="border-b border-amber-300"></div>
                  <div className="border-r border-b border-amber-300"></div>
                  <div className="border-r border-b border-amber-300"></div>
                  <div className="border-b border-amber-300"></div>
                  <div className="border-r border-amber-300"></div>
                  <div className="border-r border-amber-300"></div>
                  <div></div>
                </div>

                {/* 4 Corner Handles */}
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 'nw')}
                  className="absolute -top-2.5 -left-2.5 w-5 h-5 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-nwse-resize shadow"
                />
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 'ne')}
                  className="absolute -top-2.5 -right-2.5 w-5 h-5 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-nesw-resize shadow"
                />
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 'sw')}
                  className="absolute -bottom-2.5 -left-2.5 w-5 h-5 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-nesw-resize shadow"
                />
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 'se')}
                  className="absolute -bottom-2.5 -right-2.5 w-5 h-5 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-nwse-resize shadow"
                />

                {/* 4 Edge Handles */}
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 'n')}
                  className="absolute -top-2 left-1/2 -translate-x-1/2 w-8 h-3.5 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-ns-resize shadow"
                />
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 's')}
                  className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-8 h-3.5 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-ns-resize shadow"
                />
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 'w')}
                  className="absolute -left-2 top-1/2 -translate-y-1/2 w-3.5 h-8 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-ew-resize shadow"
                />
                <div
                  onPointerDown={(e) => onPointerDownHandle(e, 'e')}
                  className="absolute -right-2 top-1/2 -translate-y-1/2 w-3.5 h-8 bg-amber-400 rounded-sm border-2 border-neutral-900 cursor-ew-resize shadow"
                />
              </div>
            </div>

            {/* Live Crop Result Preview */}
            {previewMode === 'split' && (
              <div className="flex flex-col items-center">
                <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-2">
                  Resultado do Recorte
                </span>
                <div
                  className="relative overflow-hidden rounded-lg shadow-xl border-2 border-amber-400/60 bg-neutral-900"
                  style={{
                    width: 180,
                    height: 180 / (cardWidthMm / cardHeightMm),
                  }}
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      backgroundImage: `url(${card.originalUrl})`,
                      backgroundPosition: `${(cropBox.x / (1 - cropBox.width || 1)) * 100}% ${(cropBox.y / (1 - cropBox.height || 1)) * 100}%`,
                      backgroundSize: `${(1 / cropBox.width) * 100}% ${(1 / cropBox.height) * 100}%`,
                      backgroundRepeat: 'no-repeat',
                    }}
                  />
                </div>
                <span className="text-[11px] text-neutral-500 mt-2">
                  {Math.round(card.originalWidth * cropBox.width)} × {Math.round(card.originalHeight * cropBox.height)} px
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-neutral-900 border-t border-neutral-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-neutral-400">
            Modo atual:{' '}
            <strong className="text-neutral-200">
              {cropMode === 'auto' ? 'Recorte Automático Inteligente' : cropMode === 'manual' ? 'Recorte Manual' : 'Sem Recorte'}
            </strong>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onSaveCrop(card.id, cropBox, cropMode, true)}
              className="px-3 py-1.5 text-xs font-medium text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-750 border border-neutral-700 rounded-lg transition-colors"
            >
              Aplicar a Todas as Cartas
            </button>

            <button
              onClick={() => {
                onSaveCrop(card.id, cropBox, cropMode, false);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>Salvar Recorte</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
