import {
  LineSegment2D,
  MoldGeometry2D,
  MoldId,
  MoldParams,
  MoldTemplateMeta,
  Point2D,
  Polygon2D,
  SheetFitInfo,
} from './types';

export const MOLD_CATALOG: MoldTemplateMeta[] = [
  // CAIXAS E EMBALAGENS
  {
    id: 'maleta_trava',
    name: 'Caixa Maleta / Retangular com Trava',
    shortName: 'Maleta com Trava',
    category: 'caixas',
    badge: 'Clássica',
    description: 'Embalagem retangular tradicional com abas superiores e inferiores de encaixe e aba de colagem lateral.',
    defaultDims: { length: 120, width: 80, height: 50 },
    requiresHeight: true,
  },
  {
    id: 'fundo_automatico',
    name: 'Caixa Fundo Automático (Crash-Lock)',
    shortName: 'Fundo Automático',
    category: 'caixas',
    badge: 'Produção',
    description: 'Fundo pré-colado que arma sozinho ao abrir a caixa, ideal para agilizar montagem em série.',
    defaultDims: { length: 110, width: 75, height: 60 },
    requiresHeight: true,
  },
  {
    id: 'gaveta_luva',
    name: 'Caixa Gaveta (Luva / Manga)',
    shortName: 'Caixa Gaveta',
    category: 'caixas',
    badge: 'Premium',
    description: 'Estrutura deslizante tipo luva para presentes, sabonetes, doces finos e kits promocionais.',
    defaultDims: { length: 130, width: 85, height: 40 },
    requiresHeight: true,
  },
  {
    id: 'travesseiro',
    name: 'Caixa Travesseiro (Pillow Box)',
    shortName: 'Travesseiro',
    category: 'caixas',
    badge: 'Brindes',
    description: 'Formato curvo com extremidades arredondadas de fechamento rápido para brindes, bijuterias e convites.',
    defaultDims: { length: 140, width: 45, height: 90 },
    requiresHeight: true,
  },
  {
    id: 'cubo_tampa_fundo',
    name: 'Caixa Cubo / Tampa Encaixada',
    shortName: 'Cubo / Tampa',
    category: 'caixas',
    badge: 'Simétrica',
    description: 'Caixa cúbica equilibrada com faces proporcionais e abas de fechamento limpas.',
    defaultDims: { length: 85, width: 85, height: 85 },
    requiresHeight: true,
  },
  {
    id: 'caixa_milk',
    name: 'Caixa Milk',
    shortName: 'Caixa Milk',
    category: 'caixas',
    badge: 'Personalizados',
    description: 'Modelo clássico estilo caixinha de leite com topo vincado para fechamento por pinça ou fita.',
    defaultDims: { length: 65, width: 65, height: 115 },
    requiresHeight: true,
  },
  {
    id: 'piramide',
    name: 'Caixa Pirâmide / Cone',
    shortName: 'Pirâmide',
    category: 'caixas',
    badge: 'Criativa',
    description: 'Embalagem geométrica piramidal com abas de base intertravadas para lembrancinhas e doces.',
    defaultDims: { length: 90, width: 90, height: 105 },
    requiresHeight: true,
  },
  {
    id: 'hexagonal',
    name: 'Caixa Hexagonal',
    shortName: 'Hexagonal',
    category: 'caixas',
    badge: 'Geométrica',
    description: 'Seis faces laterais com abas de fechamento superior e inferior para destaque de vitrine.',
    defaultDims: { length: 60, width: 60, height: 85 },
    requiresHeight: true,
  },
  {
    id: 'sushi_trapezio',
    name: 'Caixa Sushi / Trapézio',
    shortName: 'Sushi / Trapézio',
    category: 'caixas',
    badge: 'Food & Kits',
    description: 'Perfil trapezoidal com abas laterais dobráveis para porções, salgados, doces ou kits compactos.',
    defaultDims: { length: 135, width: 70, height: 55 },
    requiresHeight: true,
  },
  {
    id: 'caixa_visor',
    name: 'Caixa com Visor / Janela',
    shortName: 'Caixa Visor',
    category: 'caixas',
    badge: 'Vitrine',
    description: 'Base de caixa com recorte de janela frontal para exposição do produto ou aplicação de acetato.',
    defaultDims: { length: 120, width: 80, height: 55 },
    requiresHeight: true,
    supportsWindow: true,
  },
  {
    id: 'caixa_alca',
    name: 'Caixa Maleta com Alça',
    shortName: 'Caixa com Alça',
    category: 'caixas',
    badge: 'Transporte',
    description: 'Maleta estruturada com alça superior recortada para facilitar o transporte de kits e produtos.',
    defaultDims: { length: 150, width: 75, height: 110 },
    requiresHeight: true,
  },

  // PAPELARIA E PDV
  {
    id: 'envelope_reta',
    name: 'Envelope Aba Reta',
    shortName: 'Envelope Reta',
    category: 'papelaria_pdv',
    badge: 'Papelaria',
    description: 'Envelope clássico com aba reta superior e abas laterais internas para convites, cartas e documentos.',
    defaultDims: { length: 160, width: 115, height: 12 },
    requiresHeight: false,
  },
  {
    id: 'envelope_bico',
    name: 'Envelope Aba Bico / Triangular',
    shortName: 'Envelope Bico',
    category: 'papelaria_pdv',
    badge: 'Convites',
    description: 'Formato elegante com aba triangular superior para convites, cartões especiais e correspondências.',
    defaultDims: { length: 155, width: 110, height: 10 },
    requiresHeight: false,
  },
  {
    id: 'envelope_saco',
    name: 'Envelope Saco / Reforçado',
    shortName: 'Envelope Saco',
    category: 'papelaria_pdv',
    badge: 'Expedição',
    description: 'Modelo tipo saco com aba de fechamento larga e abas laterais para catálogos, revistas e contratos.',
    defaultDims: { length: 220, width: 150, height: 18 },
    requiresHeight: false,
  },
  {
    id: 'pasta_bolsa',
    name: 'Pasta com Bolsa e Encaixe de Cartão',
    shortName: 'Pasta com Bolsa',
    category: 'papelaria_pdv',
    badge: 'Corporativo',
    description: 'Pasta institucional com dobra central, bolsa interna colada/encaixada e fendas para cartão de visita.',
    defaultDims: { length: 225, width: 315, height: 8 },
    requiresHeight: false,
  },
  {
    id: 'sacola_papel',
    name: 'Sacola de Papel com Sanfona',
    shortName: 'Sacola Sanfona',
    category: 'papelaria_pdv',
    badge: 'Varejo',
    description: 'Planificação de sacola com sanfonas laterais e abas de fundo para colagem e reforço.',
    defaultDims: { length: 180, width: 85, height: 240 },
    requiresHeight: true,
  },
  {
    id: 'tag_furo',
    name: 'Tag / Etiqueta com Furo',
    shortName: 'Tag com Furo',
    category: 'papelaria_pdv',
    badge: 'Etiquetas',
    description: 'Tag para precificação, identificação de produtos ou brindes com furo superior centralizado.',
    defaultDims: { length: 55, width: 90, height: 4 },
    requiresHeight: false,
  },
  {
    id: 'display_mesa',
    name: 'Display de Mesa / Prisma',
    shortName: 'Display de Mesa',
    category: 'papelaria_pdv',
    badge: 'PDV',
    description: 'Estrutura triangular de balcão com base de encaixe para cardápios, promoções e sinalização.',
    defaultDims: { length: 140, width: 70, height: 110 },
    requiresHeight: true,
  },
  {
    id: 'cinta_luva',
    name: 'Cinta / Luva Envolvente (Belly Band)',
    shortName: 'Cinta / Luva',
    category: 'papelaria_pdv',
    badge: 'Acabamento',
    description: 'Faixa envolvente para caixas, agendas, cadernos ou kits com aba de fechamento e colagem.',
    defaultDims: { length: 120, width: 80, height: 55 },
    requiresHeight: true,
  },
];

export const STANDARD_SHEETS: Array<{ name: string; w: number; h: number }> = [
  { name: 'A4', w: 210, h: 297 },
  { name: 'A3', w: 297, h: 420 },
  { name: 'SRA3', w: 320, h: 450 },
  { name: '66 × 96 cm', w: 660, h: 960 },
];

export function computeSheetFits(widthMm: number, heightMm: number, gapMm = 4): SheetFitInfo[] {
  return STANDARD_SHEETS.map((s) => {
    const effW = Math.max(1, widthMm + gapMm);
    const effH = Math.max(1, heightMm + gapMm);
    const colsN = Math.floor((s.w - gapMm) / effW);
    const rowsN = Math.floor((s.h - gapMm) / effH);
    const totalN = Math.max(0, colsN) * Math.max(0, rowsN);

    const colsR = Math.floor((s.w - gapMm) / effH);
    const rowsR = Math.floor((s.h - gapMm) / effW);
    const totalR = Math.max(0, colsR) * Math.max(0, rowsR);

    const bestTotal = Math.max(totalN, totalR);
    const useRotated = totalR > totalN;

    return {
      sheetName: s.name,
      sheetW: s.w,
      sheetH: s.h,
      fitsNormal: totalN > 0,
      fitsRotated: totalR > 0,
      cols: useRotated ? Math.max(0, colsR) : Math.max(0, colsN),
      rows: useRotated ? Math.max(0, rowsR) : Math.max(0, rowsN),
      totalPerSheet: bestTotal,
    };
  });
}

function rectPoly(
  x: number,
  y: number,
  w: number,
  h: number,
  layer: Polygon2D['layer'],
  fill?: string,
  stroke?: string,
  dashed?: boolean,
  label?: string
): Polygon2D {
  return {
    points: [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ],
    layer,
    fill,
    stroke,
    dashed,
    label,
  };
}

export function generateMoldGeometry(params: MoldParams): MoldGeometry2D {
  const meta = MOLD_CATALOG.find((m) => m.id === params.moldId) || MOLD_CATALOG[0];
  const C = Math.max(20, params.length);
  const L = Math.max(15, params.width);
  const A = Math.max(15, params.height);
  const k = Math.max(0, Math.min(2, params.paperThickness * 0.35));
  const glue = Math.max(8, Math.min(35, params.glueFlap));
  const bleed = Math.max(0, params.bleed);

  const polygons: Polygon2D[] = [];
  const lines: LineSegment2D[] = [];
  const annotations: Array<{ x: number; y: number; text: string; small?: boolean }> = [];

  if (params.moldId === 'maleta_trava' || params.moldId === 'fundo_automatico' || params.moldId === 'caixa_visor') {
    // 4 painéis laterais: L, C, L, C + aba de cola à esquerda
    const panelWidths = [L + k, C + k, L + k, C + k];
    const totalW = glue + panelWidths.reduce((a, b) => a + b, 0);
    const flapH = Math.min(L * 0.65 + k, Math.max(14, L * 0.55));
    const totalH = A + flapH * 2;

    // Aba de cola
    polygons.push(
      rectPoly(0, flapH, glue, A, 'panel', 'rgba(146,112,232,0.10)', '#9270e8', false, 'Cola')
    );

    let curX = glue;
    const labels = ['Lateral', 'Frente', 'Lateral', 'Verso'];
    panelWidths.forEach((pw, idx) => {
      const isFront = idx === 1;
      polygons.push(
        rectPoly(
          curX,
          flapH,
          pw,
          A,
          'panel',
          isFront ? 'rgba(141,212,235,0.14)' : 'rgba(146,112,232,0.06)',
          '#9270e8',
          false,
          labels[idx]
        )
      );
      // Abas superior e inferior
      polygons.push(
        rectPoly(curX, flapH - flapH, pw, flapH, 'panel', 'rgba(146,112,232,0.05)', '#9270e8', false)
      );
      polygons.push(
        rectPoly(curX, flapH + A, pw, flapH, 'panel', 'rgba(146,112,232,0.05)', '#9270e8', false)
      );
      // Linhas de vinco verticais e horizontais
      lines.push({ x1: curX, y1: 0, x2: curX, y2: totalH, layer: 'crease', dashed: true });
      lines.push({ x1: curX, y1: flapH, x2: curX + pw, y2: flapH, layer: 'crease', dashed: true });
      lines.push({ x1: curX, y1: flapH + A, x2: curX + pw, y2: flapH + A, layer: 'crease', dashed: true });
      curX += pw;
    });

    // Janela / visor na frente se for caixa_visor
    if (params.moldId === 'caixa_visor') {
      const frontX = glue + panelWidths[0];
      const frontW = panelWidths[1];
      const wm = Math.max(6, Math.min(params.windowMargin || 12, frontW * 0.3, A * 0.3));
      polygons.push(
        rectPoly(
          frontX + wm,
          flapH + wm,
          Math.max(10, frontW - wm * 2),
          Math.max(10, A - wm * 2),
          'cut',
          'rgba(239,68,68,0.06)',
          '#ef4444',
          false,
          'Visor'
        )
      );
    }

    // Contorno de corte externo e sangria
    polygons.push(rectPoly(0, 0, totalW, totalH, 'cut', 'none', '#ef4444', false));
    if (bleed > 0) {
      polygons.push(rectPoly(-bleed, -bleed, totalW + bleed * 2, totalH + bleed * 2, 'bleed', 'none', '#38bdf8', true));
    }
    annotations.push({ x: totalW / 2, y: totalH + 14, text: `${Math.round(totalW)} × ${Math.round(totalH)} mm (planificado)` });
    return {
      moldId: params.moldId,
      moldName: meta.name,
      widthMm: totalW,
      heightMm: totalH,
      minX: -bleed,
      minY: -bleed,
      lines,
      polygons,
      annotations,
    };
  }

  if (params.moldId === 'travesseiro') {
    const bodyW = C + k * 2;
    const bodyH = A + k * 2;
    const earW = Math.max(18, Math.min(L * 0.9, bodyH * 0.42));
    const totalW = bodyW + earW * 2;
    const totalH = bodyH + glue * 0.45;

    polygons.push(rectPoly(earW, 0, bodyW, bodyH, 'panel', 'rgba(141,212,235,0.14)', '#9270e8', false, 'Corpo'));
    polygons.push(rectPoly(0, 0, earW, bodyH, 'panel', 'rgba(146,112,232,0.08)', '#9270e8', false, 'Dobra'));
    polygons.push(rectPoly(earW + bodyW, 0, earW, bodyH, 'panel', 'rgba(146,112,232,0.08)', '#9270e8', false, 'Dobra'));

    // Linhas de vinco curvadas aproximadas por segmentos
    const arcSteps = 12;
    for (let i = 0; i < arcSteps; i++) {
      const t1 = i / arcSteps;
      const t2 = (i + 1) / arcSteps;
      const y1 = t1 * bodyH;
      const y2 = t2 * bodyH;
      const xL1 = earW - Math.sin(t1 * Math.PI) * (earW * 0.45);
      const xL2 = earW - Math.sin(t2 * Math.PI) * (earW * 0.45);
      lines.push({ x1: xL1, y1, x2: xL2, y2, layer: 'crease', dashed: true });

      const xR1 = earW + bodyW + Math.sin(t1 * Math.PI) * (earW * 0.45);
      const xR2 = earW + bodyW + Math.sin(t2 * Math.PI) * (earW * 0.45);
      lines.push({ x1: xR1, y1, x2: xR2, y2, layer: 'crease', dashed: true });
    }

    polygons.push(rectPoly(0, 0, totalW, totalH, 'cut', 'none', '#ef4444', false));
    if (bleed > 0) {
      polygons.push(rectPoly(-bleed, -bleed, totalW + bleed * 2, totalH + bleed * 2, 'bleed', 'none', '#38bdf8', true));
    }
    annotations.push({ x: totalW / 2, y: totalH + 14, text: `${Math.round(totalW)} × ${Math.round(totalH)} mm` });
    return {
      moldId: params.moldId,
      moldName: meta.name,
      widthMm: totalW,
      heightMm: totalH,
      minX: -bleed,
      minY: -bleed,
      lines,
      polygons,
      annotations,
    };
  }

  if (params.moldId === 'caixa_milk') {
    const pW = C + k;
    const pH = A + k;
    const topPinch = Math.max(18, pW * 0.55);
    const baseFlap = Math.max(16, L * 0.55);
    const totalW = glue + pW * 4;
    const totalH = topPinch + pH + baseFlap;

    polygons.push(rectPoly(0, topPinch, glue, pH, 'panel', 'rgba(146,112,232,0.10)', '#9270e8', false, 'Cola'));
    for (let i = 0; i < 4; i++) {
      const x = glue + i * pW;
      polygons.push(
        rectPoly(x, topPinch, pW, pH, 'panel', i === 1 ? 'rgba(141,212,235,0.15)' : 'rgba(146,112,232,0.06)', '#9270e8', false, `Face ${i + 1}`)
      );
      polygons.push(rectPoly(x, 0, pW, topPinch, 'panel', 'rgba(146,112,232,0.05)', '#9270e8', false));
      polygons.push(rectPoly(x, topPinch + pH, pW, baseFlap, 'panel', 'rgba(146,112,232,0.05)', '#9270e8', false));
      lines.push({ x1: x, y1: 0, x2: x, y2: totalH, layer: 'crease', dashed: true });
    }
    lines.push({ x1: 0, y1: topPinch, x2: totalW, y2: topPinch, layer: 'crease', dashed: true });
    lines.push({ x1: 0, y1: topPinch + pH, x2: totalW, y2: topPinch + pH, layer: 'crease', dashed: true });

    polygons.push(rectPoly(0, 0, totalW, totalH, 'cut', 'none', '#ef4444', false));
    if (bleed > 0) {
      polygons.push(rectPoly(-bleed, -bleed, totalW + bleed * 2, totalH + bleed * 2, 'bleed', 'none', '#38bdf8', true));
    }
    annotations.push({ x: totalW / 2, y: totalH + 14, text: `${Math.round(totalW)} × ${Math.round(totalH)} mm` });
    return {
      moldId: params.moldId,
      moldName: meta.name,
      widthMm: totalW,
      heightMm: totalH,
      minX: -bleed,
      minY: -bleed,
      lines,
      polygons,
      annotations,
    };
  }

  if (params.moldId === 'gaveta_luva') {
    const sleeveW = C + k * 2 + 4;
    const sleeveH = A + k * 2 + 4;
    const trayW = C;
    const trayH = A;
    const totalW = sleeveW * 2 + glue + 16;
    const totalH = Math.max(sleeveH, trayH + L * 1.4);

    polygons.push(rectPoly(0, 0, sleeveW * 2 + glue, sleeveH, 'panel', 'rgba(141,212,235,0.12)', '#9270e8', false, 'Luva'));
    lines.push({ x1: sleeveW, y1: 0, x2: sleeveW, y2: sleeveH, layer: 'crease', dashed: true });
    lines.push({ x1: sleeveW * 2, y1: 0, x2: sleeveW * 2, y2: sleeveH, layer: 'crease', dashed: true });

    const tx = sleeveW * 2 + glue + 16;
    polygons.push(rectPoly(tx, L * 0.7, trayW, trayH, 'panel', 'rgba(146,112,232,0.12)', '#9270e8', false, 'Bandeja'));
    polygons.push(rectPoly(tx, 0, trayW, L * 0.7, 'panel', 'rgba(146,112,232,0.06)', '#9270e8', false));
    polygons.push(rectPoly(tx, L * 0.7 + trayH, trayW, L * 0.7, 'panel', 'rgba(146,112,232,0.06)', '#9270e8', false));

    polygons.push(rectPoly(0, 0, sleeveW * 2 + glue, sleeveH, 'cut', 'none', '#ef4444', false));
    polygons.push(rectPoly(tx, 0, trayW, trayH + L * 1.4, 'cut', 'none', '#ef4444', false));

    if (bleed > 0) {
      polygons.push(rectPoly(-bleed, -bleed, totalW + bleed * 2, totalH + bleed * 2, 'bleed', 'none', '#38bdf8', true));
    }
    annotations.push({ x: totalW / 2, y: totalH + 14, text: `${Math.round(totalW)} × ${Math.round(totalH)} mm (Luva + Bandeja)` });
    return {
      moldId: params.moldId,
      moldName: meta.name,
      widthMm: totalW,
      heightMm: totalH,
      minX: -bleed,
      minY: -bleed,
      lines,
      polygons,
      annotations,
    };
  }

  if (params.moldId === 'tag_furo') {
    const r = Math.max(3, Math.min(params.cornerRadius || 6, C * 0.25, L * 0.25));
    const holeR = Math.max(1.5, Math.min(params.tagHoleRadius || 3, C * 0.12));
    polygons.push(rectPoly(0, 0, C, L, 'panel', 'rgba(141,212,235,0.14)', '#9270e8', false, 'Tag'));
    polygons.push(rectPoly(0, 0, C, L, 'cut', 'none', '#ef4444', false));
    // Furo representado por octógono vetorial
    const cx = C / 2;
    const cy = Math.min(L * 0.18, 16);
    const holePts: Point2D[] = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      holePts.push({ x: cx + Math.cos(ang) * holeR, y: cy + Math.sin(ang) * holeR });
    }
    polygons.push({ points: holePts, layer: 'cut', fill: '#ffffff', stroke: '#ef4444' });
    if (bleed > 0) {
      polygons.push(rectPoly(-bleed, -bleed, C + bleed * 2, L + bleed * 2, 'bleed', 'none', '#38bdf8', true));
    }
    annotations.push({ x: C / 2, y: L + 14, text: `${Math.round(C)} × ${Math.round(L)} mm (r=${Math.round(r)}mm)` });
    return {
      moldId: params.moldId,
      moldName: meta.name,
      widthMm: C,
      heightMm: L,
      minX: -bleed,
      minY: -bleed,
      lines,
      polygons,
      annotations,
    };
  }

  if (params.moldId === 'hexagonal') {
    const faceW = Math.max(24, C);
    const faceH = Math.max(30, A);
    const flapH = Math.max(14, faceW * 0.55);
    const totalW = glue + faceW * 6;
    const totalH = faceH + flapH * 2;

    polygons.push(rectPoly(0, flapH, glue, faceH, 'panel', 'rgba(146,112,232,0.10)', '#9270e8', false, 'Cola'));
    for (let i = 0; i < 6; i++) {
      const x = glue + i * faceW;
      polygons.push(
        rectPoly(x, flapH, faceW, faceH, 'panel', i === 0 ? 'rgba(141,212,235,0.14)' : 'rgba(146,112,232,0.06)', '#9270e8', false, `${i + 1}`)
      );
      polygons.push(rectPoly(x, 0, faceW, flapH, 'panel', 'rgba(146,112,232,0.05)', '#9270e8', false));
      polygons.push(rectPoly(x, flapH + faceH, faceW, flapH, 'panel', 'rgba(146,112,232,0.05)', '#9270e8', false));
      lines.push({ x1: x, y1: 0, x2: x, y2: totalH, layer: 'crease', dashed: true });
    }
    lines.push({ x1: 0, y1: flapH, x2: totalW, y2: flapH, layer: 'crease', dashed: true });
    lines.push({ x1: 0, y1: flapH + faceH, x2: totalW, y2: flapH + faceH, layer: 'crease', dashed: true });
    polygons.push(rectPoly(0, 0, totalW, totalH, 'cut', 'none', '#ef4444', false));
    if (bleed > 0) {
      polygons.push(rectPoly(-bleed, -bleed, totalW + bleed * 2, totalH + bleed * 2, 'bleed', 'none', '#38bdf8', true));
    }
    annotations.push({ x: totalW / 2, y: totalH + 14, text: `${Math.round(totalW)} × ${Math.round(totalH)} mm (6 faces)` });
    return {
      moldId: params.moldId,
      moldName: meta.name,
      widthMm: totalW,
      heightMm: totalH,
      minX: -bleed,
      minY: -bleed,
      lines,
      polygons,
      annotations,
    };
  }

  // Demais modelos paramétricos (cubo_tampa_fundo, piramide, sushi_trapezio, caixa_alca, envelopes, pasta_bolsa, sacola_papel, display_mesa, cinta_luva)
  const wMain = Math.max(40, C + (params.moldId === 'pasta_bolsa' ? L : 0));
  const hMain = Math.max(40, params.moldId === 'pasta_bolsa' ? L : A + L * 0.4);
  const sideFlap = Math.max(14, glue);
  const totalW = wMain + sideFlap * 2;
  const totalH = hMain + Math.max(16, glue);

  polygons.push(rectPoly(sideFlap, 0, wMain, hMain, 'panel', 'rgba(141,212,235,0.13)', '#9270e8', false, meta.shortName));
  polygons.push(rectPoly(0, 0, sideFlap, hMain, 'panel', 'rgba(146,112,232,0.08)', '#9270e8', false));
  polygons.push(rectPoly(sideFlap + wMain, 0, sideFlap, hMain, 'panel', 'rgba(146,112,232,0.08)', '#9270e8', false));
  polygons.push(rectPoly(sideFlap, hMain, wMain, totalH - hMain, 'panel', 'rgba(146,112,232,0.08)', '#9270e8', false));

  lines.push({ x1: sideFlap, y1: 0, x2: sideFlap, y2: hMain, layer: 'crease', dashed: true });
  lines.push({ x1: sideFlap + wMain, y1: 0, x2: sideFlap + wMain, y2: hMain, layer: 'crease', dashed: true });
  lines.push({ x1: sideFlap, y1: hMain, x2: sideFlap + wMain, y2: hMain, layer: 'crease', dashed: true });

  if (params.moldId === 'pasta_bolsa') {
    // Vinco central da pasta
    lines.push({ x1: sideFlap + wMain / 2, y1: 0, x2: sideFlap + wMain / 2, y2: hMain, layer: 'crease', dashed: true });
  }

  polygons.push(rectPoly(0, 0, totalW, totalH, 'cut', 'none', '#ef4444', false));
  if (bleed > 0) {
    polygons.push(rectPoly(-bleed, -bleed, totalW + bleed * 2, totalH + bleed * 2, 'bleed', 'none', '#38bdf8', true));
  }
  annotations.push({ x: totalW / 2, y: totalH + 14, text: `${Math.round(totalW)} × ${Math.round(totalH)} mm` });

  return {
    moldId: params.moldId,
    moldName: meta.name,
    widthMm: totalW,
    heightMm: totalH,
    minX: -bleed,
    minY: -bleed,
    lines,
    polygons,
    annotations,
  };
}

export function buildSvgFromGeometry(
  geom: MoldGeometry2D,
  layers: { cut: boolean; crease: boolean; bleed: boolean; labels: boolean; dims: boolean },
  customText?: string
): string {
  const pad = 16;
  const vbX = geom.minX - pad;
  const vbY = geom.minY - pad;
  const vbW = geom.widthMm + (geom.minX < 0 ? -geom.minX * 2 : 0) + pad * 2;
  const vbH = geom.heightMm + (geom.minY < 0 ? -geom.minY * 2 : 0) + pad * 2 + 18;

  const parts: string[] = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.max(1, vbW).toFixed(2)}mm" height="${Math.max(1, vbH).toFixed(2)}mm" viewBox="${vbX.toFixed(2)} ${vbY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}">`
  );

  if (layers.bleed) {
    parts.push('<g id="layer-sangria">');
    for (const p of geom.polygons) {
      if (p.layer === 'bleed') {
        const d = p.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`).join(' ') + ' Z';
        parts.push(`<path d="${d}" fill="none" stroke="#38bdf8" stroke-width="0.6" stroke-dasharray="2.5,2" />`);
      }
    }
    parts.push('</g>');
  }

  parts.push('<g id="layer-faces">');
  for (const p of geom.polygons) {
    if (p.layer === 'panel') {
      const d = p.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`).join(' ') + ' Z';
      parts.push(`<path d="${d}" fill="${p.fill || 'rgba(146,112,232,0.08)'}" stroke="none" />`);
      if (layers.labels && p.label) {
        const cx = p.points.reduce((acc, pt) => acc + pt.x, 0) / p.points.length;
        const cy = p.points.reduce((acc, pt) => acc + pt.y, 0) / p.points.length;
        parts.push(
          `<text x="${cx.toFixed(2)}" y="${cy.toFixed(2)}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="4.2" fill="#64748b">${escapeXml(p.label)}</text>`
        );
      }
    }
  }
  if (customText && customText.trim().length > 0) {
    const midX = geom.minX + geom.widthMm / 2;
    const midY = geom.minY + geom.heightMm / 2;
    parts.push(
      `<text x="${midX.toFixed(2)}" y="${midY.toFixed(2)}" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="6" font-weight="bold" fill="#7c3aed" opacity="0.55">${escapeXml(customText.trim())}</text>`
    );
  }
  parts.push('</g>');

  if (layers.crease) {
    parts.push('<g id="layer-vinco">');
    for (const p of geom.polygons) {
      if (p.layer === 'crease') {
        const d = p.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`).join(' ') + ' Z';
        parts.push(`<path d="${d}" fill="none" stroke="#10b981" stroke-width="0.7" stroke-dasharray="3,2" />`);
      }
    }
    for (const l of geom.lines) {
      if (l.layer === 'crease') {
        parts.push(
          `<line x1="${l.x1.toFixed(2)}" y1="${l.y1.toFixed(2)}" x2="${l.x2.toFixed(2)}" y2="${l.y2.toFixed(2)}" stroke="#10b981" stroke-width="0.7" stroke-dasharray="3,2" />`
        );
      }
    }
    parts.push('</g>');
  }

  if (layers.cut) {
    parts.push('<g id="layer-corte">');
    for (const p of geom.polygons) {
      if (p.layer === 'cut') {
        const d = p.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`).join(' ') + ' Z';
        parts.push(`<path d="${d}" fill="${p.fill && p.fill !== 'none' ? p.fill : 'none'}" stroke="${p.stroke || '#ef4444'}" stroke-width="0.9" />`);
      }
    }
    for (const l of geom.lines) {
      if (l.layer === 'cut') {
        parts.push(
          `<line x1="${l.x1.toFixed(2)}" y1="${l.y1.toFixed(2)}" x2="${l.x2.toFixed(2)}" y2="${l.y2.toFixed(2)}" stroke="#ef4444" stroke-width="0.9" />`
        );
      }
    }
    parts.push('</g>');
  }

  if (layers.dims) {
    parts.push('<g id="layer-cotas">');
    for (const a of geom.annotations) {
      parts.push(
        `<text x="${a.x.toFixed(2)}" y="${a.y.toFixed(2)}" text-anchor="middle" font-family="sans-serif" font-size="4.5" fill="#94a3b8">${escapeXml(a.text)}</text>`
      );
    }
    parts.push('</g>');
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export function buildDxfFromGeometry(geom: MoldGeometry2D): string {
  const entities: string[] = [];
  const addPolyLine = (pts: Point2D[], layerName: string) => {
    if (pts.length < 2) return;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      entities.push(
        `0\nLINE\n8\n${layerName}\n10\n${a.x.toFixed(3)}\n20\n${(-a.y).toFixed(3)}\n30\n0.0\n11\n${b.x.toFixed(3)}\n21\n${(-b.y).toFixed(3)}\n31\n0.0`
      );
    }
  };

  for (const p of geom.polygons) {
    if (p.layer === 'cut') addPolyLine(p.points, 'CORTE');
    if (p.layer === 'bleed') addPolyLine(p.points, 'SANGRIA');
  }
  for (const l of geom.lines) {
    if (l.layer === 'crease') {
      entities.push(
        `0\nLINE\n8\nVINCO\n10\n${l.x1.toFixed(3)}\n20\n${(-l.y1).toFixed(3)}\n30\n0.0\n11\n${l.x2.toFixed(3)}\n21\n${(-l.y2).toFixed(3)}\n31\n0.0`
      );
    }
  }

  return `0\nSECTION\n2\nENTITIES\n${entities.join('\n')}\n0\nENDSEC\n0\nEOF\n`;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
