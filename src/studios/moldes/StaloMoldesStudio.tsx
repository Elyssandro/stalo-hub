import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  Copy,
  Download,
  Eye,
  FileText,
  Layers,
  RotateCcw,
  Ruler,
  Scissors,
  SlidersHorizontal,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import {
  MOLD_CATALOG,
  buildDxfFromGeometry,
  buildSvgFromGeometry,
  computeSheetFits,
  generateMoldGeometry,
} from './moldEngine';
import { MoldCategory, MoldId, MoldParams } from './types';

const DEFAULT_PARAMS: MoldParams = {
  moldId: 'maleta_trava',
  length: 120,
  width: 80,
  height: 50,
  bleed: 3,
  glueFlap: 15,
  paperThickness: 0.4,
  cornerRadius: 6,
  windowMargin: 12,
  tagHoleRadius: 3,
  customText: 'STALO',
};

export const StaloMoldesStudio: React.FC = () => {
  const [categoryFilter, setCategoryFilter] = useState<'todos' | MoldCategory>('todos');
  const [params, setParams] = useState<MoldParams>(DEFAULT_PARAMS);
  const [viewMode, setViewMode] = useState<'2d' | '3d' | 'ambos'>('ambos');
  const [foldProgress, setFoldProgress] = useState<number>(65); // 0 = aberto, 100 = dobrado
  const [rotX, setRotX] = useState<number>(0.42);
  const [rotY, setRotY] = useState<number>(-0.58);
  const [zoom2D, setZoom2D] = useState<number>(1);
  const [layers, setLayers] = useState({
    cut: true,
    crease: true,
    bleed: true,
    labels: true,
    dims: true,
  });
  const [copiedSpec, setCopiedSpec] = useState(false);

  const canvas3dRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const selectedMeta = useMemo(
    () => MOLD_CATALOG.find((m) => m.id === params.moldId) || MOLD_CATALOG[0],
    [params.moldId]
  );

  const filteredMolds = useMemo(() => {
    if (categoryFilter === 'todos') return MOLD_CATALOG;
    return MOLD_CATALOG.filter((m) => m.category === categoryFilter);
  }, [categoryFilter]);

  const geometry = useMemo(() => generateMoldGeometry(params), [params]);

  const svgMarkup = useMemo(
    () => buildSvgFromGeometry(geometry, layers, params.customText),
    [geometry, layers, params.customText]
  );

  const sheetFits = useMemo(
    () => computeSheetFits(geometry.widthMm, geometry.heightMm, Math.max(4, params.bleed * 2)),
    [geometry.widthMm, geometry.heightMm, params.bleed]
  );

  const handleSelectMold = (moldId: MoldId) => {
    const meta = MOLD_CATALOG.find((m) => m.id === moldId);
    setParams((prev) => ({
      ...prev,
      moldId,
      length: meta ? meta.defaultDims.length : prev.length,
      width: meta ? meta.defaultDims.width : prev.width,
      height: meta ? meta.defaultDims.height : prev.height,
    }));
  };

  // Renderização 3D interativa (projeção em perspectiva real no Canvas 2D sem depender de rede)
  useEffect(() => {
    if (viewMode !== '3d' && viewMode !== 'ambos') return;
    const canvas = canvas3dRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(300, rect.width || 480);
    const h = Math.max(280, rect.height || 360);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    // Grade de referência
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    const step = 28;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const t = Math.max(0, Math.min(1, foldProgress / 100));
    const maxDim = Math.max(params.length, params.width, params.height, 60);
    const scale = Math.min(w, h) * 0.34 / maxDim;

    const hx = params.length * 0.5 * scale;
    const hy = params.height * 0.5 * scale;
    const hz = params.width * 0.5 * scale;

    type V3 = { x: number; y: number; z: number };
    const project = (v: V3): { sx: number; sy: number; depth: number } => {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = v.x * cosY - v.z * sinY;
      const z1 = v.x * sinY + v.z * cosY;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = v.y * cosX - z1 * sinX;
      const z2 = v.y * sinX + z1 * cosX;

      const fov = 560;
      const p = fov / (fov + z2 + 180);
      return {
        sx: w * 0.5 + x1 * p,
        sy: h * 0.5 + y2 * p,
        depth: z2,
      };
    };

    // Monta faces da embalagem interpolando entre planificado (t = 0) e fechado (t = 1)
    interface Face3D {
      name: string;
      pts: V3[];
      fill: string;
      stroke: string;
    }

    const unfoldSpread = (1 - t) * (hx * 1.45 + 14);
    const faces: Face3D[] = [
      // Base / Fundo
      {
        name: 'Fundo',
        pts: [
          { x: -hx, y: hy, z: -hz },
          { x: hx, y: hy, z: -hz },
          { x: hx, y: hy, z: hz },
          { x: -hx, y: hy, z: hz },
        ],
        fill: 'rgba(146, 112, 232, 0.24)',
        stroke: '#9270e8',
      },
      // Frente
      {
        name: 'Frente',
        pts: [
          { x: -hx, y: -hy + (1 - t) * (hy * 0.5), z: hz + unfoldSpread * 0.4 },
          { x: hx, y: -hy + (1 - t) * (hy * 0.5), z: hz + unfoldSpread * 0.4 },
          { x: hx, y: hy, z: hz + unfoldSpread * 0.4 },
          { x: -hx, y: hy, z: hz + unfoldSpread * 0.4 },
        ],
        fill: 'rgba(141, 212, 235, 0.34)',
        stroke: '#38bdf8',
      },
      // Verso
      {
        name: 'Verso',
        pts: [
          { x: -hx, y: -hy, z: -hz - unfoldSpread * 0.4 },
          { x: hx, y: -hy, z: -hz - unfoldSpread * 0.4 },
          { x: hx, y: hy, z: -hz - unfoldSpread * 0.4 },
          { x: -hx, y: hy, z: -hz - unfoldSpread * 0.4 },
        ],
        fill: 'rgba(146, 112, 232, 0.20)',
        stroke: '#a78bfa',
      },
      // Direita
      {
        name: 'Direita',
        pts: [
          { x: hx + unfoldSpread * 0.6, y: -hy, z: -hz },
          { x: hx + unfoldSpread * 0.6, y: -hy, z: hz },
          { x: hx + unfoldSpread * 0.6, y: hy, z: hz },
          { x: hx + unfoldSpread * 0.6, y: hy, z: -hz },
        ],
        fill: 'rgba(167, 139, 250, 0.24)',
        stroke: '#9270e8',
      },
      // Esquerda
      {
        name: 'Esquerda',
        pts: [
          { x: -hx - unfoldSpread * 0.6, y: -hy, z: -hz },
          { x: -hx - unfoldSpread * 0.6, y: -hy, z: hz },
          { x: -hx - unfoldSpread * 0.6, y: hy, z: hz },
          { x: -hx - unfoldSpread * 0.6, y: hy, z: -hz },
        ],
        fill: 'rgba(167, 139, 250, 0.24)',
        stroke: '#9270e8',
      },
      // Tampa superior (dobra conforme t)
      {
        name: 'Tampa',
        pts: [
          { x: -hx, y: -hy - (1 - t) * hz, z: -hz * t },
          { x: hx, y: -hy - (1 - t) * hz, z: -hz * t },
          { x: hx, y: -hy, z: hz * t },
          { x: -hx, y: -hy, z: hz * t },
        ],
        fill: 'rgba(141, 212, 235, 0.22)',
        stroke: '#8dd4eb',
      },
    ];

    const projectedFaces = faces
      .map((f) => {
        const pPts = f.pts.map(project);
        const avgDepth = pPts.reduce((acc, p) => acc + p.depth, 0) / pPts.length;
        return { ...f, pPts, avgDepth };
      })
      .sort((a, b) => b.avgDepth - a.avgDepth);

    for (const f of projectedFaces) {
      ctx.beginPath();
      f.pPts.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      });
      ctx.closePath();
      ctx.fillStyle = f.fill;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = f.stroke;
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(`Dobra: ${Math.round(foldProgress)}% · Arraste para girar 3D`, 12, h - 12);
  }, [viewMode, foldProgress, rotX, rotY, params.length, params.width, params.height]);

  const handleDownloadSvg = () => {
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stalo-molde-${params.moldId}-${Math.round(params.length)}x${Math.round(params.width)}x${Math.round(params.height)}mm.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadDxf = () => {
    const dxf = buildDxfFromGeometry(geometry);
    const blob = new Blob([dxf], { type: 'application/dxf;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stalo-molde-${params.moldId}.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPdf = () => {
    const w = Math.max(40, geometry.widthMm + 32);
    const h = Math.max(40, geometry.heightMm + 32);
    const doc = new jsPDF({
      orientation: w > h ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [w, h],
    });

    doc.setFontSize(10);
    doc.text(`${geometry.moldName} — ${Math.round(geometry.widthMm)} × ${Math.round(geometry.heightMm)} mm`, 10, 8);

    // Desenha polígonos e linhas técnicas em escala real (mm)
    const offsetX = 16 - geometry.minX;
    const offsetY = 16 - geometry.minY;

    for (const p of geometry.polygons) {
      if (p.layer === 'cut' && layers.cut) {
        doc.setDrawColor(239, 68, 68);
        doc.setLineWidth(0.35);
        for (let i = 0; i < p.points.length; i++) {
          const a = p.points[i];
          const b = p.points[(i + 1) % p.points.length];
          doc.line(a.x + offsetX, a.y + offsetY, b.x + offsetX, b.y + offsetY);
        }
      } else if (p.layer === 'bleed' && layers.bleed) {
        doc.setDrawColor(56, 189, 248);
        doc.setLineWidth(0.2);
        for (let i = 0; i < p.points.length; i++) {
          const a = p.points[i];
          const b = p.points[(i + 1) % p.points.length];
          doc.line(a.x + offsetX, a.y + offsetY, b.x + offsetX, b.y + offsetY);
        }
      }
    }

    if (layers.crease) {
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(0.25);
      for (const l of geometry.lines) {
        if (l.layer === 'crease') {
          doc.line(l.x1 + offsetX, l.y1 + offsetY, l.x2 + offsetX, l.y2 + offsetY);
        }
      }
    }

    doc.save(`stalo-molde-${params.moldId}.pdf`);
  };

  const handleCopySpec = () => {
    const bestFit = sheetFits.find((f) => f.totalPerSheet > 0);
    const text = [
      `Molde: ${geometry.moldName}`,
      `Medidas nominais: ${params.length} × ${params.width} × ${params.height} mm`,
      `Faca aberta: ${Math.round(geometry.widthMm)} × ${Math.round(geometry.heightMm)} mm | Sangria: ${params.bleed} mm`,
      bestFit
        ? `Melhor encaixe sugerido: ${bestFit.sheetName} (${bestFit.totalPerSheet} un./folha)`
        : 'Atenção: peça maior que as folhas padrão cadastradas (verificar formato especial).',
    ].join(' | ');

    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedSpec(true);
    setTimeout(() => setCopiedSpec(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Cabeçalho e barra de ações */}
      <div className="rounded-[24px] bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#24395E] p-5 hub-card-shadow flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-[#9270E8]/15 text-[#7F5CE0] dark:text-[#A78BFA]">
            <Box className="w-3.5 h-3.5" />
            <span>Stalo Moldes · Paramétrico 2D + 3D</span>
          </div>
          <h2 className="text-xl font-bold text-[#10203A] dark:text-white">{selectedMeta.name}</h2>
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] max-w-2xl">
            {selectedMeta.description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopySpec}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white hover:border-[#9270E8] transition-colors cursor-pointer"
          >
            {copiedSpec ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
            <span>{copiedSpec ? 'Copiado!' : 'Copiar medidas'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#9270E8] hover:bg-[#7F5CE0] text-white transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Baixar SVG (1:1)</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#10203A] dark:bg-[#203358] hover:opacity-90 text-white transition-colors cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadDxf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white hover:border-[#9270E8] transition-colors cursor-pointer"
          >
            <Scissors className="w-4 h-4" />
            <span>DXF</span>
          </button>
        </div>
      </div>

      {/* Seletor de modelos estilo TemplateMaker */}
      <div className="rounded-[24px] bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#24395E] p-4 hub-card-shadow space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5B6D85] dark:text-[#9FB4CF]">
            <Layers className="w-4 h-4 text-[#9270E8]" />
            <span>Catálogo de Moldes ({filteredMolds.length} modelos)</span>
          </div>

          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'todos', label: 'Todos' },
                { id: 'caixas', label: 'Caixas' },
                { id: 'papelaria_pdv', label: 'Papelaria e PDV' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  categoryFilter === tab.id
                    ? 'bg-[#9270E8] text-white'
                    : 'bg-[#F3F9FC] dark:bg-[#192948] text-[#5B6D85] dark:text-[#9FB4CF] hover:text-[#10203A] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 gap-2.5">
          {filteredMolds.map((mold) => {
            const active = mold.id === params.moldId;
            return (
              <button
                key={mold.id}
                type="button"
                onClick={() => handleSelectMold(mold.id)}
                className={`text-left p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                  active
                    ? 'border-[#9270E8] bg-[#9270E8]/12 dark:bg-[#9270E8]/20 shadow-sm'
                    : 'border-[#DCEEF7] dark:border-[#24395E] bg-[#F3F9FC] dark:bg-[#192948] hover:border-[#9270E8]/60'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7F5CE0] dark:text-[#A78BFA]">
                  {mold.badge}
                </span>
                <span className="text-xs font-bold text-[#10203A] dark:text-white leading-snug">
                  {mold.shortName}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Área principal: Parâmetros (esquerda) + Visualização 2D / 3D (direita) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Coluna de parâmetros em mm */}
        <div className="lg:col-span-4 rounded-[24px] bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#24395E] p-5 hub-card-shadow space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#10203A] dark:text-white">
              <SlidersHorizontal className="w-4 h-4 text-[#9270E8]" />
              <span>Dimensões e Acabamento (mm)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setParams(DEFAULT_PARAMS);
                setFoldProgress(65);
                setZoom2D(1);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B6D85] dark:text-[#9FB4CF] hover:text-[#9270E8] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#5B6D85] dark:text-[#9FB4CF]">Comp. (mm)</span>
              <input
                type="number"
                min={20}
                max={800}
                value={params.length}
                onChange={(e) => setParams((p) => ({ ...p, length: Number(e.target.value) || 20 }))}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#5B6D85] dark:text-[#9FB4CF]">Larg. (mm)</span>
              <input
                type="number"
                min={15}
                max={800}
                value={params.width}
                onChange={(e) => setParams((p) => ({ ...p, width: Number(e.target.value) || 15 }))}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#5B6D85] dark:text-[#9FB4CF]">Alt. (mm)</span>
              <input
                type="number"
                min={5}
                max={800}
                value={params.height}
                onChange={(e) => setParams((p) => ({ ...p, height: Number(e.target.value) || 5 }))}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#5B6D85] dark:text-[#9FB4CF]">Sangria (mm)</span>
              <input
                type="number"
                step={0.5}
                min={0}
                max={15}
                value={params.bleed}
                onChange={(e) => setParams((p) => ({ ...p, bleed: Math.max(0, Number(e.target.value) || 0) }))}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#5B6D85] dark:text-[#9FB4CF]">Aba cola (mm)</span>
              <input
                type="number"
                min={5}
                max={40}
                value={params.glueFlap}
                onChange={(e) => setParams((p) => ({ ...p, glueFlap: Math.max(5, Number(e.target.value) || 10) }))}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#5B6D85] dark:text-[#9FB4CF]">Espessura papel (mm)</span>
              <input
                type="number"
                step={0.05}
                min={0.1}
                max={3}
                value={params.paperThickness}
                onChange={(e) => setParams((p) => ({ ...p, paperThickness: Math.max(0.1, Number(e.target.value) || 0.3) }))}
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-[#5B6D85] dark:text-[#9FB4CF]">Marca / Texto</span>
              <input
                type="text"
                maxLength={24}
                value={params.customText}
                onChange={(e) => setParams((p) => ({ ...p, customText: e.target.value }))}
                placeholder="Ex: STALO"
                className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#2A4068] text-[#10203A] dark:text-white"
              />
            </label>
          </div>

          {/* Camadas vetoriais */}
          <div className="pt-2 border-t border-[#DCEEF7] dark:border-[#24395E] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#10203A] dark:text-white">
              <Eye className="w-3.5 h-3.5 text-[#9270E8]" />
              <span>Camadas Técnicas</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { key: 'cut', label: 'Corte', dot: 'bg-rose-500' },
                  { key: 'crease', label: 'Vinco', dot: 'bg-emerald-500' },
                  { key: 'bleed', label: 'Sangria', dot: 'bg-sky-400' },
                  { key: 'labels', label: 'Nomes', dot: 'bg-violet-500' },
                  { key: 'dims', label: 'Cotas', dot: 'bg-slate-400' },
                ] as const
              ).map((item) => {
                const active = layers[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setLayers((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#9270E8] bg-[#9270E8]/15 text-[#10203A] dark:text-white'
                        : 'border-[#DCEEF7] dark:border-[#24395E] text-[#5B6D85] dark:text-[#9FB4CF] opacity-60'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Encaixe em folha gráfica */}
          <div className="pt-2 border-t border-[#DCEEF7] dark:border-[#24395E] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#10203A] dark:text-white">
              <Ruler className="w-3.5 h-3.5 text-[#9270E8]" />
              <span>Aproveitamento por Folha</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {sheetFits.map((fit) => (
                <div
                  key={fit.sheetName}
                  className="p-2.5 rounded-xl bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#24395E]"
                >
                  <div className="text-[11px] font-bold text-[#10203A] dark:text-white">{fit.sheetName}</div>
                  <div className="text-xs font-semibold text-[#7F5CE0] dark:text-[#A78BFA]">
                    {fit.totalPerSheet > 0 ? `${fit.totalPerSheet} por folha` : 'Não cabe'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Coluna de visualização 2D e 3D */}
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-[24px] bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#24395E] p-4 hub-card-shadow flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'ambos', label: '2D + 3D' },
                  { id: '2d', label: 'Planta 2D' },
                  { id: '3d', label: 'Dobradura 3D' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    viewMode === m.id
                      ? 'bg-[#9270E8] text-white'
                      : 'bg-[#F3F9FC] dark:bg-[#192948] text-[#5B6D85] dark:text-[#9FB4CF]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 flex-1 min-w-[200px] max-w-xs">
              <span className="text-xs font-semibold text-[#5B6D85] dark:text-[#9FB4CF] whitespace-nowrap">
                Dobra 3D: {foldProgress}%
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={foldProgress}
                onChange={(e) => setFoldProgress(Number(e.target.value))}
                className="w-full accent-[#9270E8] cursor-pointer"
              />
            </div>

            {viewMode !== '3d' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom2D((z) => Math.max(0.5, Number((z - 0.2).toFixed(1))))}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#24395E] cursor-pointer"
                >
                  -
                </button>
                <span className="text-xs font-semibold min-w-[44px] text-center">{Math.round(zoom2D * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoom2D((z) => Math.min(2.5, Number((z + 0.2).toFixed(1))))}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#F3F9FC] dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#24395E] cursor-pointer"
                >
                  +
                </button>
              </div>
            )}
          </div>

          <div
            className={`grid gap-4 ${
              viewMode === 'ambos' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {(viewMode === '2d' || viewMode === 'ambos') && (
              <div className="rounded-[24px] bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#24395E] p-4 hub-card-shadow">
                <div className="text-xs font-bold uppercase tracking-wider text-[#5B6D85] dark:text-[#9FB4CF] mb-2">
                  Planta Técnica 2D ({Math.round(geometry.widthMm)} × {Math.round(geometry.heightMm)} mm)
                </div>
                <div className="h-[360px] rounded-2xl bg-[#F8FBFD] dark:bg-[#0C172C] border border-[#DCEEF7] dark:border-[#24395E] flex items-center justify-center overflow-auto p-3">
                  <div
                    style={{ transform: `scale(${zoom2D})`, transformOrigin: 'center center' }}
                    className="w-full h-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
                    dangerouslySetInnerHTML={{ __html: svgMarkup }}
                  />
                </div>
              </div>
            )}

            {(viewMode === '3d' || viewMode === 'ambos') && (
              <div className="rounded-[24px] bg-white dark:bg-[#121E36] border border-[#DCEEF7] dark:border-[#24395E] p-4 hub-card-shadow">
                <div className="text-xs font-bold uppercase tracking-wider text-[#5B6D85] dark:text-[#9FB4CF] mb-2">
                  Simulação 3D Interativa
                </div>
                <canvas
                  ref={canvas3dRef}
                  onMouseDown={(e) => {
                    draggingRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
                  }}
                  onMouseMove={(e) => {
                    if (!draggingRef.current.active) return;
                    const dx = e.clientX - draggingRef.current.lastX;
                    const dy = e.clientY - draggingRef.current.lastY;
                    draggingRef.current.lastX = e.clientX;
                    draggingRef.current.lastY = e.clientY;
                    setRotY((y) => y + dx * 0.012);
                    setRotX((x) => Math.max(-1.4, Math.min(1.4, x + dy * 0.012)));
                  }}
                  onMouseUp={() => {
                    draggingRef.current.active = false;
                  }}
                  onMouseLeave={() => {
                    draggingRef.current.active = false;
                  }}
                  className="w-full h-[360px] rounded-2xl bg-[#F8FBFD] dark:bg-[#0C172C] border border-[#DCEEF7] dark:border-[#24395E] cursor-grab active:cursor-grabbing block"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default StaloMoldesStudio;
