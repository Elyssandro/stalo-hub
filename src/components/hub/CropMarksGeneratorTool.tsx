import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Scissors,
  Upload,
} from 'lucide-react';
import { applyCropMarksToPdf, CropMarksResult } from '../../lib/pdfCropMarks';
import { useHub } from '../../context/HubContext';
import { ZoomablePreview } from '../ui/ZoomablePreview';

const MM_PER_PT = 25.4 / 72;

interface LoadedPdfInfo {
  name: string;
  sizeBytes: number;
  pageCount: number;
  widthMm: number;
  heightMm: number;
  buffer: ArrayBuffer;
}

export const CropMarksGeneratorTool: React.FC = () => {
  const { recordToolActivity } = useHub();
  const inputRef = useRef<HTMLInputElement>(null);

  const [pdfInfo, setPdfInfo] = useState<LoadedPdfInfo | null>(null);
  const [extraMarginMm, setExtraMarginMm] = useState<number>(8);
  const [trimInsetMm, setTrimInsetMm] = useState<number>(0);
  const [markLengthMm, setMarkLengthMm] = useState<number>(5);
  const [markOffsetMm, setMarkOffsetMm] = useState<number>(2);
  const [lineWidthPt, setLineWidthPt] = useState<number>(0.5);
  const [addCornerCropMarks, setAddCornerCropMarks] = useState<boolean>(true);
  const [addCenterFoldMarks, setAddCenterFoldMarks] = useState<boolean>(true);
  const [addRegistrationTargets, setAddRegistrationTargets] = useState<boolean>(true);
  const [registrationColorMode, setRegistrationColorMode] = useState<'black' | 'registration'>(
    'black'
  );

  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultInfo, setResultInfo] = useState<CropMarksResult | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setResultInfo(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    try {
      const buffer = await file.arrayBuffer();
      const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
      const pages = doc.getPages();
      if (pages.length === 0) {
        throw new Error('O arquivo PDF não possui páginas válidas.');
      }
      const { width, height } = pages[0].getSize();
      setPdfInfo({
        name: file.name,
        sizeBytes: file.size,
        pageCount: pages.length,
        widthMm: Number((width * MM_PER_PT).toFixed(1)),
        heightMm: Number((height * MM_PER_PT).toFixed(1)),
        buffer,
      });
    } catch (err) {
      setPdfInfo(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível ler o arquivo PDF informado.'
      );
    }
  };

  const handleGenerate = async () => {
    if (!pdfInfo) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const res = await applyCropMarksToPdf(pdfInfo.buffer, {
        extraMarginMm,
        trimInsetMm,
        markLengthMm,
        markOffsetMm,
        lineWidthPt,
        addCornerCropMarks,
        addCenterFoldMarks,
        addRegistrationTargets,
        registrationColorMode,
      });
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      const blob = new Blob([res.bytes.slice()], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setResultInfo(res);
      recordToolActivity(
        'grafica_marcas_corte',
        1,
        'sucesso',
        `${pdfInfo.name} (${res.pageCount} pág.) · ${res.finalWidthMm}×${res.finalHeightMm} mm`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Falha ao aplicar marcas de corte no PDF.';
      setErrorMsg(msg);
      recordToolActivity('grafica_marcas_corte', 0, 'erro', msg);
    } finally {
      setProcessing(false);
    }
  };

  const applyPreset = (preset: 'standard' | 'bleed3' | 'compact') => {
    if (preset === 'standard') {
      setExtraMarginMm(8);
      setTrimInsetMm(0);
      setMarkLengthMm(5);
      setMarkOffsetMm(2);
    } else if (preset === 'bleed3') {
      setExtraMarginMm(8);
      setTrimInsetMm(3);
      setMarkLengthMm(5);
      setMarkOffsetMm(2);
    } else {
      setExtraMarginMm(6);
      setTrimInsetMm(0);
      setMarkLengthMm(4);
      setMarkOffsetMm(1.5);
    }
  };

  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';
  const cardCls =
    'rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5';

  // Preview geometry (in mm)
  const previewSrcW = pdfInfo?.widthMm || 210;
  const previewSrcH = pdfInfo?.heightMm || 297;
  const previewFinalW = previewSrcW + extraMarginMm * 2;
  const previewFinalH = previewSrcH + extraMarginMm * 2;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Column: Upload & Options */}
      <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Gerador de Marcas de Corte e Registro
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Adicione marcas vetoriais de guilhotina, vinco central e alvos de registro com definição real de TrimBox.
          </p>
        </div>

        {/* File Dropzone */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileSelected(e.dataTransfer.files?.[0]);
          }}
          onClick={() => inputRef.current?.click()}
          className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500/60 bg-slate-50/70 dark:bg-[#091224]/70 p-5 text-center cursor-pointer transition-colors"
        >
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
          />
          {pdfInfo ? (
            <div className="space-y-1">
              <FileText className="w-7 h-7 text-blue-500 mx-auto" />
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                {pdfInfo.name}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {pdfInfo.pageCount} pág. · {pdfInfo.widthMm}×{pdfInfo.heightMm} mm ·{' '}
                {(pdfInfo.sizeBytes / 1024).toFixed(1)} KB
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Upload className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Selecione ou arraste um PDF aqui
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Processamento local sem envio a servidores
              </p>
            </div>
          )}
        </div>

        {/* Presets */}
        <div>
          <span className={labelCls}>Predefinições de guilhotina</span>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('standard')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500/40 cursor-pointer"
            >
              Padrão (8mm margem)
            </button>
            <button
              type="button"
              onClick={() => applyPreset('bleed3')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500/40 cursor-pointer"
            >
              Arte c/ 3mm de sangria
            </button>
            <button
              type="button"
              onClick={() => applyPreset('compact')}
              className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500/40 cursor-pointer"
            >
              Compacto (6mm)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Margem extra branca (mm)</label>
            <input
              type="number"
              min={2}
              max={40}
              step={1}
              value={extraMarginMm}
              onChange={(e) => setExtraMarginMm(Number(e.target.value) || 0)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Recuo sangria interna (mm)</label>
            <input
              type="number"
              min={0}
              max={20}
              step={0.5}
              value={trimInsetMm}
              onChange={(e) => setTrimInsetMm(Number(e.target.value) || 0)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>Compr. marca (mm)</label>
            <input
              type="number"
              min={2}
              max={15}
              step={0.5}
              value={markLengthMm}
              onChange={(e) => setMarkLengthMm(Number(e.target.value) || 4)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Afastamento (mm)</label>
            <input
              type="number"
              min={0.5}
              max={10}
              step={0.5}
              value={markOffsetMm}
              onChange={(e) => setMarkOffsetMm(Number(e.target.value) || 1)}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Espessura (pt)</label>
            <select
              value={lineWidthPt}
              onChange={(e) => setLineWidthPt(Number(e.target.value))}
              className={inputCls}
            >
              <option value={0.25}>0.25 pt</option>
              <option value={0.5}>0.50 pt</option>
              <option value={0.75}>0.75 pt</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={addCornerCropMarks}
              onChange={(e) => setAddCornerCropMarks(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Marcas de corte nos 4 cantos</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={addCenterFoldMarks}
              onChange={(e) => setAddCenterFoldMarks(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Marcas tracejadas de dobra/centro</span>
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={addRegistrationTargets}
              onChange={(e) => setAddRegistrationTargets(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Alvos de registro (cruzetas técnicas)</span>
          </label>
        </div>

        <div>
          <label className={labelCls}>Cor dos traços</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRegistrationColorMode('black')}
              className={`py-1.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                registrationColorMode === 'black'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Preto Puro (100% K)
            </button>
            <button
              type="button"
              onClick={() => setRegistrationColorMode('registration')}
              className={`py-1.5 px-3 rounded-xl text-xs font-medium border cursor-pointer ${
                registrationColorMode === 'registration'
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'bg-slate-50 dark:bg-[#091224] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Registro Composto
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!pdfInfo || processing}
          onClick={handleGenerate}
          className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {processing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Aplicando marcas no PDF...</span>
            </>
          ) : (
            <>
              <Scissors className="w-4 h-4" />
              <span>Gerar PDF com marcas de corte</span>
            </>
          )}
        </button>
      </div>

      {/* Right Column: Live Geometry Preview & Result */}
      <div className="lg:col-span-7 space-y-4">
        <div className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Prévia Esquemática de Corte e Registro
              </h4>
              <p className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 mt-0.5">
                TrimBox final: {(previewSrcW - trimInsetMm * 2).toFixed(1)} ×{' '}
                {(previewSrcH - trimInsetMm * 2).toFixed(1)} mm · Folha final:{' '}
                {previewFinalW.toFixed(1)} × {previewFinalH.toFixed(1)} mm
              </p>
            </div>
          </div>

          <ZoomablePreview
            title="Prévia Esquemática de Corte e Registro"
            subtitle={`TrimBox: ${(previewSrcW - trimInsetMm * 2).toFixed(1)}×${(previewSrcH - trimInsetMm * 2).toFixed(1)} mm · Folha: ${previewFinalW.toFixed(1)}×${previewFinalH.toFixed(1)} mm`}
            contentClassName="w-full"
          >
            <CropMarksPreviewSvg
              srcW={previewSrcW}
              srcH={previewSrcH}
              extraMargin={extraMarginMm}
              trimInset={trimInsetMm}
              markLen={markLengthMm}
              markOffset={markOffsetMm}
              showCorners={addCornerCropMarks}
              showFold={addCenterFoldMarks}
              showReg={addRegistrationTargets}
            />
          </ZoomablePreview>
        </div>

        {resultInfo && downloadUrl && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  PDF com marcas de corte pronto para guilhotina
                </p>
                <p className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {resultInfo.pageCount} pág. · Corte {resultInfo.trimWidthMm}×{resultInfo.trimHeightMm} mm ·
                  MediaBox {resultInfo.finalWidthMm}×{resultInfo.finalHeightMm} mm
                </p>
              </div>
            </div>

            <a
              href={downloadUrl}
              download={
                pdfInfo
                  ? pdfInfo.name.replace(/\.pdf$/i, '') + '_marcas_corte.pdf'
                  : 'documento_marcas_corte.pdf'
              }
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Baixar PDF</span>
            </a>
          </div>
        )}
      </div>
    </div>
  );
};

const CropMarksPreviewSvg: React.FC<{
  srcW: number;
  srcH: number;
  extraMargin: number;
  trimInset: number;
  markLen: number;
  markOffset: number;
  showCorners: boolean;
  showFold: boolean;
  showReg: boolean;
}> = ({
  srcW,
  srcH,
  extraMargin,
  trimInset,
  markLen,
  markOffset,
  showCorners,
  showFold,
  showReg,
}) => {
  const vbW = 480;
  const vbH = 340;
  const pad = 22;

  const totalW = Math.max(20, srcW + extraMargin * 2);
  const totalH = Math.max(20, srcH + extraMargin * 2);
  const scale = Math.min((vbW - pad * 2) / totalW, (vbH - pad * 2) / totalH);

  const outW = totalW * scale;
  const outH = totalH * scale;
  const ox = (vbW - outW) / 2;
  const oy = (vbH - outH) / 2;

  const mPx = extraMargin * scale;
  const artW = srcW * scale;
  const artH = srcH * scale;
  const insetPx = Math.min(trimInset * scale, artW * 0.2, artH * 0.2);

  const tL = ox + mPx + insetPx;
  const tR = ox + mPx + artW - insetPx;
  const tT = oy + mPx + insetPx;
  const tB = oy + mPx + artH - insetPx;

  const ml = Math.max(4, markLen * scale);
  const mo = Math.max(1.5, markOffset * scale);
  const midX = (tL + tR) / 2;
  const midY = (tT + tB) / 2;

  return (
    <svg
      viewBox={`0 0 ${vbW} ${vbH}`}
      className="w-full h-80 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800"
    >
      {/* Final MediaBox */}
      <rect
        x={ox}
        y={oy}
        width={outW}
        height={outH}
        fill="white"
        className="dark:fill-[#13223b]"
        stroke="#94a3b8"
        strokeWidth={1}
      />

      {/* Source Art Area (with possible bleed) */}
      <rect
        x={ox + mPx}
        y={oy + mPx}
        width={artW}
        height={artH}
        fill="rgba(59,130,246,0.12)"
        stroke="#3b82f6"
        strokeWidth={0.8}
      />

      {/* Effective TrimBox */}
      <rect
        x={tL}
        y={tT}
        width={Math.max(4, tR - tL)}
        height={Math.max(4, tB - tT)}
        fill="none"
        stroke="#ef4444"
        strokeDasharray="4 3"
        strokeWidth={1}
      />

      {/* Corner Crop Marks */}
      {showCorners && (
        <g stroke="#0f172a" className="dark:stroke-slate-100" strokeWidth={1.1}>
          {/* Top-Left */}
          <line x1={tL - mo - ml} y1={tT} x2={tL - mo} y2={tT} />
          <line x1={tL} y1={tT - mo - ml} x2={tL} y2={tT - mo} />
          {/* Top-Right */}
          <line x1={tR + mo} y1={tT} x2={tR + mo + ml} y2={tT} />
          <line x1={tR} y1={tT - mo - ml} x2={tR} y2={tT - mo} />
          {/* Bottom-Left */}
          <line x1={tL - mo - ml} y1={tB} x2={tL - mo} y2={tB} />
          <line x1={tL} y1={tB + mo} x2={tL} y2={tB + mo + ml} />
          {/* Bottom-Right */}
          <line x1={tR + mo} y1={tB} x2={tR + mo + ml} y2={tB} />
          <line x1={tR} y1={tB + mo} x2={tR} y2={tB + mo + ml} />
        </g>
      )}

      {/* Center Fold Dashed Marks */}
      {showFold && (
        <g stroke="#6366f1" strokeDasharray="3 2" strokeWidth={1}>
          <line x1={midX} y1={tT - mo - ml} x2={midX} y2={tT - mo} />
          <line x1={midX} y1={tB + mo} x2={midX} y2={tB + mo + ml} />
          <line x1={tL - mo - ml} y1={midY} x2={tL - mo} y2={midY} />
          <line x1={tR + mo} y1={midY} x2={tR + mo + ml} y2={midY} />
        </g>
      )}

      {/* Registration Targets */}
      {showReg && (
        <g stroke="#0f172a" className="dark:stroke-slate-200" strokeWidth={0.9} fill="none">
          {[
            { cx: midX - ml * 1.4, cy: tT - mo - ml / 2 },
            { cx: midX + ml * 1.4, cy: tB + mo + ml / 2 },
          ].map((c, idx) => (
            <g key={idx}>
              <circle cx={c.cx} cy={c.cy} r={3.5} />
              <line x1={c.cx - 5.5} y1={c.cy} x2={c.cx + 5.5} y2={c.cy} />
              <line x1={c.cx} y1={c.cy - 5.5} x2={c.cx} y2={c.cy + 5.5} />
            </g>
          ))}
        </g>
      )}

      <text
        x={midX}
        y={midY}
        textAnchor="middle"
        dominantBaseline="middle"
        className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono"
      >
        Área da Arte ({srcW} × {srcH} mm)
      </text>
    </svg>
  );
};
