import React, { useState, useRef, useEffect } from 'react';
import { PdfCategory, PdfToolId, FileItem } from '../types';
import { readFileItem, formatBytes, combinePdfsAndImages } from '../lib/pdfUtils';
import { renderAllPdfPagesThumbnails, PdfPagePreview } from '../lib/pdfThumbnail';
import {
  mergePdfBuffers,
  splitPdfIntoRanges,
  removePagesFromPdf,
  extractPagesFromPdf,
  organizePdfPages,
  compressPdf,
  repairPdf,
  rotatePdf,
  addPageNumbersToPdf,
  addWatermarkToPdf,
  cropPdf,
  addSignatureToPdf,
  redactPdfAreas,
  convertPdfPagesToJpg,
  convertToPdfA,
  convertHtmlOrTextToPdf,
  parsePageNumberList,
  runOcrOnPdf,
  editPdfWithAnnotations,
  inspectPdfFormFields,
  fillPdfFormFields,
  unlockPdfWithPassword,
  protectPdfWithPassword,
  comparePdfs,
  runPdfAiAssistant,
  executeWorkflowPipeline,
  PageNumberConfig,
  PdfEditAnnotation,
  PdfFormFieldInfo,
  RedactionRect,
  PdfPageComparisonResult,
  WorkflowStepId,
} from '../lib/pdfSuiteOperations';
import {
  wordBufferToPdf,
  pptBufferToPdf,
  excelBufferToPdf,
  pdfToDocx,
  pdfToPptx,
  pdfToXlsx,
  dataUrlsToPdf,
  createZipFromEntries,
} from '../lib/pdfOfficeConverters';
import {
  FileText,
  Layers,
  Split,
  Trash2,
  Download,
  Upload,
  RotateCw,
  Camera,
  Archive,
  Wrench,
  Search,
  Image as ImageIcon,
  FileSpreadsheet,
  Presentation,
  Code,
  FileCheck,
  Hash,
  Stamp,
  Crop,
  Edit3,
  CheckSquare,
  Lock,
  Unlock,
  PenTool,
  EyeOff,
  GitCompare,
  Sparkles,
  Languages,
  FileCode,
  Workflow,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Plus,
  ChevronRight,
  Sliders,
  Copy,
  Check,
  Package,
  X,
} from 'lucide-react';

interface ToolDef {
  id: PdfToolId;
  category: PdfCategory;
  name: string;
  desc: string;
  icon: React.ReactNode;
  popular?: boolean;
}

const ALL_TOOLS: ToolDef[] = [
  // 1. Organização
  { id: 'juntar', category: 'organizacao', name: '1. Juntar PDF', desc: 'Mescle múltiplos PDFs em uma ordem personalizada num só documento.', icon: <Layers className="w-5 h-5 text-blue-400" />, popular: true },
  { id: 'dividir', category: 'organizacao', name: '2. Dividir PDF', desc: 'Divida por faixas de páginas ou separe cada página em arquivos independentes.', icon: <Split className="w-5 h-5 text-indigo-400" /> },
  { id: 'remover_paginas', category: 'organizacao', name: '3. Remover páginas', desc: 'Elimine páginas indesejadas do seu PDF selecionando os números ou faixas.', icon: <Trash2 className="w-5 h-5 text-rose-400" /> },
  { id: 'extrair_paginas', category: 'organizacao', name: '4. Extrair páginas', desc: 'Gere um novo PDF contendo apenas as páginas selecionadas.', icon: <FileText className="w-5 h-5 text-emerald-400" /> },
  { id: 'organizar', category: 'organizacao', name: '5. Organizar PDF', desc: 'Visualize miniaturas, reordene, gire ou remova páginas livremente.', icon: <Sliders className="w-5 h-5 text-cyan-400" /> },
  { id: 'digitalizar', category: 'organizacao', name: '6. Digitalizar para PDF', desc: 'Capture folhas pela câmera/webcam ou importe fotos de documentos para PDF.', icon: <Camera className="w-5 h-5 text-teal-400" /> },

  // 2. Otimização
  { id: 'comprimir', category: 'otimizacao', name: '7. Comprimir PDF', desc: 'Reduza o tamanho do arquivo para envio mantendo legibilidade.', icon: <Archive className="w-5 h-5 text-amber-400" />, popular: true },
  { id: 'reparar', category: 'otimizacao', name: '8. Reparar PDF', desc: 'Reconstrua a árvore de objetos e recupere documentos corrompidos.', icon: <Wrench className="w-5 h-5 text-orange-400" /> },
  { id: 'ocr', category: 'otimizacao', name: '9. OCR PDF', desc: 'Reconheça e extraia texto de PDFs vetoriais e páginas escaneadas.', icon: <Search className="w-5 h-5 text-yellow-400" /> },

  // 3. Converter para PDF
  { id: 'jpg_para_pdf', category: 'converter_para', name: '10. JPG para PDF', desc: 'Transforme imagens JPG, PNG, WebP e TIFF em documento PDF formatado.', icon: <ImageIcon className="w-5 h-5 text-emerald-400" />, popular: true },
  { id: 'word_para_pdf', category: 'converter_para', name: '11. Word para PDF', desc: 'Converta arquivos DOCX, RTF ou TXT em documento PDF limpo.', icon: <FileText className="w-5 h-5 text-blue-500" /> },
  { id: 'ppt_para_pdf', category: 'converter_para', name: '12. PowerPoint para PDF', desc: 'Transforme apresentações PPTX em páginas de documento PDF 16:9.', icon: <Presentation className="w-5 h-5 text-rose-500" /> },
  { id: 'excel_para_pdf', category: 'converter_para', name: '13. Excel para PDF', desc: 'Formate planilhas XLSX, XLS e CSV em tabelas e relatórios PDF.', icon: <FileSpreadsheet className="w-5 h-5 text-green-500" /> },
  { id: 'html_para_pdf', category: 'converter_para', name: '14. HTML para PDF', desc: 'Converta código HTML ou arquivo .html em páginas PDF diagramadas.', icon: <Code className="w-5 h-5 text-purple-400" /> },

  // 4. Converter de PDF
  { id: 'pdf_para_jpg', category: 'converter_de', name: '15. PDF para JPG', desc: 'Extraia cada página do PDF em imagem JPG de alta definição (até 300 DPI).', icon: <ImageIcon className="w-5 h-5 text-amber-500" />, popular: true },
  { id: 'pdf_para_word', category: 'converter_de', name: '16. PDF para Word', desc: 'Exporte o texto e parágrafos do PDF para documento Word (.docx) real.', icon: <FileText className="w-5 h-5 text-blue-400" /> },
  { id: 'pdf_para_ppt', category: 'converter_de', name: '17. PDF para PowerPoint', desc: 'Converta páginas do PDF em slides editáveis PowerPoint (.pptx).', icon: <Presentation className="w-5 h-5 text-red-400" /> },
  { id: 'pdf_para_excel', category: 'converter_de', name: '18. PDF para Excel', desc: 'Detecte linhas e colunas tabulares do PDF e exporte para planilha .xlsx.', icon: <FileSpreadsheet className="w-5 h-5 text-emerald-500" /> },
  { id: 'pdf_para_pdfa', category: 'converter_de', name: '19. PDF para PDF/A', desc: 'Padronize com metadados XMP ISO PDF/A para arquivamento digital.', icon: <FileCheck className="w-5 h-5 text-sky-400" /> },

  // 5. Edição
  { id: 'rodar', category: 'edicao', name: '20. Rodar PDF', desc: 'Gire páginas 90°, 180° ou 270° (todas, pares ou ímpares).', icon: <RotateCw className="w-5 h-5 text-indigo-400" /> },
  { id: 'numerar_paginas', category: 'edicao', name: '21. Inserir números de página', desc: 'Adicione paginação com cabeçalho ou rodapé em formatos variados.', icon: <Hash className="w-5 h-5 text-pink-400" /> },
  { id: 'marca_dagua', category: 'edicao', name: '22. Inserir marca d\'água', desc: 'Estampe texto confidencial ou logotipo em transparência no documento.', icon: <Stamp className="w-5 h-5 text-cyan-400" /> },
  { id: 'recortar', category: 'edicao', name: '23. Recortar PDF', desc: 'Ajuste margens (CropBox) em milímetros e remova bordas indesejadas.', icon: <Crop className="w-5 h-5 text-lime-400" /> },
  { id: 'editar', category: 'edicao', name: '24. Editar PDF', desc: 'Clique na prévia da página para adicionar textos, destaques e retângulos.', icon: <Edit3 className="w-5 h-5 text-violet-400" /> },
  { id: 'formularios', category: 'edicao', name: '25. Formulários PDF', desc: 'Preencha campos interativos AcroForms e aplique achatamento (flatten).', icon: <CheckSquare className="w-5 h-5 text-teal-400" /> },

  // 6. Segurança
  { id: 'desbloquear', category: 'seguranca', name: '26. Desbloquear PDF', desc: 'Remova restrições de impressão/cópia ou descriptografe com a senha.', icon: <Unlock className="w-5 h-5 text-emerald-400" /> },
  { id: 'proteger', category: 'seguranca', name: '27. Proteger PDF', desc: 'Criptografe seu documento com senha forte RC4 128-bit.', icon: <Lock className="w-5 h-5 text-rose-500" /> },
  { id: 'assinar', category: 'seguranca', name: '28. Assinar PDF', desc: 'Desenhe sua assinatura e posicione em qualquer página e coordenada.', icon: <PenTool className="w-5 h-5 text-blue-400" />, popular: true },
  { id: 'ocultar', category: 'seguranca', name: '29. Ocultar PDF (Tarjar)', desc: 'Selecione áreas na página e aplique tarjas pretas irreversíveis.', icon: <EyeOff className="w-5 h-5 text-gray-400" /> },
  { id: 'comparar', category: 'seguranca', name: '30. Comparar PDF', desc: 'Compare dois PDFs lado a lado com mapa visual de diferenças e texto.', icon: <GitCompare className="w-5 h-5 text-indigo-400" /> },

  // 7. Análise e Extração Local
  { id: 'resumir_pdf', category: 'analise', name: '31. Resumir PDF', desc: 'Extraia pontos principais, estatísticas e frases-chave localmente no navegador.', icon: <Sparkles className="w-5 h-5 text-amber-300" />, popular: true },
  { id: 'pdf_para_markdown', category: 'analise', name: '32. PDF para Markdown', desc: 'Converta relatórios e manuais em formato Markdown limpo e estruturado localmente.', icon: <FileCode className="w-5 h-5 text-emerald-300" /> },

  // 8. Fluxos de Trabalho
  { id: 'fluxos_trabalho', category: 'fluxos', name: '33. Fluxos de trabalho', desc: 'Monte pipelines automáticos encadeando múltiplas etapas em sequência.', icon: <Workflow className="w-5 h-5 text-purple-400" />, popular: true },
];

const CATEGORIES: { id: PdfCategory | 'todos'; label: string }[] = [
  { id: 'todos', label: 'Todas as 33 Ferramentas' },
  { id: 'organizacao', label: '📂 Organização' },
  { id: 'otimizacao', label: '⚡ Otimização' },
  { id: 'converter_para', label: '📥 Converter para PDF' },
  { id: 'converter_de', label: '📤 Converter de PDF' },
  { id: 'edicao', label: '✏️ Edição' },
  { id: 'seguranca', label: '🔒 Segurança' },
  { id: 'analise', label: '🔎 Análise e Extração' },
  { id: 'fluxos', label: '🔄 Fluxos de Trabalho' },
];

const WORKFLOW_STEP_OPTIONS: { id: WorkflowStepId; label: string }[] = [
  { id: 'juntar', label: 'Juntar PDFs enviados' },
  { id: 'rodar', label: 'Rodar páginas' },
  { id: 'recortar', label: 'Recortar margens' },
  { id: 'numerar_paginas', label: 'Inserir números de página' },
  { id: 'marca_dagua', label: 'Aplicar marca d\'água' },
  { id: 'comprimir', label: 'Comprimir PDF' },
  { id: 'pdf_para_pdfa', label: 'Padronizar PDF/A' },
  { id: 'proteger', label: 'Proteger com senha' },
];

interface RawUploadedDoc {
  id: string;
  name: string;
  buffer: ArrayBuffer;
  sizeBytes: number;
}

interface OrganizePageItem {
  id: string;
  pageNum: number;
  rotation: number;
  dataUrl: string;
}

interface PdfToolsSuiteProps {
  initialToolId?: PdfToolId | null;
  embedded?: boolean;
  onActivity?: (info: { filesCount: number; status: 'sucesso' | 'erro'; detail?: string }) => void;
}

export const PdfToolsSuite: React.FC<PdfToolsSuiteProps> = ({
  initialToolId,
  embedded = false,
  onActivity,
}) => {
  const [selectedToolId, setSelectedToolId] = useState<PdfToolId | null>(initialToolId || null);

  useEffect(() => {
    if (initialToolId !== undefined) {
      setSelectedToolId(initialToolId);
    }
  }, [initialToolId]);

  const [activeCategory, setActiveCategory] = useState<PdfCategory | 'todos'>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Uploaded files state (PDF / Images) + Raw Office docs state
  const [uploadedFiles, setUploadedFiles] = useState<FileItem[]>([]);
  const [rawDocs, setRawDocs] = useState<RawUploadedDoc[]>([]);

  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<{
    url?: string;
    fileName?: string;
    sizeBytes?: number;
    info?: string;
    notice?: string;
    textResult?: string;
    multipleOutputs?: { name: string; url: string; sizeBytes?: number }[];
    zipUrl?: string;
    zipName?: string;
    comparisonPages?: PdfPageComparisonResult[];
  } | null>(null);

  useEffect(() => {
    if (successResult && onActivity) {
      const count = Math.max(1, uploadedFiles.length + rawDocs.length);
      onActivity({
        filesCount: count,
        status: 'sucesso',
        detail: successResult.fileName,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [successResult]);

  // Common Tool Options State
  const [splitRanges, setSplitRanges] = useState<string>('1-2, 3-5');
  const [pagesToRemoveInput, setPagesToRemoveInput] = useState<string>('1');
  const [pagesToExtractInput, setPagesToExtractInput] = useState<string>('1, 2');
  const [compressionLevel, setCompressionLevel] = useState<'low' | 'recommended' | 'high'>('recommended');
  const [jpgMode, setJpgMode] = useState<'a4' | 'orig'>('a4');
  const [pdfToJpgDpi, setPdfToJpgDpi] = useState<150 | 200 | 300>(300);

  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [rotateScope, setRotateScope] = useState<'all' | 'even' | 'odd'>('all');
  const [pageNumberFormat, setPageNumberFormat] = useState<PageNumberConfig['format']>('Pagina 1 de n');
  const [pageNumberPosition, setPageNumberPosition] = useState<PageNumberConfig['position']>('bottom-center');
  const [watermarkType, setWatermarkType] = useState<'text' | 'image'>('text');
  const [watermarkText, setWatermarkText] = useState<string>('CONFIDENCIAL');
  const [watermarkImgBuf, setWatermarkImgBuf] = useState<ArrayBuffer | null>(null);
  const [watermarkImgName, setWatermarkImgName] = useState<string>('');
  const [watermarkOpacity, setWatermarkOpacity] = useState<number>(0.25);
  const [watermarkAngle, setWatermarkAngle] = useState<number>(45);
  const [cropMm, setCropMm] = useState<{ top: number; right: number; bottom: number; left: number }>({
    top: 10,
    right: 10,
    bottom: 10,
    left: 10,
  });
  const [pdfPassword, setPdfPassword] = useState<string>('');
  const [unlockPassword, setUnlockPassword] = useState<string>('');
  const [unlockAuthorized, setUnlockAuthorized] = useState<boolean>(false);
  const [htmlContent, setHtmlContent] = useState<string>(
    '<h1>Relatório STALO</h1><p>Documento gerado automaticamente pelo conversor de HTML para PDF.</p><ul><li>Item formatado 1</li><li>Item formatado 2</li></ul>'
  );
  const [aiTargetLanguage, setAiTargetLanguage] = useState<string>('Português (Brasil)');
  const [copiedText, setCopiedText] = useState<boolean>(false);

  // Page Thumbnails (used by Organizar, Editar, Ocultar, Assinar)
  const [pageThumbnails, setPageThumbnails] = useState<PdfPagePreview[]>([]);
  const [loadingThumbnails, setLoadingThumbnails] = useState<boolean>(false);

  // 5. Organizar PDF state
  const [organizeItems, setOrganizeItems] = useState<OrganizePageItem[]>([]);

  // 24. Editar PDF state
  const [editPageNumber, setEditPageNumber] = useState<number>(1);
  const [editModeType, setEditModeType] = useState<'text' | 'rect' | 'highlight'>('text');
  const [editTextInput, setEditTextInput] = useState<string>('APROVADO');
  const [editFontSize, setEditFontSize] = useState<number>(16);
  const [editColorHex, setEditColorHex] = useState<string>('#0067f4');
  const [editAnnotations, setEditAnnotations] = useState<PdfEditAnnotation[]>([]);

  // 25. Formulários PDF state
  const [formFields, setFormFields] = useState<PdfFormFieldInfo[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string | boolean>>({});
  const [flattenForm, setFlattenForm] = useState<boolean>(true);
  const [formInspected, setFormInspected] = useState<boolean>(false);

  // 28. Assinar PDF state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [hasSignature, setHasSignature] = useState<boolean>(false);
  const [sigPageNum, setSigPageNum] = useState<number>(1);
  const [sigXPct, setSigXPct] = useState<number>(65);
  const [sigYPct, setSigYPct] = useState<number>(80);

  // 29. Ocultar / Tarjar state
  const [redactPageNum, setRedactPageNum] = useState<number>(1);
  const [redactRects, setRedactRects] = useState<RedactionRect[]>([]);
  const [redactDragStart, setRedactDragStart] = useState<{ x: number; y: number } | null>(null);
  const [redactDragCurr, setRedactDragCurr] = useState<{ x: number; y: number } | null>(null);
  const [redactIrreversible, setRedactIrreversible] = useState<boolean>(true);

  // 6. Câmera scanner + image upload
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [scannedPages, setScannedPages] = useState<string[]>([]);

  // 34. Workflow builder state
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStepId[]>([
    'juntar',
    'numerar_paginas',
    'comprimir',
  ]);
  const [workflowWatermark, setWorkflowWatermark] = useState<string>('STALO');
  const [workflowPassword, setWorkflowPassword] = useState<string>('');
  const [workflowRotate, setWorkflowRotate] = useState<90 | 180 | 270>(90);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const compareSecondFileRef = useRef<HTMLInputElement>(null);
  const watermarkImgRef = useRef<HTMLInputElement>(null);
  const scanImageUploadRef = useRef<HTMLInputElement>(null);
  const htmlFileInputRef = useRef<HTMLInputElement>(null);
  const [secondCompareFile, setSecondCompareFile] = useState<FileItem | null>(null);

  const filteredTools = ALL_TOOLS.filter((tool) => {
    const matchesCategory = activeCategory === 'todos' || tool.category === activeCategory;
    const matchesSearch =
      searchQuery.trim() === '' ||
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const activeTool = ALL_TOOLS.find((t) => t.id === selectedToolId) || null;

  const isOfficeInputTool =
    activeTool?.id === 'word_para_pdf' ||
    activeTool?.id === 'ppt_para_pdf' ||
    activeTool?.id === 'excel_para_pdf';

  const getAcceptAttr = (): string => {
    if (!activeTool) return '.pdf,application/pdf';
    if (activeTool.id === 'jpg_para_pdf') return 'image/*,.tif,.tiff,.bmp';
    if (activeTool.id === 'word_para_pdf') return '.docx,.txt,.md,.rtf';
    if (activeTool.id === 'ppt_para_pdf') return '.pptx';
    if (activeTool.id === 'excel_para_pdf') return '.xlsx,.xls,.csv';
    return '.pdf,application/pdf';
  };

  // Reset workspace when switching tool
  useEffect(() => {
    setUploadedFiles([]);
    setRawDocs([]);
    setErrorMsg(null);
    setSuccessResult(null);
    setSecondCompareFile(null);
    setPageThumbnails([]);
    setOrganizeItems([]);
    setEditAnnotations([]);
    setEditPageNumber(1);
    setRedactRects([]);
    setRedactPageNum(1);
    setFormFields([]);
    setFormValues({});
    setFormInspected(false);
    setSigPageNum(1);
    setUnlockPassword('');
    setUnlockAuthorized(false);
    stopCamera();
  }, [selectedToolId]);

  // Load previews or form fields automatically when PDF changes for interactive tools
  useEffect(() => {
    const firstFile = uploadedFiles[0];
    if (!firstFile || firstFile.kind !== 'pdf' || !activeTool) return;

    if (
      activeTool.id === 'organizar' ||
      activeTool.id === 'editar' ||
      activeTool.id === 'ocultar' ||
      activeTool.id === 'assinar'
    ) {
      let active = true;
      setLoadingThumbnails(true);
      renderAllPdfPagesThumbnails(firstFile.b, 500)
        .then((previews) => {
          if (!active) return;
          setPageThumbnails(previews);
          if (activeTool.id === 'organizar') {
            setOrganizeItems(
              previews.map((p) => ({
                id: `org-${p.pageNumber}-${Date.now()}`,
                pageNum: p.pageNumber,
                rotation: 0,
                dataUrl: p.dataUrl,
              }))
            );
          }
        })
        .finally(() => {
          if (active) setLoadingThumbnails(false);
        });
      return () => {
        active = false;
      };
    }

    if (activeTool.id === 'formularios') {
      inspectPdfFormFields(firstFile.b)
        .then((fields) => {
          setFormFields(fields);
          const initVals: Record<string, string | boolean> = {};
          fields.forEach((f) => {
            initVals[f.name] = f.value;
          });
          setFormValues(initVals);
          setFormInspected(true);
        })
        .catch(() => {
          setFormFields([]);
          setFormInspected(true);
        });
    }
  }, [uploadedFiles, activeTool?.id]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0 || !activeTool) return;
    setErrorMsg(null);
    setSuccessResult(null);
    const files = Array.from(e.target.files);

    try {
      if (isOfficeInputTool) {
        const parsedDocs: RawUploadedDoc[] = [];
        for (const f of files) {
          parsedDocs.push({
            id: Math.random().toString(36).substring(2, 9),
            name: f.name,
            buffer: await f.arrayBuffer(),
            sizeBytes: f.size,
          });
        }
        setRawDocs(parsedDocs);
      } else {
        const parsed: FileItem[] = [];
        for (const f of files) {
          if (activeTool.id === 'desbloquear' && (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) {
            // Encrypted user-password PDFs fail PDFDocument.load without ignoreEncryption; readFileItem uses ignoreEncryption:true
            try {
              parsed.push(await readFileItem(f));
            } catch {
              const buf = await f.arrayBuffer();
              parsed.push({
                id: Math.random().toString(36).substring(2, 9),
                name: f.name,
                kind: 'pdf',
                format: 'pdf',
                b: buf,
                pages: 1,
                sizeBytes: f.size,
              });
            }
          } else {
            parsed.push(await readFileItem(f));
          }
        }
        const allowMultiple =
          activeTool.id === 'juntar' ||
          activeTool.id === 'jpg_para_pdf' ||
          activeTool.id === 'fluxos_trabalho';
        setUploadedFiles((prev) => (allowMultiple ? [...prev, ...parsed] : parsed.slice(0, 1)));
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao carregar arquivo.');
    }
    e.target.value = '';
  };

  // CAMERA SCANNER HANDLERS
  const startCamera = async () => {
    try {
      setErrorMsg(null);
      setIsCameraActive(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setErrorMsg('Não foi possível acessar a câmera. Verifique as permissões do navegador ou importe fotos abaixo.');
      setIsCameraActive(false);
    }
  };

  const captureCameraPage = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1280;
    canvas.height = videoRef.current.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      setScannedPages((prev) => [...prev, dataUrl]);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((t) => t.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const handleScanPhotoFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    const urls: string[] = [];
    for (const f of files) {
      const reader = new FileReader();
      const url = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(f);
      });
      if (url) urls.push(url);
    }
    setScannedPages((prev) => [...prev, ...urls]);
    e.target.value = '';
  };

  // SIGNATURE DRAWING PAD HANDLERS (normalized canvas resolution scaling)
  const getScaledCanvasPoint = (
    canvas: HTMLCanvasElement,
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: ((clientX - rect.left) * canvas.width) / Math.max(1, rect.width),
      y: ((clientY - rect.top) * canvas.height) / Math.max(1, rect.height),
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    setIsDrawing(true);
    setHasSignature(true);
    const { x, y } = getScaledCanvasPoint(canvas, e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const drawSignature = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { x, y } = getScaledCanvasPoint(canvas, e);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#001b4a';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => setIsDrawing(false);

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasSignature(false);
  };

  // Interactive page click for Tool 24 (Editar PDF)
  const handleEditPageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100);
    const yPct = Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * 100);

    if (editModeType === 'text' && !editTextInput.trim()) return;

    setEditAnnotations((prev) => [
      ...prev,
      {
        id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: editModeType,
        pageNumber: editPageNumber,
        xPct,
        yPct,
        widthPct: editModeType === 'highlight' ? 32 : 22,
        heightPct: editModeType === 'highlight' ? 4 : 10,
        text: editModeType === 'text' ? editTextInput.trim() : undefined,
        fontSize: editFontSize,
        colorHex: editColorHex,
      },
    ]);
  };

  // Interactive drag-select for Tool 29 (Ocultar / Tarjar)
  const handleRedactMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    setRedactDragStart({ x, y });
    setRedactDragCurr({ x, y });
  };

  const handleRedactMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!redactDragStart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100));
    setRedactDragCurr({ x, y });
  };

  const handleRedactMouseUp = () => {
    if (!redactDragStart || !redactDragCurr) return;
    const xPct = Math.min(redactDragStart.x, redactDragCurr.x);
    const yPct = Math.min(redactDragStart.y, redactDragCurr.y);
    const widthPct = Math.abs(redactDragCurr.x - redactDragStart.x);
    const heightPct = Math.abs(redactDragCurr.y - redactDragStart.y);

    if (widthPct > 2 && heightPct > 1.5) {
      setRedactRects((prev) => [
        ...prev,
        {
          pageNumber: redactPageNum,
          xPct: Math.round(xPct * 10) / 10,
          yPct: Math.round(yPct * 10) / 10,
          widthPct: Math.round(widthPct * 10) / 10,
          heightPct: Math.round(heightPct * 10) / 10,
        },
      ]);
    }
    setRedactDragStart(null);
    setRedactDragCurr(null);
  };

  // MAIN RUNNER DISPATCHER FOR ALL 34 TOOLS
  const handleExecuteTool = async () => {
    if (!activeTool) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessResult(null);
    setLoadingStatus('Processando arquivo...');

    try {
      // 1. JUNTAR PDF
      if (activeTool.id === 'juntar') {
        if (uploadedFiles.length < 2) throw new Error('Carregue pelo menos 2 arquivos PDF para juntar.');
        const bytes = await mergePdfBuffers(uploadedFiles.map((f) => f.b));
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `STALO_PDF_Combinado_${uploadedFiles.length}_arquivos.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Mesclados ${uploadedFiles.length} documentos com sucesso!`,
        });
      }

      // 2. DIVIDIR PDF
      else if (activeTool.id === 'dividir') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF para dividir.');
        const splitRes = await splitPdfIntoRanges(uploadedFiles[0].b, splitRanges);
        const outputs = splitRes.map((r) => ({
          name: r.fileName,
          url: URL.createObjectURL(new Blob([r.bytes as unknown as BlobPart], { type: 'application/pdf' })),
          sizeBytes: r.bytes.byteLength,
        }));
        let zipUrl: string | undefined;
        let zipName: string | undefined;
        if (splitRes.length > 1) {
          const zipBytes = await createZipFromEntries(
            splitRes.map((r) => ({ name: r.fileName, data: r.bytes }))
          );
          zipUrl = URL.createObjectURL(new Blob([zipBytes as unknown as BlobPart], { type: 'application/zip' }));
          zipName = `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_dividido.zip`;
        }
        setSuccessResult({
          multipleOutputs: outputs,
          zipUrl,
          zipName,
          info: `${outputs.length} arquivo(s) PDF gerado(s) a partir da divisão.`,
          url: outputs[0]?.url,
          fileName: outputs[0]?.name,
        });
      }

      // 3. REMOVER PÁGINAS
      else if (activeTool.id === 'remover_paginas') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const pagesToRemove = parsePageNumberList(pagesToRemoveInput, uploadedFiles[0].pages);
        const bytes = await removePagesFromPdf(uploadedFiles[0].b, pagesToRemove);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_paginas_removidas.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Páginas [${pagesToRemove.join(', ')}] removidas com sucesso!`,
        });
      }

      // 4. EXTRAIR PÁGINAS
      else if (activeTool.id === 'extrair_paginas') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const pagesToKeep = parsePageNumberList(pagesToExtractInput, uploadedFiles[0].pages);
        const bytes = await extractPagesFromPdf(uploadedFiles[0].b, pagesToKeep);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_paginas_extraidas.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Páginas [${pagesToKeep.join(', ')}] extraídas para um novo PDF!`,
        });
      }

      // 5. ORGANIZAR PÁGINAS
      else if (activeTool.id === 'organizar') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const order =
          organizeItems.length > 0
            ? organizeItems.map((it) => ({ pageNum: it.pageNum, rotation: it.rotation }))
            : Array.from({ length: uploadedFiles[0].pages }, (_, i) => ({ pageNum: i + 1, rotation: 0 }));
        const bytes = await organizePdfPages(uploadedFiles[0].b, order);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_organizado.pdf`,
          sizeBytes: bytes.byteLength,
          info: `${order.length} página(s) organizadas e salvas no novo PDF!`,
        });
      }

      // 6. DIGITALIZAR CÂMERA / FOTOS PARA PDF
      else if (activeTool.id === 'digitalizar') {
        if (scannedPages.length === 0) {
          throw new Error('Capture pelo menos 1 folha com a câmera ou importe fotos abaixo.');
        }
        setLoadingStatus('Gerando documento PDF multipáginas...');
        const bytes = await dataUrlsToPdf(scannedPages);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `STALO_Digitalizado_${scannedPages.length}_paginas.pdf`,
          sizeBytes: bytes.byteLength,
          info: `${scannedPages.length} página(s) digitalizada(s) para PDF A4 com sucesso!`,
        });
      }

      // 7. COMPRIMIR PDF
      else if (activeTool.id === 'comprimir') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF para comprimir.');
        setLoadingStatus('Otimizando estrutura e imagens do PDF...');
        const res = await compressPdf(uploadedFiles[0].b, compressionLevel);
        const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_comprimido.pdf`,
          sizeBytes: res.newSize,
          info: `De ${formatBytes(res.originalSize)} para ${formatBytes(res.newSize)} (redução de ${res.ratioPercent}%).`,
        });
      }

      // 8. REPARAR PDF
      else if (activeTool.id === 'reparar') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF para reparar.');
        const bytes = await repairPdf(uploadedFiles[0].b);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_reparado.pdf`,
          sizeBytes: bytes.byteLength,
          info: 'Estrutura do PDF reconstruída e recuperada com sucesso!',
        });
      }

      // 9. OCR PDF (TEXTO EMBUTIDO + TESSERACT OCR AUTOMÁTICO)
      else if (activeTool.id === 'ocr') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um PDF para extrair texto com OCR.');
        const res = await runOcrOnPdf(uploadedFiles[0].b, (msg) => setLoadingStatus(msg));
        setSuccessResult({
          textResult: res.text || 'Nenhum texto reconhecido nas páginas.',
          info:
            res.ocrPagesCount > 0
              ? `OCR concluído em ${res.totalPages} página(s) (${res.ocrPagesCount} página(s) escaneada(s) reconhecida(s) via OCR óptico)!`
              : `Texto extraído de ${res.totalPages} página(s) vetoriais!`,
        });
      }

      // 10. JPG / IMAGENS PARA PDF
      else if (activeTool.id === 'jpg_para_pdf') {
        if (uploadedFiles.length === 0) throw new Error('Carregue pelo menos 1 imagem para converter.');
        setLoadingStatus('Convertendo imagens para PDF...');
        const res = await combinePdfsAndImages(uploadedFiles, jpgMode);
        const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `STALO_Imagens_${uploadedFiles.length}_paginas.pdf`,
          sizeBytes: res.bytes.byteLength,
          info: `${uploadedFiles.length} imagem(ns) convertida(s) para PDF (${jpgMode === 'a4' ? 'Folha A4' : 'Tamanho Original'})!`,
        });
      }

      // 11. WORD PARA PDF
      else if (activeTool.id === 'word_para_pdf') {
        if (rawDocs.length === 0) throw new Error('Carregue um arquivo .docx, .txt ou .rtf para converter.');
        setLoadingStatus('Convertendo documento Word para PDF...');
        const bytes = await wordBufferToPdf(rawDocs[0].buffer, rawDocs[0].name);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${rawDocs[0].name.replace(/\.[^/.]+$/, '')}.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Documento "${rawDocs[0].name}" convertido para PDF A4 com sucesso!`,
        });
      }

      // 12. POWERPOINT PARA PDF
      else if (activeTool.id === 'ppt_para_pdf') {
        if (rawDocs.length === 0) throw new Error('Carregue uma apresentação .pptx para converter.');
        setLoadingStatus('Convertendo slides PowerPoint para PDF...');
        const bytes = await pptBufferToPdf(rawDocs[0].buffer, rawDocs[0].name);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${rawDocs[0].name.replace(/\.[^/.]+$/, '')}.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Apresentação "${rawDocs[0].name}" convertida em slides PDF!`,
        });
      }

      // 13. EXCEL PARA PDF
      else if (activeTool.id === 'excel_para_pdf') {
        if (rawDocs.length === 0) throw new Error('Carregue uma planilha .xlsx, .xls ou .csv para converter.');
        setLoadingStatus('Formatando tabelas da planilha em PDF...');
        const bytes = await excelBufferToPdf(rawDocs[0].buffer, rawDocs[0].name);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${rawDocs[0].name.replace(/\.[^/.]+$/, '')}.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Planilha "${rawDocs[0].name}" convertida para PDF paisagem!`,
        });
      }

      // 14. HTML PARA PDF
      else if (activeTool.id === 'html_para_pdf') {
        if (!htmlContent.trim()) throw new Error('Insira ou importe código HTML para converter.');
        const bytes = await convertHtmlOrTextToPdf('Documento HTML Convertido', htmlContent);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: 'STALO_Documento_HTML.pdf',
          sizeBytes: bytes.byteLength,
          info: 'HTML diagramado e convertido para PDF A4!',
        });
      }

      // 15. PDF PARA JPG
      else if (activeTool.id === 'pdf_para_jpg') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        setLoadingStatus(`Renderizando páginas a ${pdfToJpgDpi} DPI...`);
        const pagesJpg = await convertPdfPagesToJpg(uploadedFiles[0].b, pdfToJpgDpi);
        const outputs = pagesJpg.map((p) => ({
          name: p.fileName,
          url: URL.createObjectURL(p.blob),
          sizeBytes: p.blob.size,
        }));
        let zipUrl: string | undefined;
        let zipName: string | undefined;
        if (pagesJpg.length > 1) {
          const zipBytes = await createZipFromEntries(
            pagesJpg.map((p) => ({ name: p.fileName, data: p.blob }))
          );
          zipUrl = URL.createObjectURL(new Blob([zipBytes as unknown as BlobPart], { type: 'application/zip' }));
          zipName = `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_imagens_${pdfToJpgDpi}dpi.zip`;
        }
        setSuccessResult({
          multipleOutputs: outputs,
          zipUrl,
          zipName,
          info: `${outputs.length} página(s) exportada(s) em JPG (${pdfToJpgDpi} DPI)!`,
          url: outputs[0]?.url,
          fileName: outputs[0]?.name,
        });
      }

      // 16. PDF PARA WORD (.DOCX REAL)
      else if (activeTool.id === 'pdf_para_word') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um PDF.');
        setLoadingStatus('Gerando pacote Word (.docx)...');
        const docxBytes = await pdfToDocx(
          uploadedFiles[0].b,
          uploadedFiles[0].name.replace(/\.pdf$/i, '')
        );
        const blob = new Blob([docxBytes as unknown as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}.docx`,
          sizeBytes: docxBytes.byteLength,
          info: 'Documento Word (.docx) válido gerado com sucesso!',
        });
      }

      // 17. PDF PARA POWERPOINT (.PPTX REAL)
      else if (activeTool.id === 'pdf_para_ppt') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um PDF.');
        setLoadingStatus('Construindo apresentação PowerPoint (.pptx)...');
        const pptxBytes = await pdfToPptx(uploadedFiles[0].b);
        const blob = new Blob([pptxBytes as unknown as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}.pptx`,
          sizeBytes: pptxBytes.byteLength,
          info: `Apresentação PowerPoint (.pptx) criada com ${uploadedFiles[0].pages} slide(s)!`,
        });
      }

      // 18. PDF PARA EXCEL (.XLSX REAL)
      else if (activeTool.id === 'pdf_para_excel') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um PDF.');
        setLoadingStatus('Extraindo linhas e colunas para Excel (.xlsx)...');
        const xlsxBytes = await pdfToXlsx(uploadedFiles[0].b);
        const blob = new Blob([xlsxBytes as unknown as BlobPart], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}.xlsx`,
          sizeBytes: xlsxBytes.byteLength,
          info: 'Dados tabulares exportados para planilha Excel (.xlsx)!',
        });
      }

      // 19. PDF PARA PDF/A
      else if (activeTool.id === 'pdf_para_pdfa') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um PDF.');
        const bytes = await convertToPdfA(uploadedFiles[0].b);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_PDFA.pdf`,
          sizeBytes: bytes.byteLength,
          info: 'Metadados XMP ISO PDF/A-1b gravados com sucesso!',
        });
      }

      // 20. RODAR PDF
      else if (activeTool.id === 'rodar') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const bytes = await rotatePdf(uploadedFiles[0].b, rotateAngle, rotateScope);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_girado_${rotateAngle}deg.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Páginas giradas em ${rotateAngle}° com sucesso!`,
        });
      }

      // 21. NÚMEROS DE PÁGINA
      else if (activeTool.id === 'numerar_paginas') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const bytes = await addPageNumbersToPdf(uploadedFiles[0].b, {
          format: pageNumberFormat,
          position: pageNumberPosition,
          fontSize: 10,
          marginMm: 12,
          startPage: 1,
          firstNumber: 1,
        });
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_numerado.pdf`,
          sizeBytes: bytes.byteLength,
          info: 'Numeração de páginas inserida com sucesso!',
        });
      }

      // 22. MARCA D'ÁGUA
      else if (activeTool.id === 'marca_dagua') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        if (watermarkType === 'image' && !watermarkImgBuf) {
          throw new Error('Selecione uma imagem PNG ou JPG para a marca d\'água.');
        }
        const bytes = await addWatermarkToPdf(uploadedFiles[0].b, {
          type: watermarkType,
          text: watermarkText,
          imageBuffer: watermarkImgBuf || undefined,
          opacity: watermarkOpacity,
          fontSize: 42,
          rotationAngle: watermarkAngle,
        });
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_marca_dagua.pdf`,
          sizeBytes: bytes.byteLength,
          info:
            watermarkType === 'image'
              ? `Logotipo "${watermarkImgName}" aplicado como marca d'água!`
              : `Marca d'água "${watermarkText}" aplicada em todas as páginas!`,
        });
      }

      // 23. RECORTAR PDF
      else if (activeTool.id === 'recortar') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const bytes = await cropPdf(uploadedFiles[0].b, cropMm);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_recortado.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Margens recortadas (${cropMm.top}mm topo, ${cropMm.right}mm dir, ${cropMm.bottom}mm inf, ${cropMm.left}mm esq)!`,
        });
      }

      // 24. EDITAR PDF
      else if (activeTool.id === 'editar') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const bytes = await editPdfWithAnnotations(uploadedFiles[0].b, editAnnotations);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_editado.pdf`,
          sizeBytes: bytes.byteLength,
          info: `${editAnnotations.length} anotação(ões) aplicada(s) no PDF com sucesso!`,
        });
      }

      // 25. FORMULÁRIOS PDF
      else if (activeTool.id === 'formularios') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const bytes = await fillPdfFormFields(uploadedFiles[0].b, formValues, flattenForm);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_preenchido.pdf`,
          sizeBytes: bytes.byteLength,
          info:
            formFields.length > 0
              ? `Formulário preenchido (${formFields.length} campos)${flattenForm ? ' e achatado (flatten)' : ''}!`
              : 'PDF regravado com sucesso!',
        });
      }

      // 26. DESBLOQUEAR PDF
      else if (activeTool.id === 'desbloquear') {
        if (uploadedFiles.length === 0) throw new Error('Selecione o arquivo PDF protegido.');
        if (!unlockAuthorized) {
          throw new Error(
            'Confirme que possui autorização legítima do titular para desbloquear este documento.'
          );
        }
        setLoadingStatus('Validando senha autorizada e gerando PDF desbloqueado...');
        const bytes = await unlockPdfWithPassword(
          uploadedFiles[0].b,
          unlockPassword,
          unlockAuthorized
        );
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_desbloqueado.pdf`,
          sizeBytes: bytes.byteLength,
          info: 'Documento validado e exportado sem bloqueio com sucesso.',
        });
      }

      // 27. PROTEGER PDF
      else if (activeTool.id === 'proteger') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        if (!pdfPassword.trim()) throw new Error('Digite uma senha de proteção.');
        setLoadingStatus('Criptografando documento com RC4 128-bit...');
        const bytes = await protectPdfWithPassword(uploadedFiles[0].b, pdfPassword);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_protegido.pdf`,
          sizeBytes: bytes.byteLength,
          info: 'PDF criptografado com senha com sucesso! Só poderá ser aberto com a senha definida.',
        });
      }

      // 28. ASSINAR PDF
      else if (activeTool.id === 'assinar') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        const canvas = canvasRef.current;
        if (!canvas || !hasSignature) throw new Error('Desenhe sua assinatura no quadro abaixo.');
        const sigDataUrl = canvas.toDataURL('image/png');
        const sigBlob = await (await fetch(sigDataUrl)).arrayBuffer();
        const bytes = await addSignatureToPdf(
          uploadedFiles[0].b,
          sigBlob,
          sigPageNum,
          sigXPct,
          sigYPct
        );
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_assinado.pdf`,
          sizeBytes: bytes.byteLength,
          info: `Assinatura aplicada na página ${sigPageNum} (${sigXPct}%, ${sigYPct}%)!`,
        });
      }

      // 29. OCULTAR / TARJAR PDF
      else if (activeTool.id === 'ocultar') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um arquivo PDF.');
        if (redactRects.length === 0) {
          throw new Error('Arraste sobre a prévia da página para marcar pelo menos 1 área a tarjar.');
        }
        setLoadingStatus('Aplicando tarjas de segurança...');
        const bytes = await redactPdfAreas(uploadedFiles[0].b, redactRects, redactIrreversible);
        const blob = new Blob([bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_tarjado.pdf`,
          sizeBytes: bytes.byteLength,
          info: `${redactRects.length} área(s) ocultada(s)${redactIrreversible ? ' de forma irreversível' : ''}!`,
        });
      }

      // 30. COMPARAR PDF
      else if (activeTool.id === 'comparar') {
        if (uploadedFiles.length === 0 || !secondCompareFile) {
          throw new Error('Selecione os dois documentos PDF para comparar.');
        }
        setLoadingStatus('Comparando páginas pixel a pixel e texto...');
        const cmp = await comparePdfs(uploadedFiles[0].b, secondCompareFile.b);
        setSuccessResult({
          comparisonPages: cmp.pages,
          textResult: cmp.summaryText,
          info: `Comparação concluída: "${uploadedFiles[0].name}" (${cmp.totalPagesA} pág.) vs "${secondCompareFile.name}" (${cmp.totalPagesB} pág.).`,
        });
      }

      // 31. RESUMIR PDF (EXTRATIVO LOCAL)
      else if (activeTool.id === 'resumir_pdf') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um PDF para resumir.');
        setLoadingStatus('Analisando conteúdo do documento...');
        const res = await runPdfAiAssistant({
          action: 'summarize',
          buffer: uploadedFiles[0].b,
          fileName: uploadedFiles[0].name,
          pageCount: uploadedFiles[0].pages,
        });
        setSuccessResult({
          textResult: res.text,
          notice: res.notice,
          info: 'Resumo extrativo estruturado gerado localmente!',
        });
      }

      // 33. PDF PARA MARKDOWN
      else if (activeTool.id === 'pdf_para_markdown') {
        if (uploadedFiles.length === 0) throw new Error('Selecione um PDF.');
        setLoadingStatus('Estruturando documento em Markdown...');
        const res = await runPdfAiAssistant({
          action: 'markdown',
          buffer: uploadedFiles[0].b,
          fileName: uploadedFiles[0].name,
          pageCount: uploadedFiles[0].pages,
        });
        const mdBlob = new Blob([res.text], { type: 'text/markdown;charset=utf-8' });
        setSuccessResult({
          textResult: res.text,
          notice: res.notice,
          url: URL.createObjectURL(mdBlob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}.md`,
          sizeBytes: mdBlob.size,
          info: 'Documento convertido para Markdown (.md)!',
        });
      }

      // 34. FLUXOS DE TRABALHO PERSONALIZADOS
      else if (activeTool.id === 'fluxos_trabalho') {
        if (uploadedFiles.length === 0) throw new Error('Carregue pelo menos 1 PDF de entrada.');
        setLoadingStatus(`Executando pipeline de ${workflowSteps.length} etapa(s)...`);
        const res = await executeWorkflowPipeline(
          uploadedFiles.map((f) => f.b),
          workflowSteps,
          {
            rotateAngle: workflowRotate,
            watermarkText: workflowWatermark,
            password: workflowPassword,
            compressionLevel: 'recommended',
          }
        );
        const blob = new Blob([res.bytes as unknown as BlobPart], { type: 'application/pdf' });
        setSuccessResult({
          url: URL.createObjectURL(blob),
          fileName: `${uploadedFiles[0].name.replace(/\.pdf$/i, '')}_fluxo_concluido.pdf`,
          sizeBytes: res.bytes.byteLength,
          info: `Pipeline executado: ${res.executedSteps.join(' → ')}!`,
        });
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Falha ao executar ferramenta.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (txt: string) => {
    navigator.clipboard.writeText(txt);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const hasReadyInput =
    activeTool?.id === 'html_para_pdf'
      ? htmlContent.trim().length > 0
      : activeTool?.id === 'digitalizar'
      ? scannedPages.length > 0
      : isOfficeInputTool
      ? rawDocs.length > 0
      : uploadedFiles.length > 0;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {!activeTool ? (
        <div className="space-y-6 animate-in fade-in duration-150">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#174A78]/30 border border-[#DCE8F2]/25 text-[#DCE8F2] text-xs font-semibold uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5 text-[#0067f4]" />
              <span>Suíte Completa de 34 Ferramentas PDF</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--tx)] tracking-tight">
              Tudo o que você precisa para manipular PDFs em um só lugar
            </h1>
            <p className="text-sm text-[var(--mt)] mt-1 max-w-3xl leading-relaxed">
              Junte, divida, comprima, converta de/para Office e imagens, assine, proteja, edite, compare e use inteligência artificial para resumir e traduzir documentos.
            </p>
          </div>

          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--mt)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar entre as 34 ferramentas (ex: comprimir, assinar, marca d'água, dividir, word, ocr)..."
                className="w-full bg-[var(--sf)] border border-[var(--bd)] rounded-xl pl-10 pr-4 py-3 text-xs md:text-sm text-[var(--tx)] placeholder:text-[var(--mt)] focus:outline-hidden focus:border-[#0067f4]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-[var(--mt)] hover:text-white cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    activeCategory === cat.id
                      ? 'bg-[#001b4a] text-white border border-[#0067f4] shadow-xs'
                      : 'bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[var(--mt)] hover:text-white border border-[var(--bd)]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredTools.map((tool) => (
              <button
                key={tool.id}
                onClick={() => setSelectedToolId(tool.id)}
                className="group p-4 rounded-2xl bg-[var(--sf)] hover:bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4]/60 text-left transition-all duration-150 flex flex-col justify-between gap-3 shadow-xs hover:shadow-lg cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="p-2.5 rounded-xl bg-black/30 border border-white/5 group-hover:scale-105 transition-transform">
                      {tool.icon}
                    </div>
                    {tool.popular && (
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#0067f4]/20 text-[#60a5fa] border border-[#0067f4]/40">
                        Popular
                      </span>
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-white group-hover:text-[#0067f4] transition-colors">
                      {tool.name}
                    </h3>
                    <p className="text-xs text-[var(--mt)] mt-1 leading-relaxed line-clamp-2">
                      {tool.desc}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[11px] font-semibold text-[#0067f4] pt-2 border-t border-[var(--bd)]/50">
                  <span>Abrir ferramenta</span>
                  <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-6 animate-in fade-in duration-150">
          {!embedded && (
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[var(--bd)]">
              <button
                onClick={() => setSelectedToolId(null)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--mt)] hover:text-[var(--tx)] px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar ao catálogo (34 Ferramentas)</span>
              </button>

              <span className="text-xs text-[var(--mt)] font-mono">
                Ferramenta #{activeTool.name.split('.')[0]}
              </span>
            </div>
          )}

          <div className="flex items-start gap-3.5">
            <div className="p-3.5 rounded-2xl bg-[#001b4a] border border-[#0067f4] text-[#0067f4]">
              {activeTool.icon}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[var(--tx)] tracking-tight">{activeTool.name}</h1>
              <p className="text-sm text-[var(--mt)] mt-0.5">{activeTool.desc}</p>
            </div>
          </div>

          <div className="bg-[var(--sf)] border border-[var(--bd)] rounded-2xl p-5 md:p-6 space-y-6">
            {/* UPLOAD ZONE (All tools except html_para_pdf and digitalizar) */}
            {activeTool.id !== 'html_para_pdf' && activeTool.id !== 'digitalizar' && (
              <div className="space-y-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  multiple={
                    activeTool.id === 'juntar' ||
                    activeTool.id === 'jpg_para_pdf' ||
                    activeTool.id === 'fluxos_trabalho'
                  }
                  accept={getAcceptAttr()}
                  className="hidden"
                  onChange={handleUpload}
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[var(--bd)] hover:border-[#0067f4] bg-[#0B1930]/40 rounded-xl p-6 text-center cursor-pointer transition-all hover:bg-[#001b4a]/20"
                >
                  <div className="flex flex-col items-center gap-2">
                    <Upload className="w-6 h-6 text-[#0067f4]" />
                    <p className="font-semibold text-xs md:text-sm text-[var(--tx)]">
                      {activeTool.id === 'jpg_para_pdf'
                        ? 'Clique para escolher imagens (JPG, PNG, WebP, TIFF, BMP)'
                        : activeTool.id === 'word_para_pdf'
                        ? 'Clique para escolher arquivo Word (.docx, .txt, .rtf)'
                        : activeTool.id === 'ppt_para_pdf'
                        ? 'Clique para escolher apresentação PowerPoint (.pptx)'
                        : activeTool.id === 'excel_para_pdf'
                        ? 'Clique para escolher planilha Excel (.xlsx, .xls, .csv)'
                        : 'Clique para escolher o(s) arquivo(s) PDF'}
                    </p>
                    <p className="text-[11px] text-[var(--mt)]">
                      Processamento seguro no seu ambiente
                    </p>
                  </div>
                </div>

                {/* Uploaded Office Docs Badges */}
                {isOfficeInputTool && rawDocs.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--sf2)] border border-[var(--bd)] flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-[var(--tx)] min-w-0">
                      <FileText className="w-4 h-4 text-blue-400 shrink-0" />
                      <span className="truncate font-semibold">{rawDocs[0].name}</span>
                      <span className="text-[10px] text-[var(--mt)] font-mono">
                        ({formatBytes(rawDocs[0].sizeBytes)})
                      </span>
                    </div>
                    <button
                      onClick={() => setRawDocs([])}
                      className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                )}

                {/* Uploaded PDF/Image Files List with Reorder & Remove */}
                {!isOfficeInputTool && uploadedFiles.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--sf2)] border border-[var(--bd)] space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-[var(--tx)]">
                      <span>Arquivo(s) carregado(s) ({uploadedFiles.length}):</span>
                      <button
                        onClick={() => setUploadedFiles([])}
                        className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                      >
                        Limpar tudo
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {uploadedFiles.map((file, i) => (
                        <div
                          key={file.id}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-black/40 border border-[var(--bd)] text-xs text-white"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-mono text-sky-400">{i + 1}.</span>
                            <FileText className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                            <span className="truncate">{file.name}</span>
                            <span className="text-[10px] text-[var(--mt)] font-mono shrink-0">
                              ({file.pages} pág • {formatBytes(file.sizeBytes || 0)})
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            {uploadedFiles.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  disabled={i === 0}
                                  onClick={() => {
                                    const copy = [...uploadedFiles];
                                    const [m] = copy.splice(i, 1);
                                    copy.splice(i - 1, 0, m);
                                    setUploadedFiles(copy);
                                  }}
                                  className="p-1 rounded bg-[var(--sf)] border border-[var(--bd)] disabled:opacity-30 cursor-pointer"
                                  title="Subir"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={i === uploadedFiles.length - 1}
                                  onClick={() => {
                                    const copy = [...uploadedFiles];
                                    const [m] = copy.splice(i, 1);
                                    copy.splice(i + 1, 0, m);
                                    setUploadedFiles(copy);
                                  }}
                                  className="p-1 rounded bg-[var(--sf)] border border-[var(--bd)] disabled:opacity-30 cursor-pointer"
                                  title="Descer"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setUploadedFiles((prev) => prev.filter((_, idx) => idx !== i))}
                              className="p-1 rounded bg-[var(--sf)] border border-[var(--bd)] text-rose-400 hover:border-rose-500 cursor-pointer"
                              title="Remover"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5. ORGANIZAR PDF (VISUAL THUMBNAIL REORDER / ROTATE / REMOVE) */}
            {activeTool.id === 'organizar' && uploadedFiles.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--tx)]">
                    Organize as páginas ({organizeItems.length} página(s)):
                  </span>
                  {loadingThumbnails && (
                    <span className="text-sky-400 flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Carregando miniaturas...
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[420px] overflow-y-auto p-1">
                  {organizeItems.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl bg-[#0B1930] border border-[var(--bd)] flex flex-col gap-2 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono text-sky-400">
                        <span>Pos {idx + 1} (Orig #{item.pageNum})</span>
                        {item.rotation !== 0 && <span className="text-amber-400">{item.rotation}°</span>}
                      </div>
                      <div className="aspect-3/4 bg-white rounded-lg overflow-hidden flex items-center justify-center p-1">
                        <img
                          src={item.dataUrl}
                          alt={`Pág ${item.pageNum}`}
                          style={{ transform: `rotate(${item.rotation}deg)` }}
                          className="max-h-full max-w-full object-contain transition-transform"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const copy = [...organizeItems];
                            const [m] = copy.splice(idx, 1);
                            copy.splice(idx - 1, 0, m);
                            setOrganizeItems(copy);
                          }}
                          className="px-1.5 py-1 rounded bg-[var(--sf2)] border border-[var(--bd)] disabled:opacity-30 cursor-pointer"
                          title="Mover antes"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOrganizeItems((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, rotation: (p.rotation + 90) % 360 } : p
                              )
                            )
                          }
                          className="px-2 py-1 rounded bg-[var(--sf2)] border border-[var(--bd)] text-sky-400 cursor-pointer flex items-center gap-1"
                          title="Girar 90°"
                        >
                          <RotateCw className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === organizeItems.length - 1}
                          onClick={() => {
                            const copy = [...organizeItems];
                            const [m] = copy.splice(idx, 1);
                            copy.splice(idx + 1, 0, m);
                            setOrganizeItems(copy);
                          }}
                          className="px-1.5 py-1 rounded bg-[var(--sf2)] border border-[var(--bd)] disabled:opacity-30 cursor-pointer"
                          title="Mover depois"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setOrganizeItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="px-1.5 py-1 rounded bg-[var(--sf2)] border border-[var(--bd)] text-rose-400 cursor-pointer"
                          title="Excluir página"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6. DIGITALIZAR / CÂMERA + FOTOS */}
            {activeTool.id === 'digitalizar' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {!isCameraActive ? (
                    <button
                      type="button"
                      onClick={startCamera}
                      className="px-4 py-2.5 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Ligar Câmera / Webcam</span>
                    </button>
                  ) : null}

                  <input
                    ref={scanImageUploadRef}
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    onChange={handleScanPhotoFiles}
                  />
                  <button
                    type="button"
                    onClick={() => scanImageUploadRef.current?.click()}
                    className="px-4 py-2.5 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-sky-400" />
                    <span>Importar Fotos do Celular / Scanner</span>
                  </button>
                </div>

                {isCameraActive && (
                  <div className="space-y-3">
                    <div className="relative rounded-2xl overflow-hidden border border-[var(--bd)] bg-black max-w-md mx-auto aspect-video">
                      <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                      <div className="absolute inset-4 border border-dashed border-white/40 pointer-events-none rounded-lg" />
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={captureCameraPage}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Capturar Folha ({scannedPages.length} salvas)</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopCamera}
                        className="px-3 py-2 rounded-xl bg-[var(--sf2)] text-[var(--tx)] text-xs font-semibold hover:bg-[var(--sf3)] cursor-pointer"
                      >
                        Desligar Câmera
                      </button>
                    </div>
                  </div>
                )}

                {scannedPages.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-white font-semibold">
                      <span>Folhas capturadas ({scannedPages.length}):</span>
                      <button
                        type="button"
                        onClick={() => setScannedPages([])}
                        className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                      >
                        Limpar páginas
                      </button>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {scannedPages.map((url, idx) => (
                        <div
                          key={idx}
                          className="relative rounded-lg border border-[var(--bd)] bg-black p-1 group"
                        >
                          <img src={url} alt={`Folha ${idx + 1}`} className="w-full h-24 object-contain" />
                          <button
                            type="button"
                            onClick={() =>
                              setScannedPages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="absolute top-1 right-1 p-1 rounded bg-black/80 text-rose-400 cursor-pointer"
                            title="Remover"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 7. COMPRIMIR PDF OPTIONS */}
            {activeTool.id === 'comprimir' && (
              <div className="space-y-1.5 max-w-md">
                <label className="block text-xs font-semibold text-[var(--tx)]">Nível de compressão:</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'low', label: 'Baixa (Sem perda)' },
                    { id: 'recommended', label: 'Recomendada' },
                    { id: 'high', label: 'Extrema (Menor peso)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCompressionLevel(opt.id as any)}
                      className={`p-2 rounded-xl border text-xs font-semibold cursor-pointer transition-all ${
                        compressionLevel === opt.id
                          ? 'bg-[#001b4a] border-[#0067f4] text-white'
                          : 'bg-[var(--bg)] border-[var(--bd)] text-[var(--mt)] hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 10. JPG PARA PDF OPTIONS */}
            {activeTool.id === 'jpg_para_pdf' && (
              <div className="space-y-1.5 max-w-sm">
                <label className="block text-xs font-semibold text-[var(--tx)]">Enquadramento das imagens:</label>
                <select
                  value={jpgMode}
                  onChange={(e) => setJpgMode(e.target.value as 'a4' | 'orig')}
                  className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                >
                  <option value="a4">Ajustar em Folha A4 (com margem 10mm)</option>
                  <option value="orig">Manter dimensões originais de cada imagem</option>
                </select>
              </div>
            )}

            {/* 14. HTML PARA PDF */}
            {activeTool.id === 'html_para_pdf' && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <label className="block text-xs font-semibold text-[var(--tx)]">
                    Digite ou cole o código HTML / Texto formatado:
                  </label>
                  <input
                    ref={htmlFileInputRef}
                    type="file"
                    accept=".html,.htm,.txt"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setHtmlContent(await f.text());
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => htmlFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-xs text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-sky-400" />
                    <span>Carregar arquivo .html</span>
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={htmlContent}
                  onChange={(e) => setHtmlContent(e.target.value)}
                  className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-3 text-xs text-[var(--tx)] font-mono focus:border-[#0067f4] focus:outline-hidden"
                />
              </div>
            )}

            {/* 15. PDF PARA JPG DPI SELECTOR */}
            {activeTool.id === 'pdf_para_jpg' && (
              <div className="space-y-1.5 max-w-xs">
                <label className="block text-xs font-semibold text-[var(--tx)]">Resolução de exportação (DPI):</label>
                <select
                  value={pdfToJpgDpi}
                  onChange={(e) => setPdfToJpgDpi(Number(e.target.value) as 150 | 200 | 300)}
                  className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                >
                  <option value={300}>300 DPI (Alta Qualidade Gráfica)</option>
                  <option value={200}>200 DPI (Equilibrado)</option>
                  <option value={150}>150 DPI (Leve / Web)</option>
                </select>
              </div>
            )}

            {/* 2. DIVIDIR PDF */}
            {activeTool.id === 'dividir' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--tx)]">
                  Faixas de páginas a dividir (ex: 1-2, 3-5 ou digite "all" para separar todas):
                </label>
                <input
                  type="text"
                  value={splitRanges}
                  onChange={(e) => setSplitRanges(e.target.value)}
                  className="w-full sm:w-80 bg-[var(--bg)] border border-[var(--bd)] rounded-xl px-3 py-2 text-xs text-[var(--tx)]"
                />
              </div>
            )}

            {/* 3. REMOVER PÁGINAS */}
            {activeTool.id === 'remover_paginas' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--tx)]">
                  Páginas ou faixas a remover (ex: 1, 3-5, 8):
                </label>
                <input
                  type="text"
                  value={pagesToRemoveInput}
                  onChange={(e) => setPagesToRemoveInput(e.target.value)}
                  className="w-full sm:w-80 bg-[var(--bg)] border border-[var(--bd)] rounded-xl px-3 py-2 text-xs text-[var(--tx)]"
                />
              </div>
            )}

            {/* 4. EXTRAIR PÁGINAS */}
            {activeTool.id === 'extrair_paginas' && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--tx)]">
                  Páginas ou faixas a extrair (ex: 1, 2-4):
                </label>
                <input
                  type="text"
                  value={pagesToExtractInput}
                  onChange={(e) => setPagesToExtractInput(e.target.value)}
                  className="w-full sm:w-80 bg-[var(--bg)] border border-[var(--bd)] rounded-xl px-3 py-2 text-xs text-[var(--tx)]"
                />
              </div>
            )}

            {/* 20. RODAR PDF */}
            {activeTool.id === 'rodar' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--tx)]">Ângulo de rotação:</label>
                  <select
                    value={rotateAngle}
                    onChange={(e) => setRotateAngle(Number(e.target.value) as any)}
                    className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                  >
                    <option value={90}>90° (Horário)</option>
                    <option value={180}>180° (Invertido)</option>
                    <option value={270}>270° (Anti-horário)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--tx)]">Aplicar em:</label>
                  <select
                    value={rotateScope}
                    onChange={(e) => setRotateScope(e.target.value as any)}
                    className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                  >
                    <option value="all">Todas as páginas</option>
                    <option value="even">Apenas páginas pares</option>
                    <option value="odd">Apenas páginas ímpares</option>
                  </select>
                </div>
              </div>
            )}

            {/* 21. NUMERAÇÃO DE PÁGINAS */}
            {activeTool.id === 'numerar_paginas' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--tx)]">Formato do texto:</label>
                  <select
                    value={pageNumberFormat}
                    onChange={(e) => setPageNumberFormat(e.target.value as any)}
                    className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                  >
                    <option value="Pagina 1 de n">Pág. 1 de N</option>
                    <option value="1 / n">1 / N</option>
                    <option value="Pagina 1">Pág. 1</option>
                    <option value="1">Apenas número (1)</option>
                    <option value="romano">Romano (i, ii, iii...)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--tx)]">Posição na folha:</label>
                  <select
                    value={pageNumberPosition}
                    onChange={(e) => setPageNumberPosition(e.target.value as any)}
                    className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                  >
                    <option value="bottom-center">Rodapé Centralizado</option>
                    <option value="bottom-right">Rodapé Direito</option>
                    <option value="bottom-left">Rodapé Esquerdo</option>
                    <option value="top-center">Cabeçalho Centralizado</option>
                    <option value="top-right">Cabeçalho Direito</option>
                  </select>
                </div>
              </div>
            )}

            {/* 22. MARCA D'ÁGUA */}
            {activeTool.id === 'marca_dagua' && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWatermarkType('text')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      watermarkType === 'text'
                        ? 'bg-[#001b4a] border-[#0067f4] text-white'
                        : 'bg-[var(--bg)] border-[var(--bd)] text-[var(--mt)]'
                    }`}
                  >
                    Texto
                  </button>
                  <button
                    type="button"
                    onClick={() => setWatermarkType('image')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      watermarkType === 'image'
                        ? 'bg-[#001b4a] border-[#0067f4] text-white'
                        : 'bg-[var(--bg)] border-[var(--bd)] text-[var(--mt)]'
                    }`}
                  >
                    Logotipo (PNG/JPG)
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {watermarkType === 'text' ? (
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[var(--tx)]">Texto da Marca d'água:</label>
                      <input
                        type="text"
                        value={watermarkText}
                        onChange={(e) => setWatermarkText(e.target.value)}
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-[var(--tx)]">Imagem da Marca d'água:</label>
                      <input
                        ref={watermarkImgRef}
                        type="file"
                        accept="image/png,image/jpeg"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setWatermarkImgBuf(await f.arrayBuffer());
                            setWatermarkImgName(f.name);
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => watermarkImgRef.current?.click()}
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)] text-left truncate cursor-pointer"
                      >
                        {watermarkImgName || 'Selecionar PNG ou JPG...'}
                      </button>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[var(--tx)]">
                      Opacidade ({Math.round(watermarkOpacity * 100)}%):
                    </label>
                    <input
                      type="range"
                      min="0.05"
                      max="0.85"
                      step="0.05"
                      value={watermarkOpacity}
                      onChange={(e) => setWatermarkOpacity(parseFloat(e.target.value))}
                      className="w-full mt-2"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-[var(--tx)]">Inclinação ({watermarkAngle}°):</label>
                    <input
                      type="number"
                      value={watermarkAngle}
                      onChange={(e) => setWatermarkAngle(Number(e.target.value))}
                      className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 23. RECORTAR PDF (CROPBOX INPUTS) */}
            {activeTool.id === 'recortar' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--tx)]">
                  Margens a remover de cada lado da folha (em milímetros - mm):
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl">
                  {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
                    <div key={side} className="space-y-1">
                      <label className="text-[11px] text-[var(--mt)]">
                        {side === 'top' ? 'Topo (mm)' : side === 'bottom' ? 'Base (mm)' : side === 'left' ? 'Esquerda (mm)' : 'Direita (mm)'}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={cropMm[side]}
                        onChange={(e) =>
                          setCropMm((prev) => ({ ...prev, [side]: Math.max(0, Number(e.target.value)) }))
                        }
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 24. EDITAR PDF (CLIQUE INTERATIVO NA PRÉVIA) */}
            {activeTool.id === 'editar' && uploadedFiles.length > 0 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[var(--tx)]">Ferramenta:</label>
                    <select
                      value={editModeType}
                      onChange={(e) => setEditModeType(e.target.value as any)}
                      className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                    >
                      <option value="text">Carimbo de Texto</option>
                      <option value="highlight">Marca-Texto (Destaque)</option>
                      <option value="rect">Retângulo / Caixa</option>
                    </select>
                  </div>
                  {editModeType === 'text' && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--tx)]">Texto a inserir:</label>
                      <input
                        type="text"
                        value={editTextInput}
                        onChange={(e) => setEditTextInput(e.target.value)}
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[var(--tx)]">Página:</label>
                    <select
                      value={editPageNumber}
                      onChange={(e) => setEditPageNumber(Number(e.target.value))}
                      className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                    >
                      {Array.from({ length: uploadedFiles[0].pages }).map((_, i) => (
                        <option key={i} value={i + 1}>
                          Página {i + 1}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-[var(--tx)]">Cor / Tamanho:</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editColorHex}
                        onChange={(e) => setEditColorHex(e.target.value)}
                        className="h-8 w-10 rounded border border-[var(--bd)] bg-transparent cursor-pointer"
                      />
                      <input
                        type="number"
                        min={8}
                        max={48}
                        value={editFontSize}
                        onChange={(e) => setEditFontSize(Number(e.target.value))}
                        className="w-16 bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                      />
                    </div>
                  </div>
                </div>

                {pageThumbnails[editPageNumber - 1] && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-sky-400 font-semibold">
                        Clique em qualquer ponto da folha abaixo para posicionar ({editAnnotations.length} elemento(s)):
                      </span>
                      {editAnnotations.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setEditAnnotations([])}
                          className="text-rose-400 text-[11px] cursor-pointer"
                        >
                          Limpar anotações
                        </button>
                      )}
                    </div>
                    <div
                      onClick={handleEditPageClick}
                      className="relative max-w-md mx-auto border border-[#0067f4]/50 rounded-xl overflow-hidden bg-white cursor-crosshair select-none"
                    >
                      <img
                        src={pageThumbnails[editPageNumber - 1].dataUrl}
                        alt={`Pág ${editPageNumber}`}
                        className="w-full h-auto block pointer-events-none"
                      />
                      {editAnnotations
                        .filter((a) => a.pageNumber === editPageNumber)
                        .map((ann) => (
                          <div
                            key={ann.id}
                            style={{
                              left: `${ann.xPct}%`,
                              top: `${ann.yPct}%`,
                              color: ann.colorHex,
                              borderColor: ann.type === 'rect' ? ann.colorHex : undefined,
                              width: ann.type !== 'text' ? `${ann.widthPct}%` : undefined,
                              height: ann.type !== 'text' ? `${ann.heightPct}%` : undefined,
                            }}
                            className={`absolute pointer-events-none font-bold text-xs ${
                              ann.type === 'highlight'
                                ? 'bg-yellow-300/50'
                                : ann.type === 'rect'
                                ? 'border-2'
                                : 'bg-white/75 px-1 rounded'
                            }`}
                          >
                            {ann.type === 'text' ? ann.text : ''}
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 25. FORMULÁRIOS PDF */}
            {activeTool.id === 'formularios' && uploadedFiles.length > 0 && formInspected && (
              <div className="space-y-3">
                {formFields.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                    Nenhum campo AcroForm interativo detectado neste PDF. Você ainda pode regravar o arquivo ou usar "24. Editar PDF" para inserir textos livremente.
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs font-semibold text-white">
                      Campos encontrados ({formFields.length}):
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
                      {formFields.map((field) => (
                        <div key={field.name} className="space-y-1 p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--bd)]">
                          <label className="block text-[11px] font-semibold text-sky-400 truncate">
                            {field.name}
                          </label>
                          {field.kind === 'checkbox' ? (
                            <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(formValues[field.name])}
                                onChange={(e) =>
                                  setFormValues((prev) => ({ ...prev, [field.name]: e.target.checked }))
                                }
                              />
                              <span>Marcado</span>
                            </label>
                          ) : field.options && field.options.length > 0 ? (
                            <select
                              value={String(formValues[field.name] ?? '')}
                              onChange={(e) =>
                                setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                              }
                              className="w-full bg-[var(--sf)] border border-[var(--bd)] rounded-lg p-1.5 text-xs text-white"
                            >
                              {field.options.map((op) => (
                                <option key={op} value={op}>
                                  {op}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              value={String(formValues[field.name] ?? '')}
                              onChange={(e) =>
                                setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                              }
                              className="w-full bg-[var(--sf)] border border-[var(--bd)] rounded-lg p-1.5 text-xs text-white"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={flattenForm}
                        onChange={(e) => setFlattenForm(e.target.checked)}
                      />
                      <span>Achatar formulário (flatten) para travar os dados após preenchimento</span>
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* 26. DESBLOQUEAR PDF */}
            {activeTool.id === 'desbloquear' && (
              <div className="space-y-3 max-w-lg">
                <div className="space-y-1.5 max-w-sm">
                  <label className="block text-xs font-semibold text-[var(--tx)]">
                    Senha autorizada do documento (obrigatória para arquivos criptografados):
                  </label>
                  <input
                    type="password"
                    value={unlockPassword}
                    onChange={(e) => setUnlockPassword(e.target.value)}
                    placeholder="Digite a senha do arquivo..."
                    className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                  />
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--sf2)] border border-[var(--bd)] text-xs text-[var(--tx)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={unlockAuthorized}
                    onChange={(e) => setUnlockAuthorized(e.target.checked)}
                    className="mt-0.5 shrink-0"
                  />
                  <span className="leading-relaxed">
                    Declaro que sou o titular ou possuo autorização expressa para remover a proteção deste documento. Esta ferramenta não contorna proteções sem senha válida.
                  </span>
                </label>
              </div>
            )}

            {/* 27. PROTEGER PDF */}
            {activeTool.id === 'proteger' && (
              <div className="space-y-1.5 max-w-xs">
                <label className="block text-xs font-semibold text-[var(--tx)]">
                  Digite a senha de proteção (RC4 128-bit):
                </label>
                <input
                  type="password"
                  value={pdfPassword}
                  onChange={(e) => setPdfPassword(e.target.value)}
                  placeholder="Senha secreta..."
                  className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2.5 text-xs text-[var(--tx)]"
                />
              </div>
            )}

            {/* 28. ASSINAR PDF */}
            {activeTool.id === 'assinar' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--tx)] max-w-md">
                    <span>Desenhe sua assinatura abaixo (caneta, mouse ou touch):</span>
                    <button
                      type="button"
                      onClick={clearSignature}
                      className="text-rose-400 hover:text-rose-300 text-[11px] cursor-pointer"
                    >
                      Limpar assinatura
                    </button>
                  </div>
                  <div className="border border-[var(--bd)] rounded-xl bg-white p-1 max-w-md">
                    <canvas
                      ref={canvasRef}
                      width={440}
                      height={160}
                      onMouseDown={startDrawing}
                      onMouseMove={drawSignature}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={drawSignature}
                      onTouchEnd={stopDrawing}
                      className="w-full h-36 bg-white cursor-crosshair touch-none"
                    />
                  </div>
                </div>

                {uploadedFiles.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl">
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--tx)]">Página:</label>
                      <select
                        value={sigPageNum}
                        onChange={(e) => setSigPageNum(Number(e.target.value))}
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-white"
                      >
                        {Array.from({ length: uploadedFiles[0].pages }).map((_, i) => (
                          <option key={i} value={i + 1}>
                            Página {i + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--tx)]">Posição Horizontal ({sigXPct}%):</label>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={sigXPct}
                        onChange={(e) => setSigXPct(Number(e.target.value))}
                        className="w-full mt-2"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--tx)]">Posição Vertical ({sigYPct}%):</label>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={sigYPct}
                        onChange={(e) => setSigYPct(Number(e.target.value))}
                        className="w-full mt-2"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 29. OCULTAR / TARJAR PDF (SELEÇÃO INTERATIVA POR ARRASTO) */}
            {activeTool.id === 'ocultar' && uploadedFiles.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <select
                      value={redactPageNum}
                      onChange={(e) => setRedactPageNum(Number(e.target.value))}
                      className="bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-white"
                    >
                      {Array.from({ length: uploadedFiles[0].pages }).map((_, i) => (
                        <option key={i} value={i + 1}>
                          Página {i + 1}
                        </option>
                      ))}
                    </select>
                    <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={redactIrreversible}
                        onChange={(e) => setRedactIrreversible(e.target.checked)}
                      />
                      <span>Achatamento irreversível (destrói texto oculto)</span>
                    </label>
                  </div>
                  {redactRects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRedactRects([])}
                      className="text-rose-400 text-xs cursor-pointer"
                    >
                      Limpar tarjas ({redactRects.length})
                    </button>
                  )}
                </div>

                {pageThumbnails[redactPageNum - 1] && (
                  <div className="space-y-1.5">
                    <p className="text-xs text-sky-400 font-semibold">
                      Clique e arraste o mouse sobre a folha para desenhar tarjas pretas:
                    </p>
                    <div
                      onMouseDown={handleRedactMouseDown}
                      onMouseMove={handleRedactMouseMove}
                      onMouseUp={handleRedactMouseUp}
                      className="relative max-w-md mx-auto border border-[#0067f4]/50 rounded-xl overflow-hidden bg-white cursor-crosshair select-none"
                    >
                      <img
                        src={pageThumbnails[redactPageNum - 1].dataUrl}
                        alt={`Tarja Pág ${redactPageNum}`}
                        className="w-full h-auto block pointer-events-none"
                      />
                      {redactRects
                        .filter((r) => r.pageNumber === redactPageNum)
                        .map((r, idx) => (
                          <div
                            key={idx}
                            style={{
                              left: `${r.xPct}%`,
                              top: `${r.yPct}%`,
                              width: `${r.widthPct}%`,
                              height: `${r.heightPct}%`,
                            }}
                            className="absolute bg-black/95 border border-rose-400 pointer-events-none"
                          />
                        ))}
                      {redactDragStart && redactDragCurr && (
                        <div
                          style={{
                            left: `${Math.min(redactDragStart.x, redactDragCurr.x)}%`,
                            top: `${Math.min(redactDragStart.y, redactDragCurr.y)}%`,
                            width: `${Math.abs(redactDragCurr.x - redactDragStart.x)}%`,
                            height: `${Math.abs(redactDragCurr.y - redactDragStart.y)}%`,
                          }}
                          className="absolute bg-black/70 border border-dashed border-sky-400 pointer-events-none"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 30. COMPARAR PDF */}
            {activeTool.id === 'comparar' && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--tx)]">
                  Selecione o segundo arquivo PDF para comparar:
                </label>
                <input
                  type="file"
                  ref={compareSecondFileRef}
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={async (e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSecondCompareFile(await readFileItem(e.target.files[0]));
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => compareSecondFileRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-[var(--sf2)] border border-[var(--bd)] text-xs text-white hover:bg-[var(--sf3)] cursor-pointer"
                >
                  {secondCompareFile ? `Segundo PDF: ${secondCompareFile.name}` : 'Escolher Segundo PDF...'}
                </button>
              </div>
            )}


            {/* 34. FLUXOS DE TRABALHO PERSONALIZADOS */}
            {activeTool.id === 'fluxos_trabalho' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[var(--tx)]">
                    Etapas do Pipeline ({workflowSteps.length} selecionada(s)):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {WORKFLOW_STEP_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setWorkflowSteps((prev) => [...prev, opt.id])}
                        className="px-2.5 py-1.5 rounded-lg bg-[var(--sf2)] hover:bg-[#001b4a] border border-[var(--bd)] hover:border-[#0067f4] text-xs text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3 text-sky-400" />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {workflowSteps.length > 0 && (
                  <div className="space-y-1.5 p-3 rounded-xl bg-[var(--bg)] border border-[var(--bd)]">
                    <span className="text-[11px] font-semibold text-sky-400 block mb-1">
                      Ordem de execução:
                    </span>
                    {workflowSteps.map((stepId, idx) => {
                      const label = WORKFLOW_STEP_OPTIONS.find((o) => o.id === stepId)?.label || stepId;
                      return (
                        <div
                          key={`${stepId}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[var(--sf2)] border border-[var(--bd)] text-xs text-white"
                        >
                          <span>
                            {idx + 1}. {label}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const copy = [...workflowSteps];
                                const [m] = copy.splice(idx, 1);
                                copy.splice(idx - 1, 0, m);
                                setWorkflowSteps(copy);
                              }}
                              className="p-1 rounded bg-[var(--sf)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === workflowSteps.length - 1}
                              onClick={() => {
                                const copy = [...workflowSteps];
                                const [m] = copy.splice(idx, 1);
                                copy.splice(idx + 1, 0, m);
                                setWorkflowSteps(copy);
                              }}
                              className="p-1 rounded bg-[var(--sf)] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setWorkflowSteps((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 rounded bg-[var(--sf)] text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {workflowSteps.includes('rodar') && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--tx)]">Ângulo (Etapa Rodar):</label>
                      <select
                        value={workflowRotate}
                        onChange={(e) => setWorkflowRotate(Number(e.target.value) as any)}
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                      >
                        <option value={90}>90°</option>
                        <option value={180}>180°</option>
                        <option value={270}>270°</option>
                      </select>
                    </div>
                  )}
                  {workflowSteps.includes('marca_dagua') && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--tx)]">Texto Marca d'água:</label>
                      <input
                        type="text"
                        value={workflowWatermark}
                        onChange={(e) => setWorkflowWatermark(e.target.value)}
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                      />
                    </div>
                  )}
                  {workflowSteps.includes('proteger') && (
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--tx)]">Senha do PDF Final:</label>
                      <input
                        type="password"
                        value={workflowPassword}
                        onChange={(e) => setWorkflowPassword(e.target.value)}
                        placeholder="Senha obrigatória..."
                        className="w-full bg-[var(--bg)] border border-[var(--bd)] rounded-xl p-2 text-xs text-[var(--tx)]"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Error Display */}
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* EXECUTE ACTION BUTTON */}
            <div>
              <button
                onClick={handleExecuteTool}
                disabled={loading || !hasReadyInput}
                className="px-6 py-3 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] disabled:opacity-40 text-white font-semibold text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(0,103,244,0.3)] transition-all cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{loadingStatus}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Executar {activeTool.name}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* SUCCESS OUTPUT PANEL */}
          {successResult && (
            <div className="bg-[var(--sf)] border border-emerald-500/30 rounded-2xl p-5 md:p-6 space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--bd)]">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs md:text-sm">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>{successResult.info || 'Operação concluída com sucesso!'}</span>
                  </div>
                  {successResult.notice && (
                    <p className="text-[11px] text-amber-300 pl-7">{successResult.notice}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {successResult.zipUrl && (
                    <a
                      href={successResult.zipUrl}
                      download={successResult.zipName || 'arquivos.zip'}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center gap-1.5 shadow-md transition-all"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span>Baixar Todos (.ZIP)</span>
                    </a>
                  )}
                  {successResult.url && (
                    <>
                      <a
                        href={successResult.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-[var(--sf2)] hover:bg-[var(--sf3)] border border-[var(--bd)] text-xs font-semibold text-white flex items-center gap-1.5 transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir</span>
                      </a>
                      <a
                        href={successResult.url}
                        download={successResult.fileName || 'documento_processado.pdf'}
                        className="px-4 py-2 rounded-xl bg-[#0067f4] hover:bg-[#1b65f7] text-xs font-bold text-white flex items-center gap-1.5 shadow-md transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          Baixar Arquivo {successResult.sizeBytes ? `(${formatBytes(successResult.sizeBytes)})` : ''}
                        </span>
                      </a>
                    </>
                  )}
                </div>
              </div>

              {/* Visual + Pixel Diff Comparison (for Comparar PDF) */}
              {successResult.comparisonPages && successResult.comparisonPages.length > 0 && (
                <div className="space-y-4">
                  <p className="text-xs font-semibold text-white">Comparação Visual Página a Página:</p>
                  {successResult.comparisonPages.map((pg) => (
                    <div
                      key={pg.pageNumber}
                      className="p-3 rounded-xl bg-[var(--bg)] border border-[var(--bd)] space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-sky-400">Página {pg.pageNumber}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            pg.diffPercent > 0.1
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          }`}
                        >
                          {pg.diffPercent}% de diferença visual
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {pg.leftDataUrl && (
                          <div className="space-y-1">
                            <span className="text-[10px] text-[var(--mt)] block">Documento A</span>
                            <img src={pg.leftDataUrl} alt="Doc A" className="w-full rounded border border-white/10 bg-white" />
                          </div>
                        )}
                        {pg.rightDataUrl && (
                          <div className="space-y-1">
                            <span className="text-[10px] text-[var(--mt)] block">Documento B</span>
                            <img src={pg.rightDataUrl} alt="Doc B" className="w-full rounded border border-white/10 bg-white" />
                          </div>
                        )}
                        {pg.diffDataUrl && (
                          <div className="space-y-1">
                            <span className="text-[10px] text-rose-300 block">Mapa de Diferenças (Rosa)</span>
                            <img src={pg.diffDataUrl} alt="Diff" className="w-full rounded border border-rose-500/40 bg-white" />
                          </div>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--mt)] font-mono">{pg.textChanges}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Multiple Outputs (for Split / PDF to JPG) */}
              {successResult.multipleOutputs && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[var(--tx)]">Arquivos individuais gerados:</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto">
                    {successResult.multipleOutputs.map((out, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-[var(--bg)] border border-[var(--bd)] flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="truncate font-medium text-white">
                          {out.name} {out.sizeBytes ? `(${formatBytes(out.sizeBytes)})` : ''}
                        </span>
                        <a
                          href={out.url}
                          download={out.name}
                          className="p-1.5 rounded-lg bg-[#0067f4] text-white hover:bg-[#1b65f7] shrink-0"
                          title="Baixar arquivo"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Text Result (for OCR / Resumir / Traduzir / Markdown / Comparar) */}
              {successResult.textResult && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--tx)]">Resultado do Texto Processado:</span>
                    <button
                      onClick={() => copyToClipboard(successResult.textResult || '')}
                      className="px-2.5 py-1 rounded bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[11px] text-white flex items-center gap-1 border border-[var(--bd)] cursor-pointer"
                    >
                      {copiedText ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedText ? 'Copiado!' : 'Copiar Texto'}</span>
                    </button>
                  </div>
                  <pre className="p-4 rounded-xl bg-[var(--bg)] border border-[var(--bd)] text-xs text-[var(--tx)] font-mono whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
                    {successResult.textResult}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
