import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pipette } from 'lucide-react';
import { hexToRgb, hsvToRgb, rgbToHex, rgbToHsv } from '../../lib/utilitiesEngine';

interface ColorSpectrumPickerProps {
  r: number;
  g: number;
  b: number;
  onChange: (r: number, g: number, b: number) => void;
}

declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

export const ColorSpectrumPicker: React.FC<ColorSpectrumPickerProps> = ({
  r,
  g,
  b,
  onChange,
}) => {
  const svCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hueCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const initialHsv = rgbToHsv(r, g, b);
  const [hue, setHue] = useState<number>(initialHsv.h);
  const [sat, setSat] = useState<number>(initialHsv.s);
  const [val, setVal] = useState<number>(initialHsv.v);

  const isDraggingSvRef = useRef<boolean>(false);
  const isDraggingHueRef = useRef<boolean>(false);

  // Sync external RGB changes (e.g., from image eyedropper, Pantone click, or CMYK sliders)
  // while preserving hue when color is pure white/black/gray
  useEffect(() => {
    if (isDraggingSvRef.current || isDraggingHueRef.current) return;
    const next = rgbToHsv(r, g, b);
    if (next.s > 0 && next.v > 0) {
      setHue(next.h);
    }
    setSat(next.s);
    setVal(next.v);
  }, [r, g, b]);

  // Render 2D Saturation × Value Spectrum Canvas
  useEffect(() => {
    const canvas = svCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    const pureHueRgb = hsvToRgb(hue, 100, 100);
    const pureHueHex = rgbToHex(pureHueRgb.r, pureHueRgb.g, pureHueRgb.b);

    // Base pure hue fill
    ctx.fillStyle = pureHueHex;
    ctx.fillRect(0, 0, width, height);

    // Horizontal white-to-transparent gradient (Saturation: 0 -> 100)
    const whiteGrad = ctx.createLinearGradient(0, 0, width, 0);
    whiteGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    whiteGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = whiteGrad;
    ctx.fillRect(0, 0, width, height);

    // Vertical transparent-to-black gradient (Value/Brightness: 100 -> 0)
    const blackGrad = ctx.createLinearGradient(0, 0, 0, height);
    blackGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    blackGrad.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = blackGrad;
    ctx.fillRect(0, 0, width, height);
  }, [hue]);

  // Render Horizontal Hue Rainbow Spectrum Bar Canvas
  useEffect(() => {
    const canvas = hueCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const grad = ctx.createLinearGradient(0, 0, width, 0);
    grad.addColorStop(0, '#FF0000');
    grad.addColorStop(1 / 6, '#FFFF00');
    grad.addColorStop(2 / 6, '#00FF00');
    grad.addColorStop(3 / 6, '#00FFFF');
    grad.addColorStop(4 / 6, '#0000FF');
    grad.addColorStop(5 / 6, '#FF00FF');
    grad.addColorStop(1, '#FF0000');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }, []);

  const pickSvAtClient = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = svCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));

      const nextSat = Math.round(nx * 100);
      const nextVal = Math.round((1 - ny) * 100);
      setSat(nextSat);
      setVal(nextVal);

      const rgb = hsvToRgb(hue, nextSat, nextVal);
      onChange(rgb.r, rgb.g, rgb.b);
    },
    [hue, onChange]
  );

  const pickHueAtClient = useCallback(
    (clientX: number) => {
      const canvas = hueCanvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const nextHue = Math.round(nx * 360) % 360;
      setHue(nextHue);

      const rgb = hsvToRgb(nextHue, sat, val);
      onChange(rgb.r, rgb.g, rgb.b);
    },
    [sat, val, onChange]
  );

  const handleSvPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingSvRef.current = true;
    pickSvAtClient(e.clientX, e.clientY);
  };

  const handleSvPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingSvRef.current) return;
    pickSvAtClient(e.clientX, e.clientY);
  };

  const handleSvPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingSvRef.current) {
      isDraggingSvRef.current = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleHuePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingHueRef.current = true;
    pickHueAtClient(e.clientX);
  };

  const handleHuePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingHueRef.current) return;
    pickHueAtClient(e.clientX);
  };

  const handleHuePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDraggingHueRef.current) {
      isDraggingHueRef.current = false;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleScreenEyeDropper = async () => {
    if (!window.EyeDropper) return;
    try {
      const dropper = new window.EyeDropper();
      const result = await dropper.open();
      const parsed = hexToRgb(result.sRGBHex);
      if (parsed) {
        onChange(parsed.r, parsed.g, parsed.b);
      }
    } catch {
      // User cancelled EyeDropper
    }
  };

  const currentHex = rgbToHex(r, g, b);
  const pureHueRgb = hsvToRgb(hue, 100, 100);
  const pureHueHex = rgbToHex(pureHueRgb.r, pureHueRgb.g, pureHueRgb.b);
  const supportsEyeDropper = typeof window !== 'undefined' && Boolean(window.EyeDropper);

  return (
    <div className="space-y-3 select-none">
      {/* 2D Saturation / Brightness Interactive Canvas */}
      <div className="relative w-full h-52 sm:h-60 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700/80 shadow-inner touch-none">
        <canvas
          ref={svCanvasRef}
          width={480}
          height={260}
          onPointerDown={handleSvPointerDown}
          onPointerMove={handleSvPointerMove}
          onPointerUp={handleSvPointerUp}
          onPointerCancel={handleSvPointerUp}
          aria-label="Espectro de saturação e brilho"
          className="w-full h-full block cursor-crosshair"
        />

        {/* High-contrast Crosshair Cursor Ring */}
        <div
          style={{
            left: `${sat}%`,
            top: `${100 - val}%`,
            backgroundColor: currentHex,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.85),0_2px_6px_rgba(0,0,0,0.45)] transition-transform duration-75"
        />
      </div>

      {/* Hue Spectrum Bar + Native EyeDropper */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 h-7 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700/80 touch-none">
          <canvas
            ref={hueCanvasRef}
            width={360}
            height={28}
            onPointerDown={handleHuePointerDown}
            onPointerMove={handleHuePointerMove}
            onPointerUp={handleHuePointerUp}
            onPointerCancel={handleHuePointerUp}
            aria-label="Barra de matiz do espectro"
            className="w-full h-full block cursor-ew-resize"
          />
          <div
            style={{
              left: `${(hue / 360) * 100}%`,
              backgroundColor: pureHueHex,
            }}
            className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-6 rounded-md border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.85)]"
          />
        </div>

        {supportsEyeDropper && (
          <button
            type="button"
            onClick={handleScreenEyeDropper}
            title="Capturar cor de qualquer lugar da tela"
            className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#091224] hover:border-blue-500 text-slate-700 dark:text-slate-200 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Pipette className="w-3.5 h-3.5 text-blue-500" />
            <span>Tela</span>
          </button>
        )}
      </div>

      {/* Live HSV Coordinates readout */}
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
        <span>Matiz {hue}° · Saturação {sat}% · Brilho {val}%</span>
        <span>Clique ou arraste no espectro</span>
      </div>
    </div>
  );
};
