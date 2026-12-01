import React, { useState, useRef } from 'react';
import { 
  FileItem, 
  SheetFormat 
} from '../types';
import { 
  readFileItem, 
  imposePages, 
  formatBytes 
} from '../lib/pdfUtils';
import { useAuth } from '../context/AuthContext';
import { 
  Upload, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  FileText, 
  Image as ImageIcon, 
  RotateCw, 
  Scissors, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Sparkles
} from 'lucide-react';

export const NUpImposition: React.FC = () => {
  const { currentUser, savedData, saveImpositionProject } = useAuth();

  const [files, setFiles] = useState<FileItem[]>([]);
  const [sheetFormat, setSheetFormat] = useState<SheetFormat>('A4');
  const [pagesPerSheet, setPagesPerSheet] = useState<number>(4);
  const [repeatCount, setRepeatCount] = useState<number>(1);
  const [marginMm, setMarginMm] = useState<string>('5');
  const [gapMm, setGapMm] = useState<string>('0');
  const [cutMarks, setCutMarks] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [showSavePrompt, setShowSavePrompt] = useState<boolean>(false);
  const [saveTitleInput, setSaveTitleInput] = useState<string>('');

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{
    url: string;
    info: string;
    sizeBytes: number;
    sheetCount: number;
    fileName: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const handleFiles = async (fileList: FileList | File[]) => {
    setErrorMsg(null);
    const added: FileItem[] = [];
    const errors: string[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      try {
        const item = await readFileItem(file);
        added.push(item);
      } catch (err: any) {
        errors.push(file.name);
      }
    }

    if (errors.length > 0) {
      setErrorMsg(`Não foi possível ler: ${errors.join(', ')} (formato incompatível ou arquivo corrompido).`);
    }

    if (added.length > 0) {
      setFiles((prev) => [...prev, ...added]);
      setResult(null);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= files.length) return;
    const copy = [...files];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setFiles(copy);
    setResult(null);
  };

  const removeItem = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setResult(null);
  };

  const clearAll = () => {
    setFiles([]);
    setResult(null);
    setErrorMsg(null);
  };

  const totalInputPages = files.reduce((acc, f) => acc + f.pages, 0);
  const totalImposedPoses = totalInputPages * repeatCount;
  const estimatedSheets = Math.ceil(totalImposedPoses / pagesPerSheet);

  const handleGenerate = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setErrorMsg(null);

    try {
      const mNum = parseFloat(marginMm.replace(',', '.')) || 0;
      const gNum = parseFloat(gapMm.replace(',', '.')) || 0;

      const res = await imposePages(files, {
        sheetFormat,
        pagesPerSheet,
        repeatCount,
        marginMm: mNum,
        gapMm: gNum,
        cutMarks,
        autoRotate,
      });

      const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const fileName = `STALO_imposicao_${pagesPerSheet}_por_folha_${sheetFormat}.pdf`;

      setResult({
        url,
        info: res.info,
        sizeBytes: res.bytes.byteLength,
        sheetCount: res.sheetCount,
        fileName,
      });
    } catch (err: any) {
      setErrorMsg(err.message || 'Falha ao gerar o PDF de imposição.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight">Várias Páginas por Folha (Imposição / N-Up)</h1>
        <p className="text-sm text-[#8b93a4] mt-1">
          Coloque 2, 4, 6 ou 8 páginas na mesma folha. Ideal para imprimir panfletos, cartões, ingressos e apostilas aproveitando o papel e gerando marcas de corte automáticas.
        </p>
      </div>

      <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-5 md:p-6 space-y-6 backdrop-blur-md shadow-lg">
        {/* Upload Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files) handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-[#0067f4] bg-[#174A78]/30 text-white'
              : 'border-[var(--bd)] hover:border-[#174A78] bg-[#0B1930]/40 text-[var(--mt)] hover:text-white'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.tiff,.tif,application/pdf,image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="flex flex-col items-center gap-2">
            <div className="p-3 rounded-full bg-[#181c24] border border-[#282d3a] text-[#0067f4]">
              <Upload className="w-6 h-6" />
            </div>
            <p className="font-semibold text-sm text-[var(--tx)]">
              Arraste seus PDFs, imagens (incluindo TIFF e BMP) aqui ou clique para selecionar
            </p>
            <p className="text-xs text-[var(--mt)]">
              Suporta PDF multipáginas e imagens: TIFF, BMP, JPG, PNG, WebP e GIF.
            </p>
          </div>
        </div>

        {/* File List */}
        {files.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--mt)]">
              <span>Arquivos carregados ({files.length})</span>
              <button
                onClick={clearAll}
                className="text-rose-400 hover:text-rose-300 transition-colors"
              >
                Limpar todos
              </button>
            </div>

            <ul className="divide-y divide-[var(--bd)] border border-[var(--bd)] rounded-xl overflow-hidden bg-[var(--bg)]">
              {files.map((file, idx) => (
                <li
                  key={file.id}
                  className="p-3 flex items-center justify-between gap-3 text-xs hover:bg-[var(--sf2)] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-sm font-bold text-[var(--mt)] w-5 text-right shrink-0">
                      {idx + 1}.
                    </span>
                    {file.kind === 'pdf' ? (
                      <FileText className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-sky-400 shrink-0" />
                    )}
                    <span className="font-medium text-[var(--tx)] truncate max-w-xs sm:max-w-md">
                      {file.name}
                    </span>
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-sm bg-[var(--sf3)] text-[var(--mt)] border border-[var(--bd)] shrink-0">
                      {file.format || file.kind}
                    </span>
                    <span className="text-[11px] text-[var(--mt)] shrink-0 font-mono">
                      {file.kind === 'pdf' ? `${file.pages} pág(s)` : 'imagem'}
                      {file.sizeBytes ? ` • ${formatBytes(file.sizeBytes)}` : ''}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => moveItem(idx, -1)}
                      disabled={idx === 0}
                      title="Mover para cima"
                      className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] disabled:opacity-30 disabled:cursor-not-allowed text-[var(--tx)]"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveItem(idx, 1)}
                      disabled={idx === files.length - 1}
                      title="Mover para baixo"
                      className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4] disabled:opacity-30 disabled:cursor-not-allowed text-[var(--tx)]"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => removeItem(idx)}
                      title="Remover arquivo"
                      className="p-1 rounded bg-[var(--sf2)] border border-[var(--bd)] hover:border-rose-500 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Imposition Options Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
          {/* Sheet Format */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--mt)]">
              Tamanho da Folha
            </label>
            <select
              value={sheetFormat}
              onChange={(e) => setSheetFormat(e.target.value as SheetFormat)}
              className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="A3">A3 (297 × 420 mm)</option>
              <option value="SRA3">SRA3 (320 × 450 mm)</option>
              <option value="Carta">Carta (215.9 × 279.4 mm)</option>
            </select>
          </div>

          {/* Pages Per Sheet */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--mt)]">
              Páginas por Folha
            </label>
            <select
              value={pagesPerSheet}
              onChange={(e) => setPagesPerSheet(Number(e.target.value))}
              className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
            >
              <option value={2}>2 páginas (1 × 2)</option>
              <option value={4}>4 páginas (2 × 2)</option>
              <option value={6}>6 páginas (2 × 3)</option>
              <option value={8}>8 páginas (2 × 4)</option>
              <option value={9}>9 páginas (3 × 3)</option>
              <option value={12}>12 páginas (3 × 4)</option>
              <option value={16}>16 páginas (4 × 4)</option>
            </select>
          </div>

          {/* Repeat */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--mt)]">
              Repetir cada página
            </label>
            <select
              value={repeatCount}
              onChange={(e) => setRepeatCount(Number(e.target.value))}
              className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
            >
              <option value={1}>1× (Não repetir)</option>
              <option value={2}>2× cópias</option>
              <option value={3}>3× cópias</option>
              <option value={4}>4× cópias</option>
              <option value={6}>6× cópias</option>
              <option value={8}>8× cópias</option>
              <option value={12}>12× cópias</option>
              <option value={16}>16× cópias</option>
            </select>
          </div>

          {/* Margins */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--mt)]">
              Margem da folha (mm)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={marginMm}
              onChange={(e) => setMarginMm(e.target.value)}
              className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
            />
          </div>

          {/* Gap */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[var(--mt)]">
              Espaço entre páginas (mm)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={gapMm}
              onChange={(e) => setGapMm(e.target.value)}
              className="w-full bg-[#0B1930]/90 text-[var(--tx)] text-xs font-medium border border-[var(--bd)] focus:border-[#0067f4] focus:outline-hidden rounded-xl p-2.5"
            />
          </div>
        </div>

        {/* Checkbox toggles */}
        <div className="flex flex-wrap items-center gap-6 pt-1">
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--tx)] cursor-pointer">
            <input
              type="checkbox"
              checked={cutMarks}
              onChange={(e) => setCutMarks(e.target.checked)}
              className="rounded bg-[#0B1930] border-[var(--bd)] text-[#0067f4] focus:ring-0 focus:outline-hidden w-4 h-4 cursor-pointer"
            />
            <span className="flex items-center gap-1.5">
              <Scissors className="w-3.5 h-3.5 text-[#0067f4]" />
              Incluir marcas de corte externas
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-[var(--tx)] cursor-pointer">
            <input
              type="checkbox"
              checked={autoRotate}
              onChange={(e) => setAutoRotate(e.target.checked)}
              className="rounded bg-[#0B1930] border-[var(--bd)] text-[#0067f4] focus:ring-0 focus:outline-hidden w-4 h-4 cursor-pointer"
            />
            <span className="flex items-center gap-1.5">
              <RotateCw className="w-3.5 h-3.5 text-[#0067f4]" />
              Girar páginas automaticamente para maior aproveitamento
            </span>
          </label>
        </div>

        {/* Summary Info */}
        {files.length > 0 && (
          <div className="bg-[var(--sf2)] border border-[var(--bd)] rounded-xl p-3.5 text-xs text-[var(--mt)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <strong className="text-[var(--tx)]">{totalInputPages} página(s)</strong> originais ×{' '}
              <strong className="text-[var(--tx)]">{repeatCount}×</strong> repetição ={' '}
              <strong className="text-[var(--tx)]">{totalImposedPoses} poses</strong> montadas em{' '}
              <strong className="text-[#60a5fa]">{estimatedSheets} folha(s) {sheetFormat}</strong>.
            </div>
            <div className="text-[11px] text-[var(--mt)]">
              {pagesPerSheet} por folha • Margem {marginMm || 0}mm • Espaço {gapMm || 0}mm
            </div>
          </div>
        )}

        {/* Error Notification */}
        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 p-3 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Preset Loader & Save Action */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--bd)]">
          {savedData.impositionProjects.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--mt)] flex items-center gap-1 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-[#0067f4]" />
                Presets salvos no perfil:
              </span>
              <select
                onChange={(e) => {
                  const found = savedData.impositionProjects.find((x) => x.id === e.target.value);
                  if (found) {
                    setSheetFormat(found.sheetFormat);
                    setPagesPerSheet(found.pagesPerSheet);
                    setRepeatCount(found.repeatCount);
                    setMarginMm(String(found.marginMm));
                    setGapMm(String(found.gapMm));
                    setCutMarks(found.cutMarks);
                    setAutoRotate(found.autoRotate);
                  }
                }}
                defaultValue=""
                className="bg-[var(--bg)] text-[var(--tx)] text-xs border border-[var(--bd)] rounded-xl px-2.5 py-1.5 focus:border-[#0067f4]"
              >
                <option value="" disabled>Carregar um preset salvo...</option>
                {savedData.impositionProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.sheetFormat} - {p.pagesPerSheet} poses)
                  </option>
                ))}
              </select>
            </div>
          )}

          {showSavePrompt ? (
            <div className="flex items-center gap-2 ml-auto">
              <input
                type="text"
                value={saveTitleInput}
                onChange={(e) => setSaveTitleInput(e.target.value)}
                placeholder="Nome da configuração..."
                className="bg-[var(--bg)] text-[var(--tx)] text-xs border border-[#0067f4] rounded-xl px-2.5 py-1.5 w-48 focus:outline-hidden"
              />
              <button
                type="button"
                onClick={() => {
                  if (saveTitleInput.trim()) {
                    const mNum = parseFloat(marginMm.replace(',', '.')) || 0;
                    const gNum = parseFloat(gapMm.replace(',', '.')) || 0;
                    saveImpositionProject({
                      title: saveTitleInput.trim(),
                      sheetFormat,
                      pagesPerSheet,
                      repeatCount,
                      marginMm: mNum,
                      gapMm: gNum,
                      cutMarks,
                      autoRotate,
                      notes: currentUser ? `Salvo por ${currentUser.name}` : undefined,
                    });
                    setSavedSuccess(true);
                    setShowSavePrompt(false);
                    setTimeout(() => setSavedSuccess(false), 2500);
                  }
                }}
                className="text-xs px-3 py-1.5 rounded-xl bg-[#0067f4] text-white font-semibold cursor-pointer"
              >
                Salvar
              </button>
              <button
                type="button"
                onClick={() => setShowSavePrompt(false)}
                className="text-xs px-2 py-1.5 rounded-xl bg-[var(--sf2)] text-[var(--mt)] hover:text-white cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSaveTitleInput(`Imposição ${pagesPerSheet}x ${sheetFormat} (${marginMm}mm margem)`);
                setShowSavePrompt(true);
              }}
              className="text-xs px-3 py-1.5 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-[var(--tx)] flex items-center gap-1.5 transition-colors ml-auto cursor-pointer"
            >
              {savedSuccess ? (
                <>
                  <BookmarkCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-400 font-semibold">Salvo no seu Perfil!</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5 text-[#0067f4]" />
                  <span>Salvar Configuração no Perfil</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Action Button */}
        <div>
          <button
            onClick={handleGenerate}
            disabled={files.length === 0 || loading}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-sm text-white flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,103,244,0.3)] hover:shadow-[0_0_25px_rgba(0,103,244,0.5)]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Processando imposição...</span>
              </>
            ) : (
              <>
                <Scissors className="w-4 h-4" />
                <span>Gerar PDF de Imposição ({pagesPerSheet} por folha)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Result Preview Panel */}
      {result && (
        <div className="bg-[var(--sf)] border border-emerald-500/30 rounded-2xl p-5 md:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--bd)]">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{result.info}</span>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={result.url}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-xs font-semibold text-[var(--tx)] flex items-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir em Nova Aba</span>
              </a>
              <a
                href={result.url}
                download={result.fileName}
                className="px-4 py-2 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] text-xs font-semibold text-white flex items-center gap-1.5 transition-all shadow-md"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar PDF ({formatBytes(result.sizeBytes)})</span>
              </a>
            </div>
          </div>

          {/* Iframe Preview */}
          <div className="rounded-xl overflow-hidden border border-[var(--bd)] bg-[#0B1930]/60">
            <iframe
              src={result.url}
              title="Pré-visualização do PDF de Imposição"
              className="w-full h-[550px] border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
};
