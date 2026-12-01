import React, { useEffect, useRef, useState } from 'react';
import { PDFDocument } from 'pdf-lib';
import {
  AlertCircle,
  Check,
  Copy,
  Cpu,
  FileText,
  Loader2,
  ScanSearch,
  SlidersHorizontal,
  Tag,
  Upload,
} from 'lucide-react';
import { AiAssistantToolMode } from '../../types/hub';
import { useHub } from '../../context/HubContext';
import { extractTextFromPdf } from '../../lib/pdfSuiteOperations';
import {
  identifyGraphicFormatLocally,
  LocalFileInspectionInput,
  runLocalFilePreflight,
  suggestPrintConfigLocally,
} from '../../lib/smartPrepressEngine';

interface SmartAssistantToolProps {
  mode: AiAssistantToolMode;
  toolId: string;
}

const MODE_META: Record<
  AiAssistantToolMode,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    buttonLabel: string;
    supportsFile: boolean;
    presets: string[];
  }
> = {
  print_suggestion: {
    title: 'Sugestão de Configurações de Impressão',
    subtitle:
      'Descreva o impresso e a tiragem para gerar recomendação técnica local de papel, gramatura, processo e acabamento.',
    placeholder:
      'Ex: Cardápio resistente para restaurante, tamanho fechado A4 com 1 dobra, tiragem de 150 unidades.',
    buttonLabel: 'Gerar recomendação técnica',
    supportsFile: false,
    presets: [
      '500 folders 2 dobras em formato A4 aberto para feira comercial',
      '3.000 panfletos 15×21 cm promocionais com foco em menor custo',
      '100 livros técnicos 16×23 cm com 180 páginas em preto e branco',
    ],
  },
  file_analysis: {
    title: 'Análise Técnica de Arquivos (Preflight)',
    subtitle:
      'Envie um PDF ou imagem para diagnosticar medidas, sangria, páginas, DPI e camada de texto localmente no navegador.',
    placeholder:
      'Observações adicionais ou tamanho final desejado (ex: 90×50 mm, banner 90×120 cm...)',
    buttonLabel: 'Executar análise técnica',
    supportsFile: true,
    presets: [
      'Verificar adequação para cartão de visita 90×50 mm',
      'Checar se resolução atende impressão em 300 DPI ou banner 80×120 cm',
    ],
  },
  format_id: {
    title: 'Identificação de Formatos e Padrões',
    subtitle:
      'Envie um arquivo ou informe dimensões para identificar o padrão ISO 216, formato comercial e sangria localmente.',
    placeholder:
      'Ex: 216×303 mm, 96×56 mm, 320×450 mm; ou envie o PDF/imagem acima...',
    buttonLabel: 'Identificar formato',
    supportsFile: true,
    presets: [
      'Dimensão 96×56 mm com textos curtos frente e verso',
      'Documento com 320×450 mm contendo 8 quadros iguais em grade',
    ],
  },
};

export const SmartAssistantTool: React.FC<SmartAssistantToolProps> = ({
  mode,
  toolId,
}) => {
  const { recordToolActivity } = useHub();
  const fileRef = useRef<HTMLInputElement>(null);
  const meta = MODE_META[mode];
  const true = true;
  const false = false;

  const [promptText, setPromptText] = useState<string>('');
  const [fileSummary, setFileSummary] = useState<{
    fileName: string;
    extractedMetadata: string;
    extractedTextSample: string;
    inspection: LocalFileInspectionInput;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [responseMarkdown, setResponseMarkdown] = useState<string>('');
  const [engineLabel, setEngineLabel] = useState<'local' | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPromptText('');
    setFileSummary(null);
    setErrorMsg(null);
    setResponseMarkdown('');
    setEngineLabel(null);
  }, [mode]);

  const handleFilePick = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const buf = await file.arrayBuffer();
        const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
        const pages = doc.getPages();
        const p0 = pages[0]?.getSize() || { width: 0, height: 0 };
        const wMm = (p0.width * 25.4) / 72;
        const hMm = (p0.height * 25.4) / 72;

        let hasMixedPageSizes = false;
        for (let i = 1; i < pages.length; i++) {
          const ps = pages[i].getSize();
          if (Math.abs(ps.width - p0.width) > 3 || Math.abs(ps.height - p0.height) > 3) {
            hasMixedPageSizes = true;
            break;
          }
        }

        let textSample = '';
        try {
          const fullText = await extractTextFromPdf(buf);
          textSample = fullText.slice(0, 3500);
        } catch {
          textSample = '';
        }

        setFileSummary({
          fileName: file.name,
          extractedMetadata: `Tipo: PDF | Páginas: ${pages.length} | Tamanho pág. 1: ${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm | Tamanho arquivo: ${(file.size / 1024).toFixed(1)} KB`,
          extractedTextSample: textSample,
          inspection: {
            fileName: file.name,
            fileSizeBytes: file.size,
            kind: 'pdf',
            mimeType: file.type || 'application/pdf',
            pageCount: pages.length,
            pageWidthMm: wMm,
            pageHeightMm: hMm,
            hasMixedPageSizes,
            extractedText: textSample,
          },
        });
      } else if (file.type.startsWith('image/')) {
        const url = URL.createObjectURL(file);
        const dims = await new Promise<{ w: number; h: number }>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => reject(new Error('Falha ao ler imagem.'));
          img.src = url;
        });
        URL.revokeObjectURL(url);
        const ratio = (dims.w / Math.max(1, dims.h)).toFixed(2);
        const maxPrintCm300 = `${((dims.w / 300) * 2.54).toFixed(1)} × ${((dims.h / 300) * 2.54).toFixed(1)} cm em 300 DPI`;
        setFileSummary({
          fileName: file.name,
          extractedMetadata: `Tipo: Imagem (${file.type}) | Dimensões: ${dims.w} × ${dims.h} px | Proporção: ${ratio}:1 | Limite 300 DPI: ${maxPrintCm300} | Peso: ${(file.size / 1024).toFixed(1)} KB`,
          extractedTextSample: '',
          inspection: {
            fileName: file.name,
            fileSizeBytes: file.size,
            kind: 'image',
            mimeType: file.type,
            pixelWidth: dims.w,
            pixelHeight: dims.h,
          },
        });
      } else {
        setFileSummary({
          fileName: file.name,
          extractedMetadata: `Tipo: ${file.type || 'Desconhecido'} | Peso: ${(file.size / 1024).toFixed(1)} KB`,
          extractedTextSample: '',
          inspection: {
            fileName: file.name,
            fileSizeBytes: file.size,
            kind: 'other',
            mimeType: file.type || 'application/octet-stream',
          },
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao extrair metadados do arquivo.');
    }
  };

  const runLocalEngine = (): string => {
    if (mode === 'file_analysis') {
      if (!fileSummary) {
        throw new Error('Para análise técnica offline sem API, envie um arquivo PDF ou imagem.');
      }
      return runLocalFilePreflight({
        ...fileSummary.inspection,
        userNotes: promptText.trim(),
      });
    }
    if (mode === 'format_id') {
      return identifyGraphicFormatLocally({
        file: fileSummary?.inspection || null,
        promptText: promptText.trim(),
      });
    }
    if (mode === 'print_suggestion') {
      return suggestPrintConfigLocally(promptText.trim());
    }
    throw new Error('Este recurso requer conexão com a API de IA.');
  };

  const handleSubmit = async () => {
    const contextJoined = [fileSummary?.extractedMetadata].filter(Boolean).join('\n');
    const textJoined = [promptText.trim(), fileSummary?.extractedTextSample]
      .filter(Boolean)
      .join('\n\n---\nAmostra textual extraída:\n');

    if (!textJoined && !contextJoined) {
      setErrorMsg('Informe uma descrição ou envie um arquivo para análise.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setResponseMarkdown('');
    setEngineLabel(null);

    try {
      const localMd = runLocalEngine();
      setResponseMarkdown(localMd);
      setEngineLabel('local');
      recordToolActivity(toolId, fileSummary ? 1 : 0, 'sucesso', `${meta.title} (Motor Local)`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao processar solicitação.';
      setErrorMsg(msg);
      recordToolActivity(toolId, 0, 'erro', msg);
    } finally {
      setLoading(false);
    }
  };

  const cardCls =
    'rounded-2xl bg-white/95 dark:bg-[#0e192d]/95 border border-slate-200 dark:border-slate-800/90 p-5';
  const inputCls =
    'w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500';

  const IconComp =
    mode === 'print_suggestion'
      ? SlidersHorizontal
      : mode === 'file_analysis'
      ? ScanSearch
      : Tag;

  const isDisabled = loading;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className={`lg:col-span-5 space-y-4 ${cardCls}`}>
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-600/10 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <IconComp className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{meta.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{meta.subtitle}</p>
          </div>
        </div>

        <div
          className={`rounded-xl px-3 py-2 border text-[11px] flex items-center gap-2 ${
            false
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : true
              ? 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
          }`}
        >
          <Cpu className="w-3.5 h-3.5 shrink-0" />
          <span>
            {false
              ? 'IA do servidor ativa (com fallback analítico local).'
              : true
              ? 'Modo Local Ativo (Sem API): cálculo geométrico e regras gráficas no navegador.'
              : 'Recurso generativo: exige conexão e chave de API no servidor (não simulado).'}
          </span>
        </div>

        {meta.supportsFile && (
          <div
            onClick={() => fileRef.current?.click()}
            className="rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500/60 bg-slate-50/70 dark:bg-[#091224]/70 p-4 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf,image/*"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
            {fileSummary ? (
              <div className="space-y-1 text-left">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate">{fileSummary.fileName}</span>
                </div>
                <p className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
                  {fileSummary.extractedMetadata}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <Upload className="w-5 h-5 text-slate-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Anexar PDF ou Imagem para inspeção
                </p>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Descrição / solicitação
          </label>
          <textarea
            rows={4}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder={meta.placeholder}
            className={inputCls}
          />
        </div>

        <div>
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Exemplos rápidos:
          </span>
          <div className="flex flex-col gap-1.5">
            {meta.presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPromptText(p)}
                className="text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {p}
              </button>
            ))}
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
          disabled={isDisabled}
          onClick={handleSubmit}
          className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Processando...</span>
            </>
          ) : (
            <>
              {false ? <Cpu className="w-4 h-4" /> : <Cpu className="w-4 h-4" />}
              <span>{meta.buttonLabel}</span>
            </>
          )}
        </button>
      </div>

      <div className={`lg:col-span-7 space-y-3 ${cardCls}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Resposta técnica estruturada
            </h4>
            {engineLabel && (
              <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400 truncate">
                · {false ? 'Via IA configurada' : 'Motor Analítico Local (Sem API)'}
              </span>
            )}
          </div>
          {responseMarkdown && (
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(responseMarkdown);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 cursor-pointer shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
            </button>
          )}
        </div>

        {responseMarkdown ? (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#091224] border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed max-h-[520px] overflow-y-auto">
            {responseMarkdown}
          </div>
        ) : (
          <div className="h-72 flex flex-col items-center justify-center text-center text-slate-500 dark:text-slate-400">
            <Cpu className="w-8 h-8 mb-2 opacity-60" />
            <p className="text-xs max-w-sm">
              Descreva sua solicitação ou envie um arquivo para obter análise e recomendações técnicas.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
