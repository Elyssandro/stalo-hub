export interface LocalFileInspectionInput {
  fileName: string;
  fileSizeBytes: number;
  kind: 'pdf' | 'image' | 'other';
  mimeType: string;
  // PDF specifics
  pageCount?: number;
  pageWidthMm?: number;
  pageHeightMm?: number;
  hasMixedPageSizes?: boolean;
  extractedText?: string;
  // Image specifics
  pixelWidth?: number;
  pixelHeight?: number;
  // User notes / prompt
  userNotes?: string;
}

interface FormatSpec {
  name: string;
  wMm: number;
  hMm: number;
  category: string;
  typicalUse: string;
}

const KNOWN_FORMATS_MM: FormatSpec[] = [
  { name: 'Cartão de Visita Brasil', wMm: 90, hMm: 50, category: 'Papelaria Comercial', typicalUse: 'Cartão de visita padrão brasileiro' },
  { name: 'Cartão de Visita Padrão 88×48', wMm: 88, hMm: 48, category: 'Papelaria Comercial', typicalUse: 'Cartão de visita compacto' },
  { name: 'Cartão de Visita Americano', wMm: 88.9, hMm: 50.8, category: 'Papelaria Comercial', typicalUse: 'Cartão 3.5 × 2 pol' },
  { name: 'Postal / Mini Panfleto A6', wMm: 105, hMm: 148, category: 'ISO 216 / Promocional', typicalUse: 'Panfleto pequeno, cartão-postal ou convite' },
  { name: 'Panfleto 10×15 cm', wMm: 100, hMm: 150, category: 'Promocional', typicalUse: 'Flyer ou fotografia 10×15 cm' },
  { name: 'Folheto A5 / 15×21 cm', wMm: 148, hMm: 210, category: 'ISO 216 / Promocional', typicalUse: 'Panfleto, livreto A5 ou caderno médio' },
  { name: 'Livro Brochura 14×21 cm', wMm: 140, hMm: 210, category: 'Editorial', typicalUse: 'Livro de bolso / literatura' },
  { name: 'Livro Técnico 16×23 cm', wMm: 160, hMm: 230, category: 'Editorial', typicalUse: 'Livro acadêmico ou técnico' },
  { name: 'Folha A4', wMm: 210, hMm: 297, category: 'ISO 216', typicalUse: 'Documentos, catálogos, cardápios, timbrados' },
  { name: 'Carta (US Letter)', wMm: 215.9, hMm: 279.4, category: 'ANSI / Escritório', typicalUse: 'Documentos padrão americano' },
  { name: 'Ofício (Legal)', wMm: 215.9, hMm: 355.6, category: 'ANSI / Jurídico', typicalUse: 'Documentos jurídicos e formulários longos' },
  { name: 'Tabloide / Cartaz A3', wMm: 297, hMm: 420, category: 'ISO 216', typicalUse: 'Cartazes, plantas, revistas abertas (2× A4)' },
  { name: 'Folha Digital SRA3', wMm: 320, hMm: 450, category: 'ISO 217 (Máquina)', typicalUse: 'Folha inteira para impressão digital com sangria e marcas' },
  { name: 'Cartaz A2', wMm: 420, hMm: 594, category: 'ISO 216', typicalUse: 'Pôster médio de grande visibilidade' },
  { name: 'Envelope DL', wMm: 110, hMm: 220, category: 'Papelaria', typicalUse: 'Envelope para folha A4 dobrada em 3' },
  { name: 'Folder A4 2 Dobras Aberto (A4)', wMm: 297, hMm: 210, category: 'Promocional', typicalUse: 'Folder tríptico (99×210 mm fechado)' },
];

function matchDimensionPair(wMm: number, hMm: number): {
  spec: FormatSpec;
  matchType: 'exact' | 'bleed_3mm' | 'bleed_5mm' | 'approx';
  rotated: boolean;
} | null {
  const minDim = Math.min(wMm, hMm);
  const maxDim = Math.max(wMm, hMm);

  for (const spec of KNOWN_FORMATS_MM) {
    const sw = Math.min(spec.wMm, spec.hMm);
    const sh = Math.max(spec.wMm, spec.hMm);
    const dw = Math.abs(minDim - sw);
    const dh = Math.abs(maxDim - sh);
    const rotated = wMm > hMm !== spec.wMm > spec.hMm;

    if (dw <= 1.5 && dh <= 1.5) {
      return { spec, matchType: 'exact', rotated };
    }
    if (Math.abs(minDim - (sw + 6)) <= 1.5 && Math.abs(maxDim - (sh + 6)) <= 1.5) {
      return { spec, matchType: 'bleed_3mm', rotated };
    }
    if (Math.abs(minDim - (sw + 10)) <= 2 && Math.abs(maxDim - (sh + 10)) <= 2) {
      return { spec, matchType: 'bleed_5mm', rotated };
    }
    if (dw <= 4 && dh <= 4) {
      return { spec, matchType: 'approx', rotated };
    }
  }
  return null;
}

function parseDimensionsFromText(text: string): { wMm: number; hMm: number; unit: 'mm' | 'cm' | 'px' } | null {
  const m = text.match(/(\d+(?:[.,]\d+)?)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|px)?/i);
  if (!m) return null;
  const a = parseFloat(m[1].replace(',', '.'));
  const b = parseFloat(m[2].replace(',', '.'));
  const unit = (m[3]?.toLowerCase() as 'mm' | 'cm' | 'px' | undefined) || 'mm';
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
  if (unit === 'cm') return { wMm: a * 10, hMm: b * 10, unit: 'cm' };
  if (unit === 'px') return { wMm: (a / 300) * 25.4, hMm: (b / 300) * 25.4, unit: 'px' };
  return { wMm: a, hMm: b, unit: 'mm' };
}

export function runLocalFilePreflight(input: LocalFileInspectionInput): string {
  const lines: string[] = [
    `# Diagnóstico Técnico Local (Preflight) — ${input.fileName}`,
    '',
    '> **Motor Analítico Local (Sem API):** Verificação geométrica e técnica executada integralmente no seu navegador.',
    '',
    '## 1. Metadados Extraídos',
    `- **Tipo de arquivo:** ${input.mimeType || input.kind.toUpperCase()}`,
    `- **Tamanho:** ${(input.fileSizeBytes / 1024).toFixed(1)} KB (${(input.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB)`,
  ];

  const warnings: string[] = [];
  const okItems: string[] = [];

  if (input.kind === 'pdf') {
    const pages = input.pageCount || 1;
    const wMm = input.pageWidthMm || 0;
    const hMm = input.pageHeightMm || 0;
    const textLen = (input.extractedText || '').trim().length;

    lines.push(`- **Total de páginas:** ${pages}`);
    lines.push(`- **Dimensão da página 1:** ${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm (${(wMm / 10).toFixed(2)} × ${(hMm / 10).toFixed(2)} cm)`);
    lines.push(`- **Orientação:** ${wMm > hMm ? 'Paisagem (Horizontal)' : wMm === hMm ? 'Quadrada' : 'Retrato (Vertical)'}`);
    lines.push(`- **Camada de texto:** ${textLen > 15 ? `Presente (${textLen} caracteres amostrados)` : 'Não detectada (provável arte em curvas ou imagem rasterizada)'}`);

    const fmt = matchDimensionPair(wMm, hMm);
    if (fmt) {
      if (fmt.matchType === 'exact') {
        okItems.push(`Medida corresponde ao formato final **${fmt.spec.name}** (${fmt.spec.wMm} × ${fmt.spec.hMm} mm). Atenção: parece **sem sangria embutida**; adicione 3 mm por lado antes de cortar se houver fundo chapado.`);
      } else if (fmt.matchType === 'bleed_3mm') {
        okItems.push(`Medida compatível com **${fmt.spec.name}** já incluindo **+3 mm de sangria por lado** (área final prevista: ${fmt.spec.wMm} × ${fmt.spec.hMm} mm).`);
      } else if (fmt.matchType === 'bleed_5mm') {
        okItems.push(`Medida compatível com **${fmt.spec.name}** incluindo **+5 mm de sangria/margem técnica por lado**.`);
      } else {
        okItems.push(`Medida próxima ao padrão **${fmt.spec.name}** (${fmt.spec.wMm} × ${fmt.spec.hMm} mm).`);
      }
    } else if (wMm > 0 && hMm > 0) {
      warnings.push(`Formato personalizado (${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm) fora da grade ISO padrão — confira o aproveitamento na folha máquina antes de rodar.`);
    }

    if (input.hasMixedPageSizes) {
      warnings.push('O PDF possui páginas com dimensões diferentes entre si. Padronize ou verifique antes de impor N-Up ou Livreto.');
    } else if (pages > 1) {
      okItems.push('Todas as páginas mantêm dimensões consistentes.');
    }

    if (pages % 4 === 0 && pages >= 4) {
      okItems.push(`Contagem de ${pages} páginas é múltiplo exato de 4 — pronta para imposição em **Modo Livreto (Grampo Canoa)** sem páginas em branco extras.`);
    } else if (pages > 2) {
      const rem = (4 - (pages % 4)) % 4;
      if (rem > 0) {
        warnings.push(`Para montagem em **Livreto Grampo Canoa**, serão necessárias **${rem} página(s) em branco** para fechar múltiplo de 4 (${pages + rem} páginas).`);
      }
    }

    if (textLen === 0) {
      okItems.push('Sem texto pesquisável: excelente se as fontes foram convertidas em curvas; caso seja arquivo digitalizado, use a ferramenta **OCR PDF** para tornar o texto pesquisável.');
    }
  } else if (input.kind === 'image') {
    const pw = input.pixelWidth || 0;
    const ph = input.pixelHeight || 0;
    const max300Wcm = (pw / 300) * 2.54;
    const max300Hcm = (ph / 300) * 2.54;
    const max150Wcm = (pw / 150) * 2.54;
    const max150Hcm = (ph / 150) * 2.54;
    const ratio = (pw / Math.max(1, ph)).toFixed(2);

    lines.push(`- **Resolução em pixels:** ${pw} × ${ph} px (${((pw * ph) / 1_000_000).toFixed(2)} MP)`);
    lines.push(`- **Proporção:** ${ratio}:1`);
    lines.push(`- **Tamanho máximo em 300 DPI (off-set / digital fina):** ${max300Wcm.toFixed(1)} × ${max300Hcm.toFixed(1)} cm`);
    lines.push(`- **Tamanho máximo em 150 DPI (cartazes / grandes formatos):** ${max150Wcm.toFixed(1)} × ${max150Hcm.toFixed(1)} cm`);

    if (pw < 800 || ph < 800) {
      warnings.push('Resolução inferior a 800 px no menor/maior eixo: risco de pixelização em impressões médias; indicado apenas para pequenos selos, miniaturas ou uso em tela.');
    } else {
      okItems.push(`Resolução suficiente para impressão nítida em até **${max300Wcm.toFixed(1)} × ${max300Hcm.toFixed(1)} cm** a 300 DPI.`);
    }

    if (input.userNotes) {
      const parsed = parseDimensionsFromText(input.userNotes);
      if (parsed) {
        const dpiW = (pw / (parsed.wMm / 25.4));
        const dpiH = (ph / (parsed.hMm / 25.4));
        const effectiveDpi = Math.round(Math.min(dpiW, dpiH));
        lines.push(`- **DPI efetivo no formato informado (${parsed.wMm.toFixed(0)}×${parsed.hMm.toFixed(0)} mm):** ~${effectiveDpi} DPI`);
        if (effectiveDpi >= 280) {
          okItems.push(`Densidade de **${effectiveDpi} DPI** excelente para impressão comercial de alta definição.`);
        } else if (effectiveDpi >= 140) {
          warnings.push(`Densidade de **${effectiveDpi} DPI**: aceitável para cartazes/banners vistos à distância, mas abaixo dos 300 DPI ideais para impressos de mão.`);
        } else {
          warnings.push(`Densidade crítica de **${effectiveDpi} DPI** para o tamanho pedido — procure uma matriz em maior resolução.`);
        }
      }
    }
  } else {
    warnings.push('Envie um arquivo PDF ou imagem (PNG/JPG/WebP) para diagnóstico geométrico completo.');
  }

  lines.push('', '## 2. Conformidades Detectadas');
  if (okItems.length > 0) {
    okItems.forEach((item) => lines.push(`- ✅ ${item}`));
  } else {
    lines.push('- Nenhuma conformidade automática adicional registrada.');
  }

  lines.push('', '## 3. Pontos de Atenção e Próximos Passos');
  if (warnings.length > 0) {
    warnings.forEach((w) => lines.push(`- ⚠️ ${w}`));
  } else {
    lines.push('- ✅ Nenhum alerta geométrico encontrado nos parâmetros analisados.');
  }
  lines.push('- Confirme perfil de cor CMYK no software de arte final antes da chapa/impressora de produção.');
  lines.push('- Caso falte marcas de corte ou sangria, utilize a ferramenta **Gabaritos e sangria** ou **Gerador de marcas de corte** do STALO HUB.');

  return lines.join('\n');
}

export function identifyGraphicFormatLocally(input: {
  file?: LocalFileInspectionInput | null;
  promptText: string;
}): string {
  const { file, promptText } = input;
  const combinedText = `${promptText} ${file?.extractedText || ''} ${file?.fileName || ''}`.toLowerCase();

  let wMm = file?.pageWidthMm || 0;
  let hMm = file?.pageHeightMm || 0;
  let sourceDesc = '';

  if (file?.kind === 'pdf' && wMm > 0 && hMm > 0) {
    sourceDesc = `PDF (${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm, ${file.pageCount || 1} página(s))`;
  } else if (file?.kind === 'image' && file.pixelWidth && file.pixelHeight) {
    const parsedFromNotes = parseDimensionsFromText(promptText);
    if (parsedFromNotes) {
      wMm = parsedFromNotes.wMm;
      hMm = parsedFromNotes.hMm;
      sourceDesc = `Imagem ${file.pixelWidth}×${file.pixelHeight} px com referência informada de ${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm`;
    } else {
      wMm = (file.pixelWidth / 300) * 25.4;
      hMm = (file.pixelHeight / 300) * 25.4;
      sourceDesc = `Imagem ${file.pixelWidth} × ${file.pixelHeight} px (equiv. a ${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm em 300 DPI)`;
    }
  } else {
    const parsed = parseDimensionsFromText(promptText);
    if (parsed) {
      wMm = parsed.wMm;
      hMm = parsed.hMm;
      sourceDesc = `Medidas informadas: ${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm`;
    }
  }

  const lines: string[] = [
    '# Identificação Técnica de Formato (Motor Local)',
    '',
    '> **Análise Geométrica Local (Sem API):** Classificação baseada em tabela ISO 216, formatos gráficos comerciais e palavras-chave.',
    '',
  ];

  if (sourceDesc) {
    lines.push(`- **Entrada analisada:** ${sourceDesc}`);
  }

  if (wMm > 0 && hMm > 0) {
    const match = matchDimensionPair(wMm, hMm);
    if (match) {
      const bleedNote =
        match.matchType === 'exact'
          ? 'Corte final exato (sem sobra de sangria externa)'
          : match.matchType === 'bleed_3mm'
          ? 'Com +3 mm de sangria por lado já incluídos no arquivo'
          : match.matchType === 'bleed_5mm'
          ? 'Com +5 mm de sangria/margem técnica por lado'
          : 'Aproximado (diferença de até 4 mm — verifique escala/sangria)';

      lines.push(`- **Formato identificado:** **${match.spec.name}** (${match.spec.wMm} × ${match.spec.hMm} mm)`);
      lines.push(`- **Categoria:** ${match.spec.category}`);
      lines.push(`- **Estado de sangria:** ${bleedNote}`);
      lines.push(`- **Aplicação típica:** ${match.spec.typicalUse}`);
    } else {
      const ratio = Math.max(wMm, hMm) / Math.max(0.1, Math.min(wMm, hMm));
      lines.push(`- **Formato:** Medida Personalizada / Especial (${wMm.toFixed(1)} × ${hMm.toFixed(1)} mm)`);
      lines.push(`- **Razão de aspecto:** ${ratio.toFixed(2)}:1 (${Math.abs(ratio - 1.414) < 0.05 ? 'proporção da série ISO A (√2)' : Math.abs(ratio - 1) < 0.03 ? 'formato quadrado 1:1' : 'proporção customizada'})`);
    }
  }

  // Image digital ratio check
  if (file?.kind === 'image' && file.pixelWidth && file.pixelHeight) {
    const r = file.pixelWidth / file.pixelHeight;
    let digitalType = 'Formato livre';
    if (Math.abs(r - 1) < 0.04) digitalType = 'Quadrado 1:1 (Feed / Ícone / Adesivo)';
    else if (Math.abs(r - 0.8) < 0.04) digitalType = 'Retrato 4:5 (Post vertical redes sociais)';
    else if (Math.abs(r - 9 / 16) < 0.04) digitalType = 'Vertical 9:16 (Stories / Reels / Totem digital)';
    else if (Math.abs(r - 16 / 9) < 0.04) digitalType = 'Widescreen 16:9 (Tela / Apresentação / Banner horizontal)';
    lines.push(`- **Enquadramento digital:** ${digitalType}`);
  }

  // Document classification via text keywords & page count
  const docHints: string[] = [];
  if (/nota fiscal|danfe|chave de acesso|cnpj/.test(combinedText)) docHints.push('Documento Fiscal / DANFE');
  if (/contrato|cláusula|contratante|contratado|foro/.test(combinedText)) docHints.push('Contrato / Instrumento Jurídico');
  if (/cardápio|menu|bebidas|sobremesa|porções|r\$/.test(combinedText)) docHints.push('Cardápio / Lista de Preços');
  if (/currículo|experiência profissional|formação acadêmica/.test(combinedText)) docHints.push('Currículo Profissional');
  if (/grade|poses|sra3|marcas de corte|sangria/.test(combinedText)) docHints.push('Folha Imposta de Produção / Pré-Impressão');
  if (file?.pageCount && file.pageCount >= 8 && file.pageCount % 4 === 0) {
    docHints.push(`Publicação multipágina compatível com Livreto (${file.pageCount} págs)`);
  }

  lines.push('', '## Classificação Sugerida');
  if (docHints.length > 0) {
    docHints.forEach((h) => lines.push(`- 📌 ${h}`));
  } else if (!wMm && !hMm) {
    lines.push('- Informe as medidas (ex.: `96×56 mm` ou `210×297 mm`) ou anexe um PDF/imagem para identificação automática.');
  } else {
    lines.push('- Peça gráfica identificada pelas proporções geométricas acima.');
  }

  return lines.join('\n');
}

export function suggestPrintConfigLocally(promptText: string): string {
  const lower = promptText.toLowerCase();

  // Extract quantity if mentioned
  let qty = 0;
  const qtyMatches = Array.from(lower.matchAll(/(\d[\d.]*)\s*(?:un|unid|unidades|cópias|copias|exemplares|cartões|cartoes|panfletos|folders|livros|revistas|catálogos|catalogos|peças|pecas)?/gi));
  for (const m of qtyMatches) {
    const raw = m[1].replace(/\./g, '');
    const n = parseInt(raw, 10);
    if (Number.isFinite(n) && n >= 10 && !lower.includes(`${m[1]}g`) && !lower.includes(`${m[1]}mm`) && !lower.includes(`${m[1]}cm`)) {
      qty = n;
      break;
    }
  }

  // Extract pages if mentioned
  const pageMatch = lower.match(/(\d+)\s*(?:pág|pag|páginas|paginas|pgs)/i);
  const pages = pageMatch ? parseInt(pageMatch[1], 10) : 0;

  let product = 'Impresso Comercial Geral';
  let paper = 'Couchê Brilho/Fosco 150g ou Offset 120g';
  let format = 'Definir conforme arte (ex.: A4 210×297 mm ou A5 148×210 mm)';
  let finishing = 'Refile reto em guilhotina (sangria 3 mm)';
  let processThreshold = 500;
  let sheetHint = 'SRA3 (32×45 cm) na digital ou 66×96 cm no offset';

  if (/cartão|cartao|visita/.test(lower)) {
    product = 'Cartão de Visita';
    paper = 'Couchê Fosco 300g ou Papel Supremo 300g';
    format = '90 × 50 mm (arquivo 96 × 56 mm com 3 mm de sangria)';
    finishing = 'Laminação BOPP Fosca (opcional Verniz Localizado) + refile reto';
    processThreshold = 500;
    sheetHint = '21 a 24 poses por folha SRA3 (32×45 cm)';
  } else if (/cardápio|cardapio|menu/.test(lower)) {
    product = 'Cardápio / Menu';
    paper = 'Couchê 300g com plastificação/BOPP frente e verso (ou Papel Sintético/PVC)';
    format = 'A4 (210×297 mm) ou A3 dobrado ao meio';
    finishing = 'Laminação fosca ou brilho resistente à umidade + 1 vinco central (se dobrado)';
    processThreshold = 250;
    sheetHint = '1 a 2 poses por folha SRA3';
  } else if (/folder|dobra|tríptico|triptico/.test(lower)) {
    product = 'Folder com Dobras';
    paper = 'Couchê Brilho ou Fosco 150g a 170g (acima de 170g exige vinco obrigatório para não quebrar fibra)';
    format = 'A4 aberto (297 × 210 mm) → 99 × 210 mm fechado (2 dobras)';
    finishing = 'Vinco + dobra paralela/cruzada e refile';
    processThreshold = 500;
    sheetHint = '2 poses em SRA3 ou 8 poses em folha 66×96 cm';
  } else if (/panfleto|flyer|filipeta/.test(lower)) {
    product = 'Panfleto / Flyer Promocional';
    paper = 'Couchê Brilho 90g a 115g (foco econômico) ou 150g (maior encorpamento)';
    format = 'A5 (148×210 mm) ou A6 (105×148 mm)';
    finishing = 'Refile reto';
    processThreshold = 1000;
    sheetHint = '4 poses A5 ou 8 poses A6 em folha SRA3 (digital) / 66×96 cm (offset)';
  } else if (/catálogo|catalogo|revista|livreto/.test(lower)) {
    product = 'Catálogo / Revista / Livreto';
    paper = 'Miolo Couchê 115g a 150g + Capa Couchê 250g a 300g';
    format = 'A4 fechado (210×297 mm) ou A5 fechado (148×210 mm)';
    finishing = pages > 64
      ? 'Lombada Quadrada PUR (acima de 64 páginas evita efeito mola)'
      : 'Grampo Canoa (2 grampos centrais — exige total de páginas múltiplo de 4)';
    processThreshold = 300;
    sheetHint = 'Use o Modo Livreto (Grampo Canoa) do STALO HUB para fechar a imposição do miolo';
  } else if (/livro|apostila|manual/.test(lower)) {
    product = 'Livro / Apostila / Manual';
    paper = /p&b|preto|pb/.test(lower)
      ? 'Miolo Offset 75g/90g ou Pólen Soft 80g + Capa Triplex 250g/300g'
      : 'Miolo Offset 90g ou Couchê 115g + Capa Cartão 300g';
    format = '16 × 23 cm ou 14 × 21 cm (padrão editorial)';
    finishing = pages > 60 || !pages
      ? 'Lombada Quadrada PUR com laminação na capa (calcule a espessura na Calculadora de Lombada)'
      : 'Grampo Canoa ou Espiral/Wire-o';
    processThreshold = 300;
    sheetHint = '2 a 4 páginas por folha A3/SRA3 dependendo da tiragem';
  } else if (/banner|lona|faixa|painel/.test(lower)) {
    product = 'Banner / Lona de Grande Formato';
    paper = 'Lona Frontlit 440g Fosca ou Brilho (tinta solvente, eco-solvente ou UV)';
    format = 'Sob medida (ex.: 80×120 cm, 90×120 cm) com resolução mínima de 100 a 150 DPI na escala 1:1';
    finishing = 'Bainha reforçada + bastão/madeira e corda ou ilhoses metálicos';
    processThreshold = 50;
    sheetHint = 'Impressão em plotter bobina (larguras padrão 1,0m / 1,2m / 1,6m / 3,2m)';
  } else if (/adesivo|etiqueta|rótulo|rotulo/.test(lower)) {
    product = 'Adesivo / Etiqueta';
    paper = 'Vinil Adesivo (interno/externo à prova d’água) ou Couchê Adesivo (uso interno seco)';
    format = 'Sob medida com 2 a 3 mm de sangria e linha de meio-corte vetorial em camada separada';
    finishing = 'Meio-corte eletrônico (plotter de recorte) + laminação protetora se sujeito a atrito';
    processThreshold = 500;
    sheetHint = 'Use o Aproveitamento de Papel do STALO HUB para calcular quantas unidades cabem na folha/m²';
  }

  let processRec = 'Impressão Digital (baixo setup, entrega rápida)';
  if (qty > 0) {
    processRec =
      qty >= processThreshold
        ? `Offset Plana (para ${qty.toLocaleString('pt-BR')} un., o custo unitário em offset dilui chapa e acerto com vantagem)`
        : `Impressão Digital (para ${qty.toLocaleString('pt-BR')} un., evita custo fixo de chapas e permite entrega ágil)`;
  }

  return [
    `# Especificação Técnica Recomendada — ${product}`,
    '',
    '> **Engenharia Gráfica Local (Sem API):** Especificação gerada por regras técnicas de produção gráfica.',
    '',
    `- **Produto identificado:** ${product}`,
    qty > 0 ? `- **Tiragem informada:** ${qty.toLocaleString('pt-BR')} unidade(s)` : '- **Tiragem:** Não informada (informe a quantidade para comparar Digital × Offset)',
    pages > 0 ? `- **Páginas informadas:** ${pages} página(s)` : '',
    `- **Processo indicado:** ${processRec}`,
    `- **Papel / Substrato:** ${paper}`,
    `- **Formato e Sangria:** ${format}`,
    `- **Acabamento:** ${finishing}`,
    `- **Aproveitamento / Imposição:** ${sheetHint}`,
    '',
    '## Checklist de Fechamento de Arquivo',
    '- Converter todas as cores para **CMYK** (preto de texto pequeno apenas K=100%, sem 4 cores).',
    '- Garantir **3 mm de sangria** em todo o perímetro e **3 a 5 mm de margem de segurança interna**.',
    '- Exportar em **PDF/X-1a** ou PDF padrão com fontes convertidas em curvas/embutidas.',
  ]
    .filter(Boolean)
    .join('\n');
}
