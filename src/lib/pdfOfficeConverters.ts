import { PDFDocument, StandardFonts, rgb, PDFFont } from 'pdf-lib';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

const MM_TO_PT = 72 / 25.4;
const mmToPt = (mm: number) => mm * MM_TO_PT;

/**
 * Sanitize Unicode text so pdf-lib's StandardFonts (WinAnsi encoding) never crash
 * on emojis, typographic bullets, smart quotes, zero-width spaces, or non-Latin glyphs.
 */
export function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019\u201A]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2022\u25CF\u25AA\u25E6]/g, '*')
    .replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ')
    .replace(/[\t]/g, '    ')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '?');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapTextToLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = sanitizeWinAnsi(text);
  const words = safe.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      // Handle single ultra-long token
      if (font.widthOfTextAtSize(word, fontSize) > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (font.widthOfTextAtSize(chunk + ch, fontSize) > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&aacute;/gi, 'á').replace(/&Aacute;/gi, 'Á')
    .replace(/&agrave;/gi, 'à').replace(/&Agrave;/gi, 'À')
    .replace(/&acirc;/gi, 'â').replace(/&Acirc;/gi, 'Â')
    .replace(/&atilde;/gi, 'ã').replace(/&Atilde;/gi, 'Ã')
    .replace(/&eacute;/gi, 'é').replace(/&Eacute;/gi, 'É')
    .replace(/&ecirc;/gi, 'ê').replace(/&Ecirc;/gi, 'Ê')
    .replace(/&iacute;/gi, 'í').replace(/&Iacute;/gi, 'Í')
    .replace(/&oacute;/gi, 'ó').replace(/&Oacute;/gi, 'Ó')
    .replace(/&ocirc;/gi, 'ô').replace(/&Ocirc;/gi, 'Ô')
    .replace(/&otilde;/gi, 'õ').replace(/&Otilde;/gi, 'Õ')
    .replace(/&uacute;/gi, 'ú').replace(/&Uacute;/gi, 'Ú')
    .replace(/&ccedil;/gi, 'ç').replace(/&Ccedil;/gi, 'Ç');
}

interface StructuredBlock {
  kind: 'h1' | 'h2' | 'h3' | 'li' | 'p' | 'tr';
  text: string;
  cells?: string[];
}

function parseHtmlIntoBlocks(html: string): StructuredBlock[] {
  const blocks: StructuredBlock[] = [];
  // Normalize line breaks inside tags
  const cleaned = html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n');

  const tagRegex = /<(h1|h2|h3|h4|p|li|tr|div|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(cleaned)) !== null) {
    const before = decodeHtmlEntities(cleaned.slice(lastIndex, match.index).replace(/<[^>]+>/g, '')).trim();
    if (before) {
      before.split(/\n+/).forEach((line) => {
        const t = line.trim();
        if (t) blocks.push({ kind: 'p', text: t });
      });
    }

    const tag = match[1].toLowerCase();
    const inner = match[2];

    if (tag === 'tr') {
      const cells: string[] = [];
      const tdRegex = /<(td|th)[^>]*>([\s\S]*?)<\/\1>/gi;
      let cm: RegExpExecArray | null;
      while ((cm = tdRegex.exec(inner)) !== null) {
        cells.push(decodeHtmlEntities(cm[2].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim());
      }
      if (cells.length > 0) {
        blocks.push({ kind: 'tr', text: cells.join(' | '), cells });
      }
    } else {
      const txt = decodeHtmlEntities(inner.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
      if (txt) {
        const kind: StructuredBlock['kind'] =
          tag === 'h1' ? 'h1' : tag === 'h2' ? 'h2' : tag === 'h3' || tag === 'h4' ? 'h3' : tag === 'li' ? 'li' : 'p';
        blocks.push({ kind, text: txt });
      }
    }

    lastIndex = tagRegex.lastIndex;
  }

  const tail = decodeHtmlEntities(cleaned.slice(lastIndex).replace(/<[^>]+>/g, '')).trim();
  if (tail) {
    tail.split(/\n+/).forEach((line) => {
      const t = line.trim();
      if (t) blocks.push({ kind: 'p', text: t });
    });
  }

  if (blocks.length === 0) {
    const fallback = decodeHtmlEntities(cleaned.replace(/<[^>]+>/g, '')).trim();
    fallback.split(/\n+/).forEach((line) => {
      const t = line.trim();
      if (t) blocks.push({ kind: 'p', text: t });
    });
  }

  return blocks;
}

async function renderStructuredBlocksToPdf(docTitle: string, blocks: StructuredBlock[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = mmToPt(16);
  const usableW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - margin;
    }
  };

  if (docTitle.trim()) {
    const titleLines = wrapTextToLines(docTitle, fontBold, 15, usableW);
    for (const line of titleLines) {
      ensureSpace(22);
      page.drawText(line, { x: margin, y: y - 15, size: 15, font: fontBold, color: rgb(0.04, 0.1, 0.24) });
      y -= 20;
    }
    page.drawLine({
      start: { x: margin, y: y - 2 },
      end: { x: pageW - margin, y: y - 2 },
      thickness: 0.75,
      color: rgb(0.75, 0.82, 0.92),
    });
    y -= 16;
  }

  for (const block of blocks) {
    if (block.kind === 'tr' && block.cells && block.cells.length > 0) {
      const colW = usableW / block.cells.length;
      const cellLines = block.cells.map((c) => wrapTextToLines(c, fontRegular, 9, colW - 8));
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowH = maxLines * 12 + 8;
      ensureSpace(rowH + 2);
      page.drawRectangle({
        x: margin,
        y: y - rowH,
        width: usableW,
        height: rowH,
        borderColor: rgb(0.8, 0.84, 0.9),
        borderWidth: 0.5,
      });
      block.cells.forEach((_, idx) => {
        const cx = margin + idx * colW;
        if (idx > 0) {
          page.drawLine({
            start: { x: cx, y },
            end: { x: cx, y: y - rowH },
            thickness: 0.5,
            color: rgb(0.8, 0.84, 0.9),
          });
        }
        cellLines[idx].forEach((ln, li) => {
          page.drawText(ln, {
            x: cx + 4,
            y: y - 12 - li * 12,
            size: 9,
            font: fontRegular,
            color: rgb(0.15, 0.18, 0.24),
          });
        });
      });
      y -= rowH;
      continue;
    }

    const isH1 = block.kind === 'h1';
    const isH2 = block.kind === 'h2';
    const isH3 = block.kind === 'h3';
    const isLi = block.kind === 'li';

    const font = isH1 || isH2 || isH3 ? fontBold : fontRegular;
    const size = isH1 ? 14 : isH2 ? 12 : isH3 ? 11 : 10;
    const lineH = size + 5;
    const indent = isLi ? 14 : 0;
    const prefix = isLi ? '* ' : '';

    if (isH1 || isH2) y -= 6;

    const lines = wrapTextToLines(prefix + block.text, font, size, usableW - indent);
    for (const line of lines) {
      ensureSpace(lineH);
      page.drawText(line, {
        x: margin + indent,
        y: y - size,
        size,
        font,
        color: isH1 || isH2 ? rgb(0.04, 0.14, 0.35) : rgb(0.18, 0.2, 0.24),
      });
      y -= lineH;
    }
    y -= isH1 || isH2 ? 6 : 4;
  }

  return await doc.save();
}

// 11. WORD (.DOCX / .TXT / .RTF) PARA PDF
export async function wordBufferToPdf(buffer: ArrayBuffer, fileName: string): Promise<Uint8Array> {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext === 'txt' || ext === 'md') {
    const text = new TextDecoder('utf-8').decode(buffer);
    const blocks: StructuredBlock[] = text.split(/\r?\n/).map((line): StructuredBlock => {
      if (line.startsWith('# ')) return { kind: 'h1', text: line.slice(2) };
      if (line.startsWith('## ')) return { kind: 'h2', text: line.slice(3) };
      if (line.startsWith('### ')) return { kind: 'h3', text: line.slice(4) };
      if (line.startsWith('- ') || line.startsWith('* ')) return { kind: 'li', text: line.slice(2) };
      return { kind: 'p', text: line };
    }).filter((b) => b.text.trim().length > 0);
    return await renderStructuredBlocksToPdf(fileName.replace(/\.[^/.]+$/, ''), blocks);
  }

  if (ext === 'rtf') {
    const raw = new TextDecoder('latin1').decode(buffer);
    const plain = raw
      .replace(/\{\*?\\[^{}]+?\}/g, '')
      .replace(/\\par\b/g, '\n')
      .replace(/\\[a-z]+\d*\s?/gi, '')
      .replace(/[{}]/g, '')
      .trim();
    const blocks = plain.split(/\n+/).map((t) => ({ kind: 'p' as const, text: t.trim() })).filter((b) => b.text);
    return await renderStructuredBlocksToPdf(fileName.replace(/\.[^/.]+$/, ''), blocks);
  }

  try {
    const mammothInput: any =
      typeof Buffer !== 'undefined' ? { arrayBuffer: buffer, buffer: Buffer.from(buffer) } : { arrayBuffer: buffer };
    const result = await mammoth.convertToHtml(mammothInput);
    const blocks = parseHtmlIntoBlocks(result.value || '');
    if (blocks.length === 0) {
      const rawRes = await mammoth.extractRawText(mammothInput);
      const fallbackBlocks = (rawRes.value || 'Documento Word vazio').split(/\n+/).map((t) => ({ kind: 'p' as const, text: t }));
      return await renderStructuredBlocksToPdf(fileName.replace(/\.[^/.]+$/, ''), fallbackBlocks);
    }
    return await renderStructuredBlocksToPdf(fileName.replace(/\.[^/.]+$/, ''), blocks);
  } catch (err: any) {
    // Fallback XML extraction directly from word/document.xml if OOXML relationships are incomplete
    try {
      const zip = await JSZip.loadAsync(buffer);
      const docXmlFile = zip.files['word/document.xml'];
      if (docXmlFile) {
        const xml = await docXmlFile.async('string');
        const pMatches = xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [];
        const blocks: StructuredBlock[] = [];
        for (const pXml of pMatches) {
          const tMatches = pXml.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || [];
          const txt = tMatches.map((t) => decodeHtmlEntities(t.replace(/<[^>]+>/g, ''))).join('').trim();
          if (txt) blocks.push({ kind: 'p', text: txt });
        }
        if (blocks.length > 0) {
          return await renderStructuredBlocksToPdf(fileName.replace(/\.[^/.]+$/, ''), blocks);
        }
      }
    } catch {
      // Ignore fallback error and throw original descriptive message
    }
    throw new Error(`Não foi possível converter "${fileName}". Certifique-se de enviar um arquivo .docx ou .txt válido (${err?.message || 'erro de leitura'}).`);
  }
}

// 12. POWERPOINT (.PPTX) PARA PDF
export async function pptBufferToPdf(buffer: ArrayBuffer, fileName: string): Promise<Uint8Array> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error(`Arquivo "${fileName}" não é um pacote .pptx válido.`);
  }

  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      return na - nb;
    });

  if (slideNames.length === 0) {
    throw new Error(`Nenhum slide encontrado em "${fileName}". Verifique se o arquivo é uma apresentação .pptx válida.`);
  }

  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  // Standard 16:9 widescreen slide in points (960 x 540 pt)
  const slideW = 960;
  const slideH = 540;
  const margin = 44;

  for (let i = 0; i < slideNames.length; i++) {
    const xml = await zip.files[slideNames[i]].async('string');
    const paragraphs: string[] = [];
    const pMatches = xml.match(/<a:p[\s>][\s\S]*?<\/a:p>/g) || [];
    for (const pXml of pMatches) {
      const tMatches = pXml.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) || [];
      const lineText = tMatches
        .map((t) => decodeHtmlEntities(t.replace(/<[^>]+>/g, '')))
        .join('')
        .trim();
      if (lineText) paragraphs.push(lineText);
    }

    const page = doc.addPage([slideW, slideH]);
    // Subtle slide header bar
    page.drawRectangle({ x: 0, y: slideH - 8, width: slideW, height: 8, color: rgb(0, 0.4, 0.95) });

    let y = slideH - margin;
    const titleText = paragraphs[0] || `Slide ${i + 1}`;
    const titleLines = wrapTextToLines(titleText, fontBold, 24, slideW - margin * 2);
    for (const tl of titleLines) {
      if (y < margin + 30) break;
      page.drawText(tl, { x: margin, y: y - 24, size: 24, font: fontBold, color: rgb(0.05, 0.12, 0.25) });
      y -= 32;
    }

    y -= 10;
    page.drawLine({
      start: { x: margin, y },
      end: { x: slideW - margin, y },
      thickness: 1,
      color: rgb(0.84, 0.88, 0.94),
    });
    y -= 24;

    for (let pi = 1; pi < paragraphs.length; pi++) {
      const bodyLines = wrapTextToLines(`* ${paragraphs[pi]}`, fontRegular, 14, slideW - margin * 2 - 12);
      for (const bl of bodyLines) {
        if (y < margin + 24) break;
        page.drawText(bl, { x: margin + 12, y: y - 14, size: 14, font: fontRegular, color: rgb(0.2, 0.24, 0.3) });
        y -= 20;
      }
      y -= 6;
    }

    page.drawText(sanitizeWinAnsi(`${fileName} - Slide ${i + 1} de ${slideNames.length}`), {
      x: margin,
      y: 18,
      size: 9,
      font: fontRegular,
      color: rgb(0.5, 0.55, 0.62),
    });
  }

  return await doc.save();
}

// 13. EXCEL (.XLSX / .XLS / .CSV) PARA PDF
export async function excelBufferToPdf(buffer: ArrayBuffer, fileName: string): Promise<Uint8Array> {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error(`Nenhuma aba encontrada na planilha "${fileName}".`);
  }

  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  // Landscape A4
  const pageW = 841.89;
  const pageH = 595.28;
  const margin = mmToPt(12);
  const usableW = pageW - margin * 2;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: '' }) as any[][];
    const nonEmptyRows = rows.filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));

    let page = doc.addPage([pageW, pageH]);
    let y = pageH - margin;

    page.drawText(sanitizeWinAnsi(`${fileName} — Aba: ${sheetName}`), {
      x: margin,
      y: y - 13,
      size: 13,
      font: fontBold,
      color: rgb(0.04, 0.14, 0.32),
    });
    y -= 26;

    if (nonEmptyRows.length === 0) {
      page.drawText('(Planilha sem dados)', { x: margin, y: y - 12, size: 10, font: fontRegular, color: rgb(0.4, 0.4, 0.4) });
      continue;
    }

    const maxCols = Math.min(14, Math.max(1, ...nonEmptyRows.map((r) => r.length)));
    const colW = usableW / maxCols;
    const fontSize = maxCols > 9 ? 7.5 : 8.5;
    const rowLineH = fontSize + 4;

    for (let rIdx = 0; rIdx < nonEmptyRows.length; rIdx++) {
      const row = nonEmptyRows[rIdx];
      const isHeader = rIdx === 0;
      const f = isHeader ? fontBold : fontRegular;

      const cellWrapped: string[][] = [];
      for (let c = 0; c < maxCols; c++) {
        const val = String(row[c] ?? '');
        cellWrapped.push(wrapTextToLines(val, f, fontSize, Math.max(18, colW - 6)).slice(0, 3));
      }

      const maxLines = Math.max(1, ...cellWrapped.map((cl) => cl.length));
      const rowH = maxLines * rowLineH + 8;

      if (y - rowH < margin) {
        page = doc.addPage([pageW, pageH]);
        y = pageH - margin;
      }

      if (isHeader) {
        page.drawRectangle({ x: margin, y: y - rowH, width: usableW, height: rowH, color: rgb(0.91, 0.94, 0.99) });
      } else if (rIdx % 2 === 0) {
        page.drawRectangle({ x: margin, y: y - rowH, width: usableW, height: rowH, color: rgb(0.97, 0.98, 0.99) });
      }

      page.drawRectangle({
        x: margin,
        y: y - rowH,
        width: usableW,
        height: rowH,
        borderColor: rgb(0.8, 0.84, 0.9),
        borderWidth: 0.4,
      });

      for (let c = 0; c < maxCols; c++) {
        const cx = margin + c * colW;
        if (c > 0) {
          page.drawLine({
            start: { x: cx, y },
            end: { x: cx, y: y - rowH },
            thickness: 0.4,
            color: rgb(0.84, 0.87, 0.92),
          });
        }
        cellWrapped[c].forEach((ln, li) => {
          page.drawText(ln, {
            x: cx + 3,
            y: y - fontSize - 3 - li * rowLineH,
            size: fontSize,
            font: f,
            color: isHeader ? rgb(0.05, 0.15, 0.35) : rgb(0.18, 0.2, 0.24),
          });
        });
      }

      y -= rowH;
    }
  }

  return await doc.save();
}

// 16. PDF PARA WORD (.DOCX REAL VIA OOXML + JSZIP)
export async function pdfToDocx(buffer: ArrayBuffer, title = 'Documento Convertido'): Promise<Uint8Array> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const paragraphXmls: string[] = [];
  paragraphXmls.push(
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">${escapeXml(title)}</w:t></w:r></w:p>`
  );

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const linesMap = new Map<number, { x: number; str: string }[]>();

    for (const item of tc.items as any[]) {
      const s = item?.str ?? '';
      if (!s.trim()) continue;
      const x = Math.round(item.transform?.[4] ?? 0);
      const y = Math.round((item.transform?.[5] ?? 0) / 4) * 4;
      const arr = linesMap.get(y) || [];
      arr.push({ x, str: s });
      linesMap.set(y, arr);
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    paragraphXmls.push(
      `<w:p><w:r><w:rPr><w:b/><w:color w:val="174A78"/></w:rPr><w:t xml:space="preserve">--- Página ${p} ---</w:t></w:r></w:p>`
    );

    if (sortedYs.length === 0) {
      paragraphXmls.push(
        `<w:p><w:r><w:t xml:space="preserve">[Página sem texto selecionável - utilize OCR caso seja imagem]</w:t></w:r></w:p>`
      );
    } else {
      for (const yKey of sortedYs) {
        const lineText = (linesMap.get(yKey) || [])
          .sort((a, b) => a.x - b.x)
          .map((item) => item.str)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim();
        if (lineText) {
          paragraphXmls.push(
            `<w:p><w:r><w:t xml:space="preserve">${escapeXml(lineText)}</w:t></w:r></w:p>`
          );
        }
      }
    }

    if (p < pdf.numPages) {
      paragraphXmls.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    }
  }

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );

  zip.folder('_rels')?.file(
    '.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.folder('word')?.file(
    'document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphXmls.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  return await zip.generateAsync({ type: 'uint8array' });
}

// 17. PDF PARA POWERPOINT (.PPTX REAL VIA OOXML + JSZIP)
export async function pdfToPptx(buffer: ArrayBuffer): Promise<Uint8Array> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const zip = new JSZip();
  const slideOverrides: string[] = [];
  const presRels: string[] = [];
  const slideIdList: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const unscaled = page.getViewport({ scale: 1.0 });
    const scale = Math.min(1600 / unscaled.width, 2.2);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    }

    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/jpeg', 0.9)
    );
    const imgBytes = new Uint8Array(await blob.arrayBuffer());
    zip.file(`ppt/media/slide${i}.jpg`, imgBytes);

    // Compute centered fitted box inside 12192000 x 6858000 EMU (16:9 widescreen)
    const slideW = 12192000;
    const slideH = 6858000;
    const ratio = Math.min(slideW / canvas.width, slideH / canvas.height);
    const cx = Math.round(canvas.width * ratio);
    const cy = Math.round(canvas.height * ratio);
    const offX = Math.round((slideW - cx) / 2);
    const offY = Math.round((slideH - cy) / 2);

    zip.file(
      `ppt/slides/slide${i}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:cSld>
    <p:spTree>
      <p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
      <p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>
      <p:pic>
        <p:nvPicPr><p:cNvPr id="2" name="Page ${i}"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr>
        <p:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>
        <p:spPr>
          <a:xfrm><a:off x="${offX}" y="${offY}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
          <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
        </p:spPr>
      </p:pic>
    </p:spTree>
  </p:cSld>
</p:sld>`
    );

    zip.file(
      `ppt/slides/_rels/slide${i}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/slide${i}.jpg"/>
</Relationships>`
    );

    slideOverrides.push(
      `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );
    presRels.push(
      `<Relationship Id="rId${i}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`
    );
    slideIdList.push(`<p:sldId id="${255 + i}" r:id="rId${i}"/>`);
  }

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>
  ${slideOverrides.join('\n  ')}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>
</Relationships>`
  );

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">
  <p:sldIdLst>
    ${slideIdList.join('\n    ')}
  </p:sldIdLst>
  <p:sldSz cx="12192000" cy="6858000"/>
  <p:notesSz cx="6858000" cy="9144000"/>
</p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${presRels.join('\n  ')}
</Relationships>`
  );

  return await zip.generateAsync({ type: 'uint8array' });
}

// 18. PDF PARA EXCEL (.XLSX REAL RECONSTRUINDO LINHAS E COLUNAS POR COORDENADAS X/Y)
export async function pdfToXlsx(buffer: ArrayBuffer): Promise<Uint8Array> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const wb = XLSX.utils.book_new();

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const rowBuckets = new Map<number, { x: number; str: string }[]>();

    for (const item of tc.items as any[]) {
      const s = (item?.str ?? '').trim();
      if (!s) continue;
      const x = item.transform?.[4] ?? 0;
      const y = Math.round((item.transform?.[5] ?? 0) / 5) * 5;
      const list = rowBuckets.get(y) || [];
      list.push({ x, str: s });
      rowBuckets.set(y, list);
    }

    const sortedYs = Array.from(rowBuckets.keys()).sort((a, b) => b - a);
    const sheetData: string[][] = [];

    for (const yKey of sortedYs) {
      const items = (rowBuckets.get(yKey) || []).sort((a, b) => a.x - b.x);
      // Merge nearby tokens within 18pt horizontally into same cell; larger gaps split columns
      const cols: string[] = [];
      let prevEndX = -Infinity;
      for (const it of items) {
        if (cols.length === 0) {
          cols.push(it.str);
          prevEndX = it.x + it.str.length * 4.5;
        } else if (it.x - prevEndX > 18) {
          cols.push(it.str);
          prevEndX = it.x + it.str.length * 4.5;
        } else {
          cols[cols.length - 1] = `${cols[cols.length - 1]} ${it.str}`.trim();
          prevEndX = Math.max(prevEndX, it.x + it.str.length * 4.5);
        }
      }
      if (cols.length > 0) sheetData.push(cols);
    }

    if (sheetData.length === 0) {
      sheetData.push(['Nenhum dado textual extraído nesta página']);
    }

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    XLSX.utils.book_append_sheet(wb, ws, `Pagina_${p}`);
  }

  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

// 6. DIGITALIZAR IMAGENS (CÂMERA OU ARQUIVOS) PARA PDF A4 MULTI-PÁGINAS
export async function dataUrlsToPdf(dataUrls: string[]): Promise<Uint8Array> {
  if (dataUrls.length === 0) {
    throw new Error('Nenhuma página digitalizada para converter.');
  }
  const doc = await PDFDocument.create();

  for (const dataUrl of dataUrls) {
    const res = await fetch(dataUrl);
    const buf = await res.arrayBuffer();
    let embedded;
    if (dataUrl.startsWith('data:image/png')) {
      embedded = await doc.embedPng(buf);
    } else {
      embedded = await doc.embedJpg(buf);
    }
    const isLandscape = embedded.width > embedded.height;
    const pageW = isLandscape ? 841.89 : 595.28;
    const pageH = isLandscape ? 595.28 : 841.89;
    const margin = mmToPt(8);
    const scale = Math.min((pageW - margin * 2) / embedded.width, (pageH - margin * 2) / embedded.height);
    const w = embedded.width * scale;
    const h = embedded.height * scale;
    const page = doc.addPage([pageW, pageH]);
    page.drawImage(embedded, {
      x: (pageW - w) / 2,
      y: (pageH - h) / 2,
      width: w,
      height: h,
    });
  }

  return await doc.save();
}

// UTILITÁRIO ZIP PARA EXPORTAÇÃO EM LOTE
export async function createZipFromEntries(
  entries: { name: string; data: Uint8Array | Blob }[]
): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const entry of entries) {
    if (entry.data instanceof Blob) {
      const ab = await entry.data.arrayBuffer();
      zip.file(entry.name, new Uint8Array(ab));
    } else {
      zip.file(entry.name, entry.data);
    }
  }
  return await zip.generateAsync({ type: 'uint8array' });
}
