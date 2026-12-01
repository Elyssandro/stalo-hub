import {
  AgendaConfig,
  DAYS_PT,
  GraphicsDriver,
  ImposedEntry,
  MONTHS_PT,
  MONTHS_SHORT_PT,
  PageKind,
  SheetLayout,
  SheetSide,
  STANDARD_SIZES,
  WatermarkImageData,
} from './types';

const MM = 72 / 25.4;

const pad = (n: number): string => String(n).padStart(2, '0');
const makeDate = (y: number, m: number, d: number): Date => new Date(y, m, d, 12);
const addDays = (d: Date, n: number): Date =>
  makeDate(d.getFullYear(), d.getMonth(), d.getDate() + n);
const fmtDate = (d: Date): string =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

type RGB = [number, number, number];

const INK: RGB = [0.12, 0.17, 0.14];
const GRAY: RGB = [0.46, 0.52, 0.48];

function hexToRgb(hex: string): RGB {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#26873A';
  return [
    parseInt(clean.slice(1, 3), 16) / 255,
    parseInt(clean.slice(3, 5), 16) / 255,
    parseInt(clean.slice(5, 7), 16) / 255,
  ];
}

function mixWithWhite(color: RGB, t: number): RGB {
  return [
    1 - (1 - color[0]) * t,
    1 - (1 - color[1]) * t,
    1 - (1 - color[2]) * t,
  ];
}

export function getFinalDimensions(c: AgendaConfig): [number, number] {
  if (c.size === 'custom') {
    return [c.customWidthMm, c.customHeightMm];
  }
  return STANDARD_SIZES[c.size];
}

export function getSheetDimensions(c: AgendaConfig): [number, number] {
  if (c.sheet === 'single') {
    return getFinalDimensions(c);
  }
  if (c.sheet === 'custom') {
    return [c.customSheetWidthMm, c.customSheetHeightMm];
  }
  return STANDARD_SIZES[c.sheet];
}

export function validateConfig(c: AgendaConfig): string | null {
  if (!Number.isInteger(c.year) || c.year < 1900 || c.year > 2100) {
    return 'Informe um ano válido entre 1900 e 2100.';
  }
  if (c.startMonth > c.endMonth) {
    return 'O mês inicial deve ser anterior ou igual ao mês final.';
  }
  if (Number.isNaN(c.binding) || c.binding < 8 || c.binding > 30) {
    return 'A margem interna de encadernação deve ficar entre 8 e 30 mm.';
  }
  const [w, h] = getFinalDimensions(c);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w < 60 || h < 80 || w > 500 || h > 700) {
    return 'As dimensões finais da agenda devem estar entre 60×80 mm e 500×700 mm.';
  }
  if (c.binding + 18 >= w) {
    return 'A margem de encadernação é muito grande para a largura configurada.';
  }
  if (c.sheet === 'custom') {
    const [sw, sh] = [c.customSheetWidthMm, c.customSheetHeightMm];
    if (!Number.isFinite(sw) || !Number.isFinite(sh) || sw < 60 || sh < 80 || sw > 1000 || sh > 1400) {
      return 'As dimensões personalizadas da folha devem estar entre 60×80 mm e 1000×1400 mm.';
    }
  }
  return null;
}

/**
 * Generates chronological agenda pages preserving the exact algorithm of TOP_Agenda_Pro.html
 * with optional independent toggles for Personal Data, Goals, Annual Calendar, and Monthly Plan.
 */
export function makePages(c: AgendaConfig): PageKind[] {
  const pages: PageKind[] = [];

  if (c.includePersonalData) {
    pages.push({ kind: 'intro', title: 'Dados pessoais' });
  }
  if (c.includeGoals) {
    pages.push({ kind: 'goals', title: 'Minhas metas' });
  }
  if (c.includeAnnualCalendar) {
    pages.push({ kind: 'annual', year: c.year });
  }

  for (let m = c.startMonth; m <= c.endMonth; m++) {
    const first = makeDate(c.year, m, 1);
    const last = makeDate(c.year, m + 1, 0);

    if (c.includeMonthlyPlan || c.model === 'monthly') {
      pages.push({ kind: 'month', d: first });
    }
    if (c.model === 'monthly') continue;

    if (c.model === 'permanent') {
      for (let i = 1; i <= last.getDate(); i++) {
        pages.push({ kind: 'blank', n: i });
      }
      continue;
    }

    if (c.model === 'weekly') {
      for (let d = first; d <= last; ) {
        const end = addDays(
          d,
          Math.min(6 - ((d.getDay() + 6) % 7), last.getDate() - d.getDate())
        );
        pages.push({ kind: 'week', d, e: end });
        d = addDays(end, 1);
      }
      continue;
    }

    for (let d = first; d <= last; d = addDays(d, 1)) {
      if (c.weekendCombined && d.getDay() === 6) {
        const nextDay = addDays(d, 1);
        if (nextDay.getMonth() === m) {
          pages.push({ kind: 'weekend', d, e: nextDay });
          d = nextDay;
          continue;
        }
      }
      pages.push({ kind: 'day', d });
    }
  }

  return pages;
}

/**
 * Computes physical sheet layout and paper utilization in exact millimeters.
 * Preserves TOP_Agenda_Pro.html optimal auto-rotation (e.g. A5 on A4 -> 297×210 mm landscape, 2-up).
 */
export function computeLayout(c: AgendaConfig, individual = false): SheetLayout {
  const [w, h] = getFinalDimensions(c);
  if (individual || c.sheet === 'single') {
    return { W: w, H: h, w, h, nx: 1, ny: 1, n: 1, x: 0, y: 0 };
  }

  const [a, b] = getSheetDimensions(c);
  const candidates: Array<[number, number]> =
    c.sheetOrientation === 'landscape'
      ? [[Math.max(a, b), Math.min(a, b)]]
      : c.sheetOrientation === 'portrait'
        ? [[Math.min(a, b), Math.max(a, b)]]
        : [
            [a, b],
            [b, a],
          ];

  const opts = candidates
    .map(([W, H]) => {
      const nx = Math.floor((W + 0.001) / w);
      const ny = Math.floor((H + 0.001) / h);
      return {
        W,
        H,
        w,
        h,
        nx,
        ny,
        n: nx * ny,
        x: (W - nx * w) / 2,
        y: (H - ny * h) / 2,
      };
    })
    .sort((u, v) => v.n - u.n);

  if (!opts[0] || !opts[0].n) {
    throw new Error(
      `O formato final (${w} × ${h} mm) não cabe na folha selecionada na orientação escolhida.`
    );
  }
  return opts[0];
}

/**
 * Imposes chronological pages onto printable sheet sides.
 * Supports:
 *  - simple: Sequential single-sided (exact TOP_Agenda_Pro.html logic)
 *  - duplex: Double-sided mirrored cut-in-half / spiral-wire-o (exact TOP_Agenda_Pro.html logic)
 *  - booklet: Folded saddle-stitch booklet (2-up horizontal pairs, padded to multiple of 4)
 *  - duplicateOnSheet: Repeats the exact same page (or booklet spread) across all slots of the sheet
 *    (e.g. 2x on A4, 4x on A3/SRA3 for A5 agendas) to produce multiple identical copies per print run.
 */
export function imposePages(
  pages: PageKind[],
  layout: SheetLayout,
  mode: AgendaConfig['imposition'],
  duplicateOnSheet = false
): SheetSide[] {
  const out: SheetSide[] = [];

  if (mode === 'simple') {
    if (duplicateOnSheet) {
      for (let i = 0; i < pages.length; i++) {
        const entry: ImposedEntry = { p: pages[i], num: i + 1 };
        out.push(Array.from({ length: layout.n }, () => entry));
      }
      return out;
    }

    for (let i = 0; i < pages.length; i += layout.n) {
      out.push(
        Array.from({ length: layout.n }, (_, k) =>
          pages[i + k] ? { p: pages[i + k], num: i + k + 1 } : null
        )
      );
    }
    return out;
  }

  if (mode === 'duplex') {
    if (duplicateOnSheet) {
      for (let i = 0; i < pages.length; i += 2) {
        const frontEntry: ImposedEntry = { p: pages[i], num: i + 1 };
        const backEntry: ImposedEntry | null = pages[i + 1]
          ? { p: pages[i + 1], num: i + 2 }
          : null;
        out.push(
          Array.from({ length: layout.n }, () => frontEntry),
          Array.from({ length: layout.n }, () => backEntry)
        );
      }
      return out;
    }

    for (let i = 0; i < pages.length; i += 2 * layout.n) {
      const front: SheetSide = Array(layout.n).fill(null);
      const back: SheetSide = Array(layout.n).fill(null);
      for (let k = 0; k < layout.n; k++) {
        front[k] = pages[i + 2 * k]
          ? { p: pages[i + 2 * k], num: i + 2 * k + 1 }
          : null;
        const col = k % layout.nx;
        const row = Math.floor(k / layout.nx);
        const j =
          layout.W >= layout.H
            ? row * layout.nx + layout.nx - 1 - col
            : (layout.ny - 1 - row) * layout.nx + col;
        back[j] = pages[i + 2 * k + 1]
          ? { p: pages[i + 2 * k + 1], num: i + 2 * k + 2 }
          : null;
      }
      out.push(front, back);
    }
    return out;
  }

  // Booklet (saddle-stitch) imposition
  if (layout.nx < 2) {
    throw new Error(
      'O modo Livreto dobrado exige ao menos 2 páginas lado a lado na folha (ex.: A5 em folha A4 horizontal).'
    );
  }

  const total = Math.ceil(pages.length / 4) * 4;
  const entryAt = (oneBasedIndex: number): ImposedEntry | null => {
    const idx = oneBasedIndex - 1;
    return pages[idx] ? { p: pages[idx], num: oneBasedIndex } : null;
  };

  // Number of 2-page horizontal spreads that fit on a single sheet side
  const spreadsPerRow = Math.floor(layout.nx / 2);
  const spreadsPerSide = spreadsPerRow * layout.ny;
  const totalBookletSheets = total / 4;

  const step = duplicateOnSheet ? 1 : spreadsPerSide;

  for (let s = 0; s < totalBookletSheets; s += step) {
    const front: SheetSide = Array(layout.n).fill(null);
    const back: SheetSide = Array(layout.n).fill(null);

    for (let slot = 0; slot < spreadsPerSide; slot++) {
      const sheetIdx = duplicateOnSheet ? s : s + slot;
      if (sheetIdx >= totalBookletSheets) break;

      const row = Math.floor(slot / spreadsPerRow);
      const pairCol = (slot % spreadsPerRow) * 2;
      const fLeft = row * layout.nx + pairCol;
      const fRight = fLeft + 1;

      // Saddle-stitch order:
      // Front: [total - 2*sheetIdx, 2*sheetIdx + 1]
      // Back:  [2*sheetIdx + 2, total - 2*sheetIdx - 1]
      const pFrontLeft = entryAt(total - 2 * sheetIdx);
      const pFrontRight = entryAt(2 * sheetIdx + 1);
      const pBackLeft = entryAt(2 * sheetIdx + 2);
      const pBackRight = entryAt(total - 2 * sheetIdx - 1);

      front[fLeft] = pFrontLeft;
      front[fRight] = pFrontRight;

      // Mirror column pair when sheet is landscape (flip short edge) or mirror row when portrait
      const backRow = layout.W >= layout.H ? row : layout.ny - 1 - row;
      const backPairStart =
        layout.W >= layout.H ? layout.nx - 2 - pairCol : pairCol;
      const bLeft = backRow * layout.nx + backPairStart;
      const bRight = bLeft + 1;

      back[bLeft] = pBackLeft;
      back[bRight] = pBackRight;
    }

    out.push(front, back);
  }

  return out;
}

function getDashPattern(style: AgendaConfig['lineStyle']): number[] | undefined {
  if (style === 'dashed') return [1.6, 1.2];
  if (style === 'dotted') return [0.35, 1.05];
  return undefined;
}

function getLineStep(c: AgendaConfig, pageHeight: number): number {
  if (c.lineSpacing === 'compact') return pageHeight < 160 ? 5.4 : 6.2;
  if (c.lineSpacing === 'regular') return 7.3;
  if (c.lineSpacing === 'wide') return pageHeight < 160 ? 7.4 : 8.6;
  return pageHeight < 160 ? 6.2 : 7.3; // Exact original formula
}

/**
 * Draws a single agenda page using the abstract vector graphics driver.
 * Preserves exact geometry, typography, margins, and content of TOP_Agenda_Pro.html.
 */
export function drawPage(
  g: GraphicsDriver,
  c: AgendaConfig,
  l: SheetLayout,
  entry: ImposedEntry,
  ox: number,
  oy: number
): void {
  const { w, h } = l;
  const { p, num } = entry;
  const col = hexToRgb(c.color);
  const soft = mixWithWhite(col, 0.32);

  // Odd pages: binding on left; Even pages: binding on right
  const left = num % 2 ? c.binding : 8;
  const right = num % 2 ? 8 : c.binding;
  const x = left;
  const X = w - right;
  const ww = X - x;

  const T = (
    s: string,
    a: number,
    b: number,
    z = 3.5,
    k: RGB = INK,
    bold = false,
    align: 'left' | 'center' | 'right' = 'left'
  ) => g.text(s, ox + a, oy + b, z, k, bold, align);

  const L = (
    a: number,
    b: number,
    d: number,
    e: number,
    k: RGB = soft,
    t = c.lineThickness,
    dash?: number[]
  ) => g.line(ox + a, oy + b, ox + d, oy + e, k, t, dash);

  const R = (a: number, b: number, d: number, e: number, k: RGB) =>
    g.rect(ox + a, oy + b, d, e, k);

  // Watermark (image or text)
  if (c.opacity > 0) {
    if (c.image) {
      const iw = Math.min(ww * 0.8, (h * 0.58 * c.image.w) / c.image.h);
      const ih = (iw * c.image.h) / c.image.w;
      g.image(c.image, ox + (w - iw) / 2, oy + (h - ih) / 2, iw, ih, c.opacity / 100);
    } else if (c.showWatermarkText && c.watermarkText.trim()) {
      const wm = mixWithWhite(col, c.opacity / 100);
      const fontSize = Math.min(w * 0.22, 32, (ww * 1.45) / Math.max(c.watermarkText.trim().length, 2));
      g.text(c.watermarkText.trim(), ox + w / 2, oy + h * 0.57, fontSize, wm, true, 'center');
    }
  }

  // Header accent bar & year
  R(x, 8, ww, 1.3, col);
  T(`AGENDA ${c.year}`, x, 15, 3.1, col, true);

  // Footer
  const footer = h - 8;
  L(x, footer - 4, X, footer - 4, soft, 0.18);
  if (c.footer.trim()) {
    T(c.footer, x, footer, 2.6, GRAY);
  }
  if (c.showPageNumbers) {
    T(String(num), X, footer, 2.8, GRAY, false, 'right');
  }

  const ruleDash = getDashPattern(c.lineStyle);

  const drawLines = (yStart: number, yEnd: number, slots = false) => {
    const step = getLineStep(c, h);
    const n = Math.floor((yEnd - yStart) / step);
    for (let i = 0; i < n; i++) {
      const yy = yStart + i * step;
      L(x, yy, X, yy, soft, c.lineThickness, ruleDash);
      if (slots && c.showTimeSlots && i < 14) {
        T(`${pad(i + 7)}:00`, x, yy - 1.2, 2.55, GRAY);
      }
    }
  };

  const heading = (title: string, rightLabel?: string) => {
    T(title, x, 29, 6, col, true);
    if (rightLabel) {
      T(rightLabel, X, 29, 3.2, col, false, 'right');
    }
    L(x, 34, X, 34, col, 0.35);
  };

  const dayHead = (d: Date, y: number) => {
    T(pad(d.getDate()), x, y, 10, col, true);
    T(DAYS_PT[d.getDay()], x + 20, y - 3, 3.7, INK, true);
    T(`${MONTHS_PT[d.getMonth()]} • ${d.getFullYear()}`, x + 20, y + 2, 3.1, GRAY);
    L(x, y + 6, X, y + 6, col, 0.3);
  };

  if (p.kind === 'day') {
    dayHead(p.d, 30);
    drawLines(45, footer - 7, true);
  } else if (p.kind === 'weekend') {
    const middle = 34 + (footer - 41) / 2;
    dayHead(p.d, 30);
    drawLines(44, middle - 8, false);
    dayHead(p.e, middle + 3);
    drawLines(middle + 16, footer - 7, false);
  } else if (p.kind === 'month') {
    heading(MONTHS_PT[p.d.getMonth()], String(c.year));
    const cw = ww / 7;
    const ch = Math.min(15, (h - 65) / 7);
    const y = 44;
    ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'].forEach((s, i) =>
      T(s, x + cw * (i + 0.5), y, 2.8, col, true, 'center')
    );
    const off = (p.d.getDay() + 6) % 7;
    const daysInMonth = makeDate(c.year, p.d.getMonth() + 1, 0).getDate();
    for (let i = 0; i < 42; i++) {
      const xx = x + (i % 7) * cw;
      const yy = y + 4 + Math.floor(i / 7) * ch;
      L(xx, yy, xx + cw, yy, soft, 0.18);
      L(xx, yy, xx, yy + ch, soft, 0.18);
      if (i % 7 === 6) L(xx + cw, yy, xx + cw, yy + ch, soft, 0.18);
      if (i >= 35) L(xx, yy + ch, xx + cw, yy + ch, soft, 0.18);
      const dayNum = i - off + 1;
      if (dayNum >= 1 && dayNum <= daysInMonth) {
        T(String(dayNum), xx + 2, yy + 5, 3.2, col, true);
      }
    }
    const yy = y + 4 + 6 * ch + 8;
    T('Prioridades do mês', x, yy, 3.6, col, true);
    drawLines(yy + 7, footer - 7, false);
  } else if (p.kind === 'annual') {
    heading('Calendário anual', String(p.year));
    const cols = 3;
    const rows = 4;
    const gapX = Math.max(4, ww * 0.04);
    const gapY = Math.max(4, (footer - 46) * 0.03);
    const boxW = (ww - gapX * (cols - 1)) / cols;
    const boxH = (footer - 44 - gapY * (rows - 1)) / rows;
    const weekChars = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
    const cellW = boxW / 7;
    const cellH = (boxH - 8) / 7;
    const dayFontSize = Math.max(1.8, Math.min(2.6, cellW * 0.58));

    for (let m = 0; m < 12; m++) {
      const colIdx = m % cols;
      const rowIdx = Math.floor(m / cols);
      const bx = x + colIdx * (boxW + gapX);
      const by = 41 + rowIdx * (boxH + gapY);

      T(MONTHS_SHORT_PT[m].toUpperCase(), bx, by + 2.5, Math.min(3.1, dayFontSize + 0.5), col, true);
      L(bx, by + 3.8, bx + boxW, by + 3.8, soft, 0.2);

      weekChars.forEach((wc, wi) => {
        T(
          wc,
          bx + (wi + 0.5) * cellW,
          by + 6.8,
          Math.max(1.6, dayFontSize - 0.35),
          wi >= 5 ? col : GRAY,
          true,
          'center'
        );
      });

      const first = makeDate(p.year, m, 1);
      const off = (first.getDay() + 6) % 7;
      const totalDays = makeDate(p.year, m + 1, 0).getDate();

      for (let d = 1; d <= totalDays; d++) {
        const slot = off + d - 1;
        const dx = bx + ((slot % 7) + 0.5) * cellW;
        const dy = by + 7.2 + (Math.floor(slot / 7) + 1) * cellH;
        const isWeekend = slot % 7 >= 5;
        T(String(d), dx, dy, dayFontSize, isWeekend ? col : INK, isWeekend, 'center');
      }
    }
  } else if (p.kind === 'intro') {
    heading('Dados pessoais');
    const fields = [
      'Nome',
      'Telefone',
      'E-mail',
      'Endereço',
      'Cidade / Estado',
      'Contato de emergência',
      'Informações importantes',
    ];
    fields.forEach((label, i) => {
      const yy = 44 + (i * (h - 65)) / 8;
      T(label, x, yy, 3.2, col, true);
      L(x, yy + 7, X, yy + 7, soft, c.lineThickness, ruleDash);
    });
  } else if (p.kind === 'goals') {
    heading('Minhas metas');
    drawLines(45, footer - 7, false);
  } else if (p.kind === 'week') {
    heading('Semana', `${fmtDate(p.d)} – ${fmtDate(p.e)}`);
    const n = Math.round((p.e.getTime() - p.d.getTime()) / 86400000) + 1;
    const step = (footer - 42) / n;
    for (let i = 0; i < n; i++) {
      const d = addDays(p.d, i);
      const yy = 42 + i * step;
      T(`${pad(d.getDate())} • ${DAYS_PT[d.getDay()]}`, x, yy, 3.4, col, true);
      L(x, yy + 4, X, yy + 4, soft, c.lineThickness, ruleDash);
      if (step > 12) {
        L(x, yy + 11, X, yy + 11, soft, c.lineThickness, ruleDash);
      }
    }
  } else {
    heading('Anotações');
    T('Data: ____ / ____ / ______', x, 42, 3.4, GRAY);
    drawLines(52, footer - 7, false);
  }
}

/**
 * Draws an entire sheet side (multiple imposed pages + crop marks when space allows).
 */
export function drawSheet(
  g: GraphicsDriver,
  c: AgendaConfig,
  l: SheetLayout,
  entries: SheetSide,
  showSubtleFoldGuides = false
): void {
  entries.forEach((entry, i) => {
    if (entry) {
      drawPage(
        g,
        c,
        l,
        entry,
        l.x + (i % l.nx) * l.w,
        l.y + Math.floor(i / l.nx) * l.h
      );
    }
  });

  if (showSubtleFoldGuides && (l.nx > 1 || l.ny > 1)) {
    const guideColor: RGB = [0.76, 0.8, 0.86];
    for (let i = 1; i < l.nx; i++) {
      const gx = l.x + i * l.w;
      g.line(gx, l.y, gx, l.H - l.y, guideColor, 0.22, [2, 2]);
    }
    for (let i = 1; i < l.ny; i++) {
      const gy = l.y + i * l.h;
      g.line(l.x, gy, l.W - l.x, gy, guideColor, 0.22, [2, 2]);
    }
  }

  if (c.cropMarks) {
    const k: RGB = [0.2, 0.2, 0.2];
    for (let i = 0; i <= l.nx; i++) {
      const x = l.x + i * l.w;
      if (l.y >= 2) {
        g.line(x, l.y - 2, x, l.y - 0.3, k, 0.15);
        g.line(x, l.H - l.y + 0.3, x, l.H - l.y + 2, k, 0.15);
      }
    }
    for (let i = 0; i <= l.ny; i++) {
      const y = l.y + i * l.h;
      if (l.x >= 2) {
        g.line(l.x - 2, y, l.x - 0.3, y, k, 0.15);
        g.line(l.W - l.x + 0.3, y, l.W - l.x + 2, y, k, 0.15);
      }
    }
  }
}

/**
 * Renders a sheet side to an HTML Canvas 2D context for real-time preview.
 */
export function renderSheetToCanvas(
  canvas: HTMLCanvasElement,
  c: AgendaConfig,
  l: SheetLayout,
  side: SheetSide,
  showGuides = true
): void {
  const scale = 4;
  canvas.width = Math.max(1, Math.round(l.W * scale));
  canvas.height = Math.max(1, Math.round(l.H * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, l.W, l.H);

  const css = (k: RGB) => `rgb(${k.map((v) => Math.round(v * 255)).join(',')})`;

  const driver: GraphicsDriver = {
    line(x, y, X, Y, k, t, dash) {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = css(k);
      ctx.lineWidth = t;
      if (dash && dash.length) {
        ctx.setLineDash(dash);
      }
      ctx.moveTo(x, y);
      ctx.lineTo(X, Y);
      ctx.stroke();
      ctx.restore();
    },
    rect(x, y, w, h, k) {
      ctx.fillStyle = css(k);
      ctx.fillRect(x, y, w, h);
    },
    text(s, x, y, z, k, bold = false, align = 'left') {
      ctx.font = `${bold ? 'bold ' : ''}${z}px Helvetica, Arial, sans-serif`;
      ctx.fillStyle = css(k);
      ctx.textAlign = align;
      ctx.fillText(s, x, y);
    },
    image(img, x, y, w, h, o) {
      ctx.save();
      ctx.globalAlpha = o;
      ctx.drawImage(img.bitmap, x, y, w, h);
      ctx.restore();
    },
  };

  drawSheet(driver, c, l, side, showGuides);
  ctx.restore();
}

/**
 * WinAnsiEncoding string escaper for native PDF 1.4.
 * Ensures 100% pure 7-bit ASCII output so PDF xref byte offsets are always exact.
 */
function pdfString(s: string): string {
  const map: Record<string, number> = {
    '–': 150,
    '—': 151,
    '•': 149,
    '’': 146,
    '“': 147,
    '”': 148,
  };
  return Array.from(String(s))
    .map((ch) => {
      let n = map[ch] ?? ch.charCodeAt(0);
      if (n > 255) n = 63;
      if (n < 32 || n > 126) {
        return '\\' + n.toString(8).padStart(3, '0');
      }
      if (ch === '(' || ch === ')' || ch === '\\') {
        return '\\' + ch;
      }
      return ch;
    })
    .join('');
}

/**
 * Native PDF 1.4 vector writer (zero external dependencies, 100% offline, CorelDRAW compatible).
 * Preserves exact millimeter MediaBox, Type1 Helvetica/WinAnsi vector text,
 * vector paths (with dash pattern support), and optional JPEG XObject with ExtGState opacity.
 */
export function generatePdfBytes(
  c: AgendaConfig,
  l: SheetLayout,
  sides: SheetSide[]
): Uint8Array {
  const objs: string[] = ['', ''];
  const addObj = (body: string): number => {
    objs.push(body);
    return objs.length;
  };

  const f1 = addObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  );
  const f2 = addObj(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  );

  let im = 0;
  let gs = 0;
  if (c.image && c.opacity > 0) {
    const hex = `${c.image.hex}>`;
    im = addObj(
      `<< /Type /XObject /Subtype /Image /Width ${c.image.w} /Height ${c.image.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${hex.length} >>\nstream\n${hex}\nendstream`
    );
    const alpha = Number((c.opacity / 100).toFixed(3));
    gs = addObj(`<< /Type /ExtGState /ca ${alpha} /CA ${alpha} >>`);
  }

  const pageIds: number[] = [];
  const numFmt = (v: number) => Number(v.toFixed(3));
  const pt = (v: number) => numFmt(v * MM);
  const Y = (v: number) => pt(l.H - v);
  const colorFmt = (k: RGB) => k.map(numFmt).join(' ');

  for (const side of sides) {
    const ops: string[] = [];

    const driver: GraphicsDriver = {
      line(x, y, X, Yy, k, t, dash) {
        if (dash && dash.length) {
          const dashPts = dash.map((v) => pt(v)).join(' ');
          ops.push(
            `q [${dashPts}] 0 d ${colorFmt(k)} RG ${pt(t)} w ${pt(x)} ${Y(y)} m ${pt(X)} ${Y(Yy)} l S Q`
          );
        } else {
          ops.push(
            `${colorFmt(k)} RG ${pt(t)} w ${pt(x)} ${Y(y)} m ${pt(X)} ${Y(Yy)} l S`
          );
        }
      },
      rect(x, y, w, h, k) {
        ops.push(
          `${colorFmt(k)} rg ${pt(x)} ${Y(y + h)} ${pt(w)} ${pt(h)} re f`
        );
      },
      text(s, x, y, z, k, bold = false, align = 'left') {
        let width = 0;
        for (const ch of String(s)) {
          width +=
            (' ilI.,:;!|'.includes(ch)
              ? 0.25
              : 'MW@%'.includes(ch)
                ? 0.85
                : '0123456789'.includes(ch)
                  ? 0.556
                  : ch === ch.toUpperCase()
                    ? 0.67
                    : 0.51) * z;
        }
        let tx = x;
        if (align === 'right') tx -= width;
        if (align === 'center') tx -= width / 2;
        ops.push(
          `BT /F${bold ? 2 : 1} ${pt(z)} Tf ${colorFmt(k)} rg 1 0 0 1 ${pt(tx)} ${Y(y)} Tm (${pdfString(s)}) Tj ET`
        );
      },
      image(_img, x, y, w, h) {
        if (im && gs) {
          ops.push(`q /GS gs ${pt(w)} 0 0 ${pt(h)} ${pt(x)} ${Y(y + h)} cm /Im Do Q`);
        }
      },
    };

    drawSheet(driver, c, l, side, false);
    const stream = ops.join('\n');
    const contentId = addObj(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    );
    pageIds.push(
      addObj(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(l.W)} ${pt(l.H)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> ${
          im ? `/XObject << /Im ${im} 0 R >> /ExtGState << /GS ${gs} 0 R >>` : ''
        } >> /Contents ${contentId} 0 R >>`
      )
    );
  }

  objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
  objs[1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets: number[] = [0];
  objs.forEach((body, idx) => {
    offsets.push(out.length);
    out += `${idx + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefOffset = out.length;
  out +=
    `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` +
    offsets
      .slice(1)
      .map((v) => `${String(v).padStart(10, '0')} 00000 n \n`)
      .join('') +
    `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return new TextEncoder().encode(out);
}

/**
 * Loads a user-selected image file into a normalized high-quality JPEG hex stream
 * compatible with native PDF 1.4 /DCTDecode and Canvas 2D preview.
 */
export async function processWatermarkFile(file: File): Promise<WatermarkImageData> {
  const bitmap = await createImageBitmap(file);
  const cv = document.createElement('canvas');
  const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
  cv.width = Math.max(1, Math.round(bitmap.width * scale));
  cv.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = cv.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o processador gráfico local.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.drawImage(bitmap, 0, 0, cv.width, cv.height);
  bitmap.close();

  const dataUrl = cv.toDataURL('image/jpeg', 0.88);
  const binary = atob(dataUrl.split(',')[1]);
  const hexChars = new Array<string>(binary.length);
  for (let i = 0; i < binary.length; i++) {
    hexChars[i] = binary.charCodeAt(i).toString(16).padStart(2, '0');
  }

  return {
    name: file.name,
    w: cv.width,
    h: cv.height,
    bitmap: cv,
    previewUrl: dataUrl,
    hex: hexChars.join(''),
  };
}

export function formatFileSizeKb(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
