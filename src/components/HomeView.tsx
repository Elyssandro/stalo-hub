import React, { useState } from 'react';
import { ViewMode, PdfToolId, PdfCategory } from '../types';
import { StaloLogo } from './Logo';
import {
  Calculator,
  Layers,
  Combine,
  Crop,
  Grid3X3,
  Maximize2,
  BookOpen,
  Split,
  Trash2,
  FileText,
  Sliders,
  Camera,
  Archive,
  Wrench,
  Search,
  Image as ImageIcon,
  Presentation,
  FileSpreadsheet,
  Code,
  FileCheck,
  RotateCw,
  Hash,
  Stamp,
  Edit3,
  CheckSquare,
  Unlock,
  Lock,
  PenTool,
  EyeOff,
  GitCompare,
  Sparkles,
  Languages,
  FileCode,
  Workflow,
  Zap,
  ShieldCheck,
  ChevronRight,
  ArrowRight
} from 'lucide-react';

interface HomeViewProps {
  onSelectView: (view: ViewMode, toolId?: PdfToolId) => void;
}

interface ItemCard {
  title: string;
  desc: string;
  icon: React.ReactNode;
  tag?: string;
  popular?: boolean;
  onClick: () => void;
}

interface CategoryGroup {
  id: string;
  categoryKey: PdfCategory | 'preimpressao' | 'ia' | 'todos';
  title: string;
  subtitle: string;
  badge: string;
  items: ItemCard[];
}

export const HomeView: React.FC<HomeViewProps> = ({ onSelectView }) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');

  // 1. Ferramentas de Pré-Impressão & Gráfica
  const prepressTools: ItemCard[] = [
    {
      title: 'Conversor de Medidas & DPI',
      desc: 'Converta mm, cm, m, polegadas, pontos, paicas e pixels em qualquer resolução (72, 150, 300, 600 DPI) com 1 clique.',
      icon: <Calculator className="w-5 h-5 text-[#0067f4]" />,
      tag: 'Essencial',
      popular: true,
      onClick: () => onSelectView('medidas'),
    },
    {
      title: 'Várias Páginas por Folha (N-Up)',
      desc: 'Monte 2, 4, 6 ou 8 poses em folha A4, A3, SRA3 ou Carta. Repita poses (1× a 8×), gire e gere marcas de corte. Suporta TIFF e BMP.',
      icon: <Layers className="w-5 h-5 text-indigo-400" />,
      tag: 'Imposição CTP',
      popular: true,
      onClick: () => onSelectView('folha'),
    },
    {
      title: 'Modo Livreto (Grampo Canoa)',
      desc: 'Imposição dobra ao meio com visualização 3D folheável, mapa de chapas frente/verso e ordenação inteligente múltipla de 4.',
      icon: <BookOpen className="w-5 h-5 text-violet-400" />,
      tag: 'Simulador 3D',
      popular: true,
      onClick: () => onSelectView('livreto'),
    },
    {
      title: 'Combinar PDF e Imagens (Multi-Exportação)',
      desc: 'Importe dezenas de fotos e PDFs em lote de uma única vez e exporte quantos PDFs você quiser ao mesmo tempo.',
      icon: <Combine className="w-5 h-5 text-sky-400" />,
      tag: 'Lote Simultâneo',
      popular: true,
      onClick: () => onSelectView('combinar'),
    },
    {
      title: 'Gabaritos de Corte & Sangria (Frente e Verso)',
      desc: 'Gere gabaritos técnicos com linha de corte real, sangria externa e margem de segurança para cartões, panfletos e banners.',
      icon: <Crop className="w-5 h-5 text-emerald-400" />,
      tag: 'Frente & Verso',
      onClick: () => onSelectView('gabaritos'),
    },
    {
      title: 'Aproveitamento de Papel & Tiragem',
      desc: 'Descubra quantas peças cabem em SRA3, A3, 66×96 e calcule o total de folhas para sua tiragem com margem de quebra.',
      icon: <Grid3X3 className="w-5 h-5 text-amber-400" />,
      tag: 'Calculadora Gráfica',
      onClick: () => onSelectView('aproveitamento'),
    },
    {
      title: 'Aproveitamento Multi-Arquivos (Nesting 2D)',
      desc: 'Defina a chapa ou bobina em cm, adicione vários arquivos de diferentes medidas e o sistema calcula o melhor encaixe e exporta em PDF.',
      icon: <Maximize2 className="w-5 h-5 text-teal-400" />,
      tag: 'Encaixe Inteligente',
      popular: true,
      onClick: () => onSelectView('nesting'),
    },
  ];

  // 2. Organização de PDF
  const organizacaoTools: ItemCard[] = [
    {
      title: '1. Juntar PDF',
      desc: 'Mescle múltiplos PDFs em uma ordem personalizada num só documento final.',
      icon: <Layers className="w-5 h-5 text-blue-400" />,
      popular: true,
      onClick: () => onSelectView('ferramentas_pdf', 'juntar'),
    },
    {
      title: '2. Dividir PDF',
      desc: 'Divida por faixas de páginas (ex: 1-3, 4-6) ou separe cada página em arquivos individuais.',
      icon: <Split className="w-5 h-5 text-indigo-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'dividir'),
    },
    {
      title: '3. Remover páginas',
      desc: 'Elimine páginas indesejadas do seu PDF selecionando os números das páginas.',
      icon: <Trash2 className="w-5 h-5 text-rose-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'remover_paginas'),
    },
    {
      title: '4. Extrair páginas',
      desc: 'Gere um novo PDF contendo apenas as páginas que você precisa manter.',
      icon: <FileText className="w-5 h-5 text-emerald-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'extrair_paginas'),
    },
    {
      title: '5. Organizar PDF',
      desc: 'Reordene a sequência de páginas e reposicione a paginação livremente.',
      icon: <Sliders className="w-5 h-5 text-cyan-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'organizar'),
    },
    {
      title: '6. Digitalizar para PDF',
      desc: 'Capture folhas e documentos diretamente pela câmera do celular ou webcam para PDF.',
      icon: <Camera className="w-5 h-5 text-teal-400" />,
      tag: 'Câmera / Scanner',
      onClick: () => onSelectView('ferramentas_pdf', 'digitalizar'),
    },
  ];

  // 3. Otimização de PDF
  const otimizacaoTools: ItemCard[] = [
    {
      title: '7. Comprimir PDF',
      desc: 'Reduza o tamanho do arquivo para envio por email ou WhatsApp mantendo a nitidez.',
      icon: <Archive className="w-5 h-5 text-amber-400" />,
      popular: true,
      tag: 'Alta Redução',
      onClick: () => onSelectView('ferramentas_pdf', 'comprimir'),
    },
    {
      title: '8. Reparar PDF',
      desc: 'Reconstrua a árvore de objetos e recupere documentos corrompidos ou danificados.',
      icon: <Wrench className="w-5 h-5 text-orange-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'reparar'),
    },
    {
      title: '9. OCR PDF',
      desc: 'Reconheça e extraia o texto contido em PDFs escaneados ou documentos fotográficos.',
      icon: <Search className="w-5 h-5 text-yellow-400" />,
      tag: 'Extração de Texto',
      onClick: () => onSelectView('ferramentas_pdf', 'ocr'),
    },
  ];

  // 4. Converter para PDF
  const converterParaTools: ItemCard[] = [
    {
      title: '10. JPG para PDF',
      desc: 'Transforme imagens JPG, PNG, WebP e TIFF em documento PDF formatado.',
      icon: <ImageIcon className="w-5 h-5 text-emerald-400" />,
      popular: true,
      onClick: () => onSelectView('ferramentas_pdf', 'jpg_para_pdf'),
    },
    {
      title: '11. Word para PDF',
      desc: 'Converta arquivos de texto DOCX e documentos Word em PDF limpo e formatado.',
      icon: <FileText className="w-5 h-5 text-blue-500" />,
      onClick: () => onSelectView('ferramentas_pdf', 'word_para_pdf'),
    },
    {
      title: '12. PowerPoint para PDF',
      desc: 'Transforme apresentações PPTX e slides em páginas de documento PDF.',
      icon: <Presentation className="w-5 h-5 text-rose-500" />,
      onClick: () => onSelectView('ferramentas_pdf', 'ppt_para_pdf'),
    },
    {
      title: '13. Excel para PDF',
      desc: 'Formate planilhas XLSX e CSV em tabelas e relatórios prontos em PDF.',
      icon: <FileSpreadsheet className="w-5 h-5 text-green-500" />,
      onClick: () => onSelectView('ferramentas_pdf', 'excel_para_pdf'),
    },
    {
      title: '14. HTML para PDF',
      desc: 'Converta código HTML ou textos da web em páginas PDF diagramadas.',
      icon: <Code className="w-5 h-5 text-purple-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'html_para_pdf'),
    },
  ];

  // 5. Converter de PDF
  const converterDeTools: ItemCard[] = [
    {
      title: '15. PDF para JPG',
      desc: 'Extraia cada página do PDF em imagem JPG de alta definição (300 DPI).',
      icon: <ImageIcon className="w-5 h-5 text-amber-500" />,
      popular: true,
      tag: 'Alta Definição',
      onClick: () => onSelectView('ferramentas_pdf', 'pdf_para_jpg'),
    },
    {
      title: '16. PDF para Word',
      desc: 'Extraia texto e estrutura do PDF para documento editável Word / DOCX.',
      icon: <FileText className="w-5 h-5 text-blue-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'pdf_para_word'),
    },
    {
      title: '17. PDF para PowerPoint',
      desc: 'Converta páginas de PDF em apresentação de slides compatível.',
      icon: <Presentation className="w-5 h-5 text-red-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'pdf_para_ppt'),
    },
    {
      title: '18. PDF para Excel',
      desc: 'Detecte dados tabulares no PDF e exporte para planilha Excel / CSV.',
      icon: <FileSpreadsheet className="w-5 h-5 text-emerald-500" />,
      onClick: () => onSelectView('ferramentas_pdf', 'pdf_para_excel'),
    },
    {
      title: '19. PDF para PDF/A',
      desc: 'Padronize para a norma ISO PDF/A para arquivamento digital de longo prazo.',
      icon: <FileCheck className="w-5 h-5 text-sky-400" />,
      tag: 'Norma ISO',
      onClick: () => onSelectView('ferramentas_pdf', 'pdf_para_pdfa'),
    },
  ];

  // 6. Edição de PDF
  const edicaoTools: ItemCard[] = [
    {
      title: '20. Rodar PDF',
      desc: 'Gire páginas 90°, 180° ou 270° (todas, pares, ímpares ou selecionadas).',
      icon: <RotateCw className="w-5 h-5 text-indigo-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'rodar'),
    },
    {
      title: '21. Inserir números de página',
      desc: 'Adicione paginação com cabeçalho ou rodapé em formatos variados (ex: Pág. 1 de N).',
      icon: <Hash className="w-5 h-5 text-pink-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'numerar_paginas'),
    },
    {
      title: '22. Inserir marca d\'água',
      desc: 'Estampe texto confidencial ou logotipo em transparência no documento.',
      icon: <Stamp className="w-5 h-5 text-cyan-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'marca_dagua'),
    },
    {
      title: '23. Recortar PDF',
      desc: 'Ajuste margens (CropBox) e remova bordas brancas indesejadas.',
      icon: <Crop className="w-5 h-5 text-lime-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'recortar'),
    },
    {
      title: '24. Editar PDF',
      desc: 'Adicione anotações, caixas de texto e formas livres nas páginas.',
      icon: <Edit3 className="w-5 h-5 text-violet-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'editar'),
    },
    {
      title: '25. Formulários PDF',
      desc: 'Preencha campos interativos de formulários AcroForms e aplane.',
      icon: <CheckSquare className="w-5 h-5 text-teal-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'formularios'),
    },
  ];

  // 7. Segurança de PDF
  const segurancaTools: ItemCard[] = [
    {
      title: '26. Desbloquear PDF',
      desc: 'Remova restrições de impressão, cópia ou proteção de senha.',
      icon: <Unlock className="w-5 h-5 text-emerald-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'desbloquear'),
    },
    {
      title: '27. Proteger PDF',
      desc: 'Criptografe seu documento com senha forte contra acesso não autorizado.',
      icon: <Lock className="w-5 h-5 text-rose-500" />,
      tag: 'Criptografia',
      onClick: () => onSelectView('ferramentas_pdf', 'proteger'),
    },
    {
      title: '28. Assinar PDF',
      desc: 'Desenhe sua assinatura com caneta touch ou mouse e carimbe na folha.',
      icon: <PenTool className="w-5 h-5 text-blue-400" />,
      popular: true,
      tag: 'Assinatura Touch',
      onClick: () => onSelectView('ferramentas_pdf', 'assinar'),
    },
    {
      title: '29. Ocultar PDF (Tarjar)',
      desc: 'Aplique tarjas pretas (redaction) irreversíveis sobre informações confidenciais.',
      icon: <EyeOff className="w-5 h-5 text-gray-400" />,
      tag: 'Segurança Total',
      onClick: () => onSelectView('ferramentas_pdf', 'ocultar'),
    },
    {
      title: '30. Comparar PDF',
      desc: 'Compare dois PDFs lado a lado para encontrar revisões e diferenças.',
      icon: <GitCompare className="w-5 h-5 text-indigo-400" />,
      onClick: () => onSelectView('ferramentas_pdf', 'comparar'),
    },
  ];

  // 8. Inteligência Artificial
  const iaTools: ItemCard[] = [
    {
      title: '31. Resumir PDF com IA',
      desc: 'Gere resumo executivo, tópicos principais e perguntas frequentes.',
      icon: <Sparkles className="w-5 h-5 text-amber-300" />,
      popular: true,
      tag: 'IA Avançada',
      onClick: () => onSelectView('ferramentas_pdf', 'resumir_pdf'),
    },
    {
      title: '32. Traduzir PDF',
      desc: 'Traduza o conteúdo completo do documento para português ou outros idiomas.',
      icon: <Languages className="w-5 h-5 text-sky-400" />,
      tag: 'Tradução IA',
      onClick: () => onSelectView('ferramentas_pdf', 'pdf_para_markdown'),
    },
    {
      title: '33. PDF para Markdown',
      desc: 'Converta relatórios e livros em formato Markdown limpo e estruturado.',
      icon: <FileCode className="w-5 h-5 text-emerald-300" />,
      tag: 'IA Estrutural',
      onClick: () => onSelectView('ferramentas_pdf', 'pdf_para_markdown'),
    },
  ];

  // 9. Fluxos de Trabalho
  const fluxosTools: ItemCard[] = [
    {
      title: '34. Fluxos de trabalho personalizados',
      desc: 'Crie pipelines automáticos encadeando tarefas em lote (ex: Juntar + Numerar + Comprimir).',
      icon: <Workflow className="w-5 h-5 text-purple-400" />,
      popular: true,
      tag: 'Automação em Lote',
      onClick: () => onSelectView('ferramentas_pdf', 'fluxos_trabalho'),
    },
  ];

  // Category Groups
  const categories: CategoryGroup[] = [
    {
      id: 'preimpressao',
      categoryKey: 'preimpressao',
      title: '🛠️ Pré-Impressão & Gráfica Rápida',
      subtitle: 'Imposição N-Up, modo livreto grampo canoa, gabaritos com sangria e aproveitamento de chapa/bobina.',
      badge: '7 Ferramentas Gráficas',
      items: prepressTools,
    },
    {
      id: 'organizacao',
      categoryKey: 'organizacao',
      title: '📂 1. Organização de PDF',
      subtitle: 'Junte, divida, remova páginas, extraia, organize ou digitalize folhas usando a câmera.',
      badge: '6 Ferramentas',
      items: organizacaoTools,
    },
    {
      id: 'otimizacao',
      categoryKey: 'otimizacao',
      title: '⚡ 2. Otimização de PDF',
      subtitle: 'Comprima para reduzir o tamanho, repare PDFs corrompidos e reconheça texto com OCR.',
      badge: '3 Ferramentas',
      items: otimizacaoTools,
    },
    {
      id: 'converter_para',
      categoryKey: 'converter_para',
      title: '📥 3. Converter para PDF',
      subtitle: 'Transforme imagens JPG/PNG, documentos Word, apresentações PowerPoint, planilhas Excel e HTML em PDF.',
      badge: '5 Conversores',
      items: converterParaTools,
    },
    {
      id: 'converter_de',
      categoryKey: 'converter_de',
      title: '📤 4. Converter de PDF',
      subtitle: 'Converta PDFs para imagens JPG de alta resolução, documentos Word, PowerPoint, Excel e padrão ISO PDF/A.',
      badge: '5 Conversores',
      items: converterDeTools,
    },
    {
      id: 'edicao',
      categoryKey: 'edicao',
      title: '✏️ 5. Edição de PDF',
      subtitle: 'Gire páginas, insira números de página, adicione marca d\'água, recorte margens e edite formulários.',
      badge: '6 Ferramentas',
      items: edicaoTools,
    },
    {
      id: 'seguranca',
      categoryKey: 'seguranca',
      title: '🔒 6. Segurança de PDF',
      subtitle: 'Desbloqueie senhas, proteja com criptografia, assine com caneta touch, aplique tarja preta e compare arquivos.',
      badge: '5 Ferramentas',
      items: segurancaTools,
    },
    {
      id: 'ia',
      categoryKey: 'ia',
      title: '🤖 7. Inteligência Artificial',
      subtitle: 'Resuma documentos com pontos-chave, traduza para múltiplos idiomas e exporte para Markdown.',
      badge: '3 Ferramentas IA',
      items: iaTools,
    },
    {
      id: 'fluxos',
      categoryKey: 'fluxos',
      title: '🔄 8. Fluxos de Trabalho',
      subtitle: 'Crie pipelines de trabalho automáticos e encadeie sequências de processamento de arquivos em lote.',
      badge: 'Automação',
      items: fluxosTools,
    },
  ];

  // Filtering logic
  const isMatch = (item: ItemCard) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return item.title.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q) || item.tag?.toLowerCase().includes(q);
  };

  const filteredCategories = categories
    .filter((cat) => selectedCategoryFilter === 'todos' || cat.categoryKey === selectedCategoryFilter)
    .map((cat) => ({
      ...cat,
      items: cat.items.filter(isMatch),
    }))
    .filter((cat) => cat.items.length > 0);

  const totalVisibleItems = filteredCategories.reduce((acc, cat) => acc + cat.items.length, 0);

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12 animate-in fade-in duration-150">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--bd)] bg-gradient-to-br from-[#0B1930]/95 via-[#174A78]/60 to-[#0B1930]/90 p-6 md:p-8 backdrop-blur-md shadow-2xl">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#174A78]/30 border border-[#DCE8F2]/25 text-[#DCE8F2] text-xs font-semibold uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5 text-[#0067f4]" />
              <span>STALO • 41 Ferramentas de Pré-Impressão & Suíte Completa de PDF</span>
            </div>
            <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
              Tudo o que você precisa para gráfica rápida, pré-impressão e manipulação de PDFs
            </h1>
            <p className="text-sm md:text-base text-[var(--mt)] leading-relaxed">
              Processamento instantâneo no navegador com privacidade total. Seus arquivos não saem da sua máquina e funcionam 100% online e offline.
            </p>
          </div>

          <div className="shrink-0 flex flex-col items-center sm:items-start gap-3 bg-[#0B1930]/90 border border-[var(--bd)] p-4 rounded-2xl backdrop-blur-md shadow-lg">
            <div className="w-36">
              <StaloLogo />
            </div>
            <span className="text-[11px] text-emerald-400 font-medium flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              Processamento Local Seguro
            </span>
          </div>
        </div>
      </div>

      {/* Live Search Bar */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--mt)] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Pesquisar entre as 41 ferramentas (ex: comprimir, assinar, livreto, word, marca d'água, dividir, nesting, ocr)..."
            className="w-full bg-[var(--sf)] border border-[var(--bd)] rounded-2xl pl-11 pr-4 py-3.5 text-xs md:text-sm text-[var(--tx)] placeholder:text-[var(--mt)] focus:outline-hidden focus:border-[#0067f4] shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[var(--mt)] hover:text-white"
            >
              Limpar
            </button>
          )}
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-thin">
          <button
            onClick={() => setSelectedCategoryFilter('todos')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategoryFilter === 'todos'
                ? 'bg-[#001b4a] text-white border border-[#0067f4] shadow-xs'
                : 'bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[var(--mt)] hover:text-white border border-[var(--bd)]'
            }`}
          >
            🌟 Ver Todas (41)
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategoryFilter(cat.categoryKey)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategoryFilter === cat.categoryKey
                  ? 'bg-[#001b4a] text-white border border-[#0067f4] shadow-xs'
                  : 'bg-[var(--sf2)] hover:bg-[var(--sf3)] text-[var(--mt)] hover:text-white border border-[var(--bd)]'
              }`}
            >
              {cat.title.split(' ')[0]} {cat.title.split(' ').slice(1).join(' ').replace(/^[0-9]+\.\s*/, '')}
            </button>
          ))}
        </div>
      </div>

      {/* Main Categories Sections */}
      <div className="space-y-10">
        {filteredCategories.map((cat) => (
          <section key={cat.id} className="space-y-4">
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[var(--bd)]">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg md:text-xl font-bold text-white tracking-tight">
                    {cat.title}
                  </h2>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0067f4]/20 text-[#60a5fa] border border-[#0067f4]/40">
                    {cat.badge}
                  </span>
                </div>
                <p className="text-xs text-[var(--mt)] mt-0.5">
                  {cat.subtitle}
                </p>
              </div>
            </div>

            {/* Grid of Tools for this Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {cat.items.map((tool, idx) => (
                <button
                  key={idx}
                  onClick={tool.onClick}
                  className="group p-4 rounded-2xl bg-[var(--sf)] hover:bg-[var(--sf2)] border border-[var(--bd)] hover:border-[#0067f4]/60 text-left transition-all duration-150 flex flex-col justify-between gap-3 shadow-xs hover:shadow-lg cursor-pointer"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="p-2.5 rounded-xl bg-black/30 border border-white/5 group-hover:scale-105 transition-transform">
                        {tool.icon}
                      </div>
                      {tool.tag && (
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#0067f4]/20 text-[#60a5fa] border border-[#0067f4]/40">
                          {tool.tag}
                        </span>
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-white group-hover:text-[#0067f4] transition-colors">
                        {tool.title}
                      </h3>
                      <p className="text-xs text-[var(--mt)] mt-1 leading-relaxed line-clamp-2">
                        {tool.desc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#0067f4] pt-2 border-t border-[var(--bd)]/50">
                    <span>Abrir ferramenta</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}

        {totalVisibleItems === 0 && (
          <div className="p-8 text-center rounded-2xl border border-[var(--bd)] bg-[var(--sf)] space-y-2">
            <p className="font-bold text-sm text-white">Nenhuma ferramenta encontrada para "{searchQuery}"</p>
            <p className="text-xs text-[var(--mt)]">Tente buscar por termos como "comprimir", "juntar", "word", "assinar", "gabarito", etc.</p>
            <button
              onClick={() => setSearchQuery('')}
              className="mt-2 px-3 py-1.5 rounded-xl bg-[#0067f4] text-white text-xs font-semibold cursor-pointer"
            >
              Ver todas as ferramentas
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
