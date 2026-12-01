import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { PDFDocument } from 'pdf-lib';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSearch,
  FolderArchive,
  FolderKanban,
  FolderOpen,
  HardDrive,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  batchRenamePlan,
  buildZipArchive,
  CompatibleTargetFormat,
  convertCompatibleFile,
  getSupportedTargetsForFileName,
  inspectZipArchive,
  ZipInspectedEntry,
} from '../../lib/fileToolsEngine';
import { FilesToolMode } from '../../types/hub';
import { useHub } from '../../context/HubContext';

interface FilesSuiteToolProps {
  mode: FilesToolMode;
  toolId: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const FilesSuiteTool: React.FC<FilesSuiteToolProps> = ({ mode, toolId }) => {
  const {
    recordToolActivity,
    registerSessionArtifact,
    sessionArtifacts,
    removeSessionArtifact,
    clearSessionArtifacts,
    history,
  } = useHub();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [downloadItem, setDownloadItem] = useState<{
    url: string;
    name: string;
    summary: string;
  } | null>(null);

  // ZIP pack
  const [zipName, setZipName] = useState('pacote_stalo.zip');
  const [zipLevel, setZipLevel] = useState(6);

  // ZIP inspect / unzip
  const [zipEntries, setZipEntries] = useState<ZipInspectedEntry[]>([]);

  // Batch organizer
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseMode, setCaseMode] = useState<'original' | 'lower' | 'upper' | 'kebab'>('kebab');
  const [numbering, setNumbering] = useState(true);
  const [startIndex, setStartIndex] = useState(1);
  const [padDigits, setPadDigits] = useState(3);

  // File viewer state
  const [viewerData, setViewerData] = useState<{
    fileName: string;
    sizeBytes: number;
    mime: string;
    kind: 'text' | 'table' | 'html' | 'image' | 'pdf_meta' | 'binary';
    textContent?: string;
    tableRows?: Array<Record<string, unknown>>;
    htmlContent?: string;
    imageUrl?: string;
    pdfMeta?: { pages: number; title?: string; widthPt: number; heightPt: number };
  } | null>(null);

  // Converter state
  const [targetFormat, setTargetFormat] = useState<CompatibleTargetFormat | ''>('');

  useEffect(() => {
    setErrorMsg(null);
    if (downloadItem) {
      URL.revokeObjectURL(downloadItem.url);
      setDownloadItem(null);
    }
    if (viewerData?.imageUrl) {
      URL.revokeObjectURL(viewerData.imageUrl);
    }
    setViewerData(null);
    setZipEntries([]);
    setFiles([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleFilesSelected = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setErrorMsg(null);
    const arr = Array.from(list);

    if (mode === 'unzip') {
      const f = arr[0];
      setFiles([f]);
      setProcessing(true);
      try {
        const buf = await f.arrayBuffer();
        const entries = await inspectZipArchive(buf);
        setZipEntries(entries);
        recordToolActivity(toolId, 1, 'sucesso', `${entries.length} item(ns) no arquivo ZIP`);
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? `Arquivo ZIP inválido ou corrompido: ${err.message}`
            : 'Falha ao ler pacote ZIP.'
        );
      } finally {
        setProcessing(false);
      }
      return;
    }

    if (mode === 'viewer') {
      const f = arr[0];
      setFiles([f]);
      await inspectSingleFile(f);
      return;
    }

    if (mode === 'converter') {
      const f = arr[0];
      setFiles([f]);
      const targets = getSupportedTargetsForFileName(f.name);
      setTargetFormat(targets[0] || '');
      return;
    }

    setFiles((prev) => [...prev, ...arr]);
  };

  const inspectSingleFile = async (file: File) => {
    setProcessing(true);
    setErrorMsg(null);
    if (viewerData?.imageUrl) URL.revokeObjectURL(viewerData.imageUrl);

    try {
      const ext = (file.name.split('.').pop() || '').toLowerCase();
      if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
        const url = URL.createObjectURL(file);
        setViewerData({
          fileName: file.name,
          sizeBytes: file.size,
          mime: file.type || `image/${ext}`,
          kind: 'image',
          imageUrl: url,
        });
      } else if (ext === 'pdf' || file.type === 'application/pdf') {
        const buf = await file.arrayBuffer();
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        const pages = doc.getPages();
        const p0 = pages[0]?.getSize() || { width: 0, height: 0 };
        setViewerData({
          fileName: file.name,
          sizeBytes: file.size,
          mime: 'application/pdf',
          kind: 'pdf_meta',
          pdfMeta: {
            pages: pages.length,
            title: doc.getTitle() || undefined,
            widthPt: Math.round(p0.width),
            heightPt: Math.round(p0.height),
          },
        });
      } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const first = wb.Sheets[wb.SheetNames[0]];
        const rows = first ? XLSX.utils.sheet_to_json<Record<string, unknown>>(first, { defval: '' }) : [];
        setViewerData({
          fileName: file.name,
          sizeBytes: file.size,
          mime: file.type || ext,
          kind: 'table',
          tableRows: rows.slice(0, 120),
        });
      } else if (ext === 'docx') {
        const buf = await file.arrayBuffer();
        const res = await mammoth.convertToHtml({ arrayBuffer: buf });
        setViewerData({
          fileName: file.name,
          sizeBytes: file.size,
          mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          kind: 'html',
          htmlContent: res.value,
        });
      } else if (
        file.type.startsWith('text/') ||
        ['txt', 'md', 'json', 'xml', 'html', 'css', 'js', 'ts', 'log', 'yml', 'yaml'].includes(ext)
      ) {
        let text = await file.text();
        if (ext === 'json') {
          try {
            text = JSON.stringify(JSON.parse(text), null, 2);
          } catch {
            // Keep raw text
          }
        }
        setViewerData({
          fileName: file.name,
          sizeBytes: file.size,
          mime: file.type || 'text/plain',
          kind: 'text',
          textContent: text.slice(0, 80000),
        });
      } else {
        setViewerData({
          fileName: file.name,
          sizeBytes: file.size,
          mime: file.type || 'application/octet-stream',
          kind: 'binary',
        });
      }
      recordToolActivity(toolId, 1, 'sucesso', file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao abrir arquivo.');
    } finally {
      setProcessing(false);
    }
  };

  const renamePreview = useMemo(
    () =>
      batchRenamePlan(
        files.map((f) => f.name),
        {
          prefix,
          suffix,
          findText,
          replaceText,
          caseMode,
          numbering,
          startIndex,
          padDigits,
        }
      ),
    [files, prefix, suffix, findText, replaceText, caseMode, numbering, startIndex, padDigits]
  );

  const runCreateZip = async (renamed = false) => {
    if (files.length === 0) return;
    setProcessing(true);
    setErrorMsg(null);
    if (downloadItem) URL.revokeObjectURL(downloadItem.url);
    try {
      const entries = await Promise.all(
        files.map(async (f, idx) => ({
          name: renamed ? renamePreview[idx]?.newName || f.name : f.name,
          data: await f.arrayBuffer(),
        }))
      );
      const bytes = await buildZipArchive(entries, zipLevel);
      const outName = (renamed ? 'lote_organizado.zip' : zipName).endsWith('.zip')
        ? renamed
          ? 'lote_organizado.zip'
          : zipName
        : `${zipName}.zip`;
      const blob = new Blob([bytes.slice()], { type: 'application/zip' });
      const url = URL.createObjectURL(blob);
      setDownloadItem({
        url,
        name: outName,
        summary: `${files.length} arquivo(s) compactados (${formatBytes(bytes.byteLength)}).`,
      });
      registerSessionArtifact({
        fileName: outName,
        mimeType: 'application/zip',
        sizeBytes: bytes.byteLength,
        toolId,
        blob,
      });
      recordToolActivity(toolId, files.length, 'sucesso', outName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao gerar ZIP.');
    } finally {
      setProcessing(false);
    }
  };

  const runConvert = async () => {
    const f = files[0];
    if (!f || !targetFormat) return;
    setProcessing(true);
    setErrorMsg(null);
    if (downloadItem) URL.revokeObjectURL(downloadItem.url);
    try {
      const buf = await f.arrayBuffer();
      const out = await convertCompatibleFile(buf, f.name, targetFormat);
      const url = URL.createObjectURL(out.blob);
      setDownloadItem({
        url,
        name: out.outputFileName,
        summary: out.summary,
      });
      registerSessionArtifact({
        fileName: out.outputFileName,
        mimeType: out.mimeType,
        sizeBytes: out.blob.size,
        toolId,
        blob: out.blob,
      });
      recordToolActivity(toolId, 1, 'sucesso', out.outputFileName);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha na conversão.');
    } finally {
      setProcessing(false);
    }
  };

  const cardCls =
    'rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5';
  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';
  const labelCls = 'block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5';

  // =========================================================
  // MANAGER MODE (arq_gerenciador)
  // =========================================================
  if (mode === 'manager') {
    const fileOpsHistory = history.filter((h) => h.filesCount > 0 || h.status === 'sucesso').slice(0, 20);
    return (
      <div className="space-y-5">
        <div className={cardCls}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Arquivos gerados nesta sessão ({sessionArtifacts.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Todos os arquivos processados por ferramentas do STALO HUB ficam disponíveis aqui para novo download enquanto a aba estiver aberta.
              </p>
            </div>
            {sessionArtifacts.length > 0 && (
              <button
                type="button"
                onClick={clearSessionArtifacts}
                className="px-3 py-1.5 rounded-xl border border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
              >
                Limpar arquivos da sessão
              </button>
            )}
          </div>

          {sessionArtifacts.length === 0 ? (
            <div className="py-10 text-center text-slate-500 dark:text-slate-400">
              <HardDrive className="w-8 h-8 mx-auto mb-2 opacity-60" />
              <p className="text-xs">
                Nenhum arquivo foi gerado nesta sessão ainda. Processe arquivos em Compactador ZIP, Conversor ou Imagens para vê-los listados aqui.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {sessionArtifacts.map((art) => (
                <div
                  key={art.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {art.fileName}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {art.toolName} · {formatBytes(art.sizeBytes)} ·{' '}
                      {new Date(art.createdAt).toLocaleTimeString('pt-BR')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={art.downloadUrl}
                      download={art.fileName}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => removeSessionArtifact(art.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={cardCls}>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Registro persistente de execuções recentes ({fileOpsHistory.length})
          </h4>
          {fileOpsHistory.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sem execuções gravadas no histórico local.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {fileOpsHistory.map((h) => (
                <div key={h.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {h.toolName}
                    </span>
                    {h.detail && (
                      <span className="text-slate-500 dark:text-slate-400"> · {h.detail}</span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {new Date(h.timestamp).toLocaleString('pt-BR')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const supportedTargets = files[0] ? getSupportedTargetsForFileName(files[0].name) : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left panel */}
      <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500/60 bg-slate-50/70 dark:bg-[#091224]/70 p-5 text-center cursor-pointer transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple={mode === 'zip' || mode === 'organizer'}
            accept={mode === 'unzip' ? '.zip,application/zip' : undefined}
            className="hidden"
            onChange={(e) => handleFilesSelected(e.target.files)}
          />
          <Upload className="w-6 h-6 text-blue-500 mx-auto mb-1.5" />
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {mode === 'unzip'
              ? 'Selecione ou arraste um arquivo .ZIP'
              : mode === 'converter'
              ? 'Envie CSV, JSON, XLSX, DOCX, TXT ou MD'
              : mode === 'viewer'
              ? 'Envie TXT, JSON, CSV, XLSX, DOCX, imagem ou PDF'
              : 'Selecione ou arraste um ou mais arquivos'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Processamento 100% local no navegador
          </p>
        </div>

        {files.length > 0 && (
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {files.map((f, idx) => (
              <div
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs"
              >
                <span className="truncate font-medium text-slate-900 dark:text-white">{f.name}</span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                  {formatBytes(f.size)}
                </span>
              </div>
            ))}
          </div>
        )}

        {mode === 'zip' && (
          <div className="space-y-3">
            <div>
              <label className={labelCls}>Nome do pacote ZIP</label>
              <input
                type="text"
                value={zipName}
                onChange={(e) => setZipName(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-400">Nível de compressão DEFLATE</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{zipLevel}/9</span>
              </div>
              <input
                type="range"
                min={0}
                max={9}
                value={zipLevel}
                onChange={(e) => setZipLevel(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <button
              type="button"
              disabled={files.length === 0 || processing}
              onClick={() => runCreateZip(false)}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderArchive className="w-4 h-4" />}
              <span>Compactar em ZIP</span>
            </button>
          </div>
        )}

        {mode === 'organizer' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Prefixo</label>
                <input type="text" value={prefix} onChange={(e) => setPrefix(e.target.value)} placeholder="Ex: cliente_" className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Sufixo</label>
                <input type="text" value={suffix} onChange={(e) => setSuffix(e.target.value)} placeholder="Ex: _final" className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Localizar texto</label>
                <input type="text" value={findText} onChange={(e) => setFindText(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Substituir por</label>
                <input type="text" value={replaceText} onChange={(e) => setReplaceText(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Padronização</label>
                <select
                  value={caseMode}
                  onChange={(e) => setCaseMode(e.target.value as 'original' | 'lower' | 'upper' | 'kebab')}
                  className={inputCls}
                >
                  <option value="kebab">limpo-sem-espacos (kebab)</option>
                  <option value="lower">tudo minúsculo</option>
                  <option value="upper">TUDO MAIÚSCULO</option>
                  <option value="original">Manter original</option>
                </select>
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={numbering}
                    onChange={(e) => setNumbering(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Numeração sequencial</span>
                </label>
              </div>
            </div>
            {numbering && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Número inicial</label>
                  <input type="number" min={0} value={startIndex} onChange={(e) => setStartIndex(Number(e.target.value) || 0)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Dígitos (ex: 001)</label>
                  <input type="number" min={1} max={6} value={padDigits} onChange={(e) => setPadDigits(Number(e.target.value) || 2)} className={inputCls} />
                </div>
              </div>
            )}
            <button
              type="button"
              disabled={files.length === 0 || processing}
              onClick={() => runCreateZip(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderKanban className="w-4 h-4" />}
              <span>Baixar lote renomeado (.ZIP)</span>
            </button>
          </div>
        )}

        {mode === 'converter' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Conversões reais suportadas localmente: <strong>CSV ↔ JSON ↔ XLSX ↔ HTML</strong>, <strong>DOCX → HTML/TXT</strong> e <strong>TXT/MD → HTML</strong>.
            </p>
            {files[0] && (
              supportedTargets.length > 0 ? (
                <>
                  <div>
                    <label className={labelCls}>Converter para</label>
                    <select
                      value={targetFormat}
                      onChange={(e) => setTargetFormat(e.target.value as CompatibleTargetFormat)}
                      className={inputCls}
                    >
                      {supportedTargets.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          .{fmt.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={processing || !targetFormat}
                    onClick={runConvert}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    <span>Converter arquivo</span>
                  </button>
                </>
              ) : (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-700 dark:text-amber-300">
                  Formato não compatível com conversão direta local. Nenhum arquivo é simulado.
                </div>
              )
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* Right panel */}
      <div className={`lg:col-span-7 space-y-4 ${cardCls}`}>
        {downloadItem && (
          <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-slate-900 dark:text-white">{downloadItem.name}</p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">{downloadItem.summary}</p>
              </div>
            </div>
            <a
              href={downloadItem.url}
              download={downloadItem.name}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Baixar resultado</span>
            </a>
          </div>
        )}

        {mode === 'unzip' && (
          zipEntries.length > 0 ? (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Conteúdo do pacote ({zipEntries.length} entradas)
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-96 overflow-y-auto">
                {zipEntries.map((ent, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-white truncate">
                        {ent.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {ent.dir
                          ? 'Pasta'
                          : `${formatBytes(ent.uncompressedSize)} (comprimido: ${formatBytes(ent.compressedSize)})`}
                      </p>
                    </div>
                    {!ent.dir && (
                      <button
                        type="button"
                        onClick={async () => {
                          const bytes = await ent.extractBytes();
                          const fileName = ent.name.split('/').pop() || ent.name;
                          const blob = new Blob([bytes.slice()]);
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = fileName;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Extrair</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
              <FolderOpen className="w-8 h-8 mb-2 opacity-60" />
              <p className="text-xs">Envie um arquivo .ZIP para inspecionar e extrair seus itens individualmente.</p>
            </div>
          )
        )}

        {mode === 'organizer' && (
          renamePreview.length > 0 ? (
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Prévia de renomeação ({renamePreview.length} arquivos)
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-96 overflow-y-auto text-xs">
                {renamePreview.map((r, i) => (
                  <div key={i} className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-500 dark:text-slate-400 truncate max-w-[42%]">
                      {r.originalName}
                    </span>
                    <span className="text-slate-400">→</span>
                    <span className="font-mono font-semibold text-blue-600 dark:text-blue-400 truncate max-w-[50%]">
                      {r.newName}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
              <FolderKanban className="w-8 h-8 mb-2 opacity-60" />
              <p className="text-xs">Envie arquivos à esquerda para visualizar a padronização dos nomes em tempo real.</p>
            </div>
          )
        )}

        {mode === 'viewer' && (
          viewerData ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {viewerData.fileName}
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {viewerData.mime} · {formatBytes(viewerData.sizeBytes)}
                </span>
              </div>

              {viewerData.kind === 'image' && viewerData.imageUrl && (
                <div className="rounded-xl bg-slate-100 dark:bg-[#060d1b] p-3 flex justify-center">
                  <img src={viewerData.imageUrl} alt={viewerData.fileName} className="max-h-96 object-contain" />
                </div>
              )}

              {viewerData.kind === 'text' && (
                <pre className="p-3 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 max-h-96 overflow-auto whitespace-pre-wrap">
                  {viewerData.textContent}
                </pre>
              )}

              {viewerData.kind === 'html' && viewerData.htmlContent && (
                <div
                  className="p-4 rounded-xl bg-white dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs text-slate-800 dark:text-slate-200 max-h-96 overflow-auto prose prose-sm dark:prose-invert"
                  dangerouslySetInnerHTML={{ __html: viewerData.htmlContent }}
                />
              )}

              {viewerData.kind === 'table' && viewerData.tableRows && (
                <div className="overflow-auto max-h-96 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {viewerData.tableRows.length > 0 ? (
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-50 dark:bg-[#091224]">
                        <tr>
                          {Object.keys(viewerData.tableRows[0]).map((col) => (
                            <th key={col} className="py-2 px-3 font-semibold border-b border-slate-200 dark:border-slate-800">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {viewerData.tableRows.map((row, idx) => (
                          <tr key={idx}>
                            {Object.values(row).map((v, j) => (
                              <td key={j} className="py-1.5 px-3 font-mono text-[11px]">
                                {String(v ?? '')}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <p className="p-4 text-xs text-slate-500">Planilha vazia.</p>
                  )}
                </div>
              )}

              {viewerData.kind === 'pdf_meta' && viewerData.pdfMeta && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                  <p><strong>Páginas:</strong> <span className="font-mono">{viewerData.pdfMeta.pages}</span></p>
                  <p>
                    <strong>Dimensão pág. 1:</strong>{' '}
                    <span className="font-mono">
                      {(viewerData.pdfMeta.widthPt * 25.4 / 72).toFixed(1)} × {(viewerData.pdfMeta.heightPt * 25.4 / 72).toFixed(1)} mm
                    </span>
                  </p>
                  {viewerData.pdfMeta.title && <p><strong>Título:</strong> {viewerData.pdfMeta.title}</p>}
                  <p className="text-slate-500 dark:text-slate-400 pt-1">
                    Para leitura visual página a página com zoom e busca, utilize a ferramenta <strong>Visualizar PDF</strong> na aba PDF e documentos.
                  </p>
                </div>
              )}

              {viewerData.kind === 'binary' && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Arquivo binário sem visualizador nativo em texto ({viewerData.mime}).
                </p>
              )}
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
              <FileSearch className="w-8 h-8 mb-2 opacity-60" />
              <p className="text-xs">Envie um arquivo para inspecionar seu conteúdo localmente com segurança.</p>
            </div>
          )
        )}

        {(mode === 'zip' || mode === 'converter') && !downloadItem && (
          <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
            <FolderArchive className="w-8 h-8 mb-2 opacity-60" />
            <p className="text-xs">
              O pacote compactado ou arquivo convertido aparecerá aqui pronto para download.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
