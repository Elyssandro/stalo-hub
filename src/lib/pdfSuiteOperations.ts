import {
  PDFDocument,
  rgb,
  degrees,
  StandardFonts,
  PDFName,
  PDFTextField,
  PDFCheckBox,
  PDFDropdown,
  PDFRadioGroup,
  PDFOptionList,
} from 'pdf-lib';
import { encryptPDF } from '@pdfsmaller/pdf-encrypt-lite';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import Tesseract from 'tesseract.js';
import { sanitizeWinAnsi } from './pdfOfficeConverters';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

export const MM_TO_PT = 72 / 25.4;
export const mmToPt = (mm: number) => mm * MM_TO_PT;
export const ptToMm = (pt: number) => pt / MM_TO_PT;

export function parsePageNumberList(input: string, totalPages: number): number[] {
  const parts = input
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const result = new Set<number>();

  for (const part of parts) {
    if (part.includes('-')) {
      const [aStr, bStr] = part.split('-').map((x) => x.trim());
      const start = Math.max(1, parseInt(aStr, 10));
      const end = Math.min(totalPages, parseInt(bStr, 10));
      if (!isNaN(start) && !isNaN(end) && start <= end) {
        for (let p = start; p <= end; p++) result.add(p);
      }
    } else {
      const n = parseInt(part, 10);
      if (!isNaN(n) && n >= 1 && n <= totalPages) result.add(n);
    }
  }

  return Array.from(result).sort((a, b) => a - b);
}

// 1. JUNTAR PDF
export async function mergePdfBuffers(buffers: ArrayBuffer[]): Promise<Uint8Array> {
  if (buffers.length === 0) {
    throw new Error('Nenhum arquivo PDF selecionado para mesclagem.');
  }
  const mergedDoc = await PDFDocument.create();
  for (const buf of buffers) {
    const srcDoc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const copiedPages = await mergedDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    copiedPages.forEach((page) => mergedDoc.addPage(page));
  }
  return await mergedDoc.save();
}

// 2. DIVIDIR PDF
export async function splitPdfIntoRanges(
  buffer: ArrayBuffer,
  rangeInput: string // e.g. "1-3, 4-6" or "all"
): Promise<{ fileName: string; bytes: Uint8Array; pageCount: number }[]> {
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const results: { fileName: string; bytes: Uint8Array; pageCount: number }[] = [];

  if (rangeInput.trim().toLowerCase() === 'all' || !rangeInput.trim()) {
    for (let i = 0; i < total; i++) {
      const subDoc = await PDFDocument.create();
      const [copied] = await subDoc.copyPages(srcDoc, [i]);
      subDoc.addPage(copied);
      const bytes = await subDoc.save();
      results.push({
        fileName: `pagina_${i + 1}.pdf`,
        bytes,
        pageCount: 1,
      });
    }
    return results;
  }

  const parts = rangeInput
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  for (let idx = 0; idx < parts.length; idx++) {
    const part = parts[idx];
    const pageIndices: number[] = [];

    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-');
      const parsedStart = parseInt(startStr, 10);
      const parsedEnd = parseInt(endStr, 10);
      if (!isNaN(parsedStart) && !isNaN(parsedEnd)) {
        const start = Math.max(1, parsedStart);
        const end = Math.min(total, parsedEnd);
        if (start <= end) {
          for (let p = start; p <= end; p++) {
            pageIndices.push(p - 1);
          }
        }
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= total) {
        pageIndices.push(p - 1);
      }
    }

    if (pageIndices.length > 0) {
      const subDoc = await PDFDocument.create();
      const copied = await subDoc.copyPages(srcDoc, pageIndices);
      copied.forEach((cp) => subDoc.addPage(cp));
      const bytes = await subDoc.save();
      results.push({
        fileName: `parte_${idx + 1}_paginas_${part.replace(/\s+/g, '')}.pdf`,
        bytes,
        pageCount: pageIndices.length,
      });
    }
  }

  if (results.length === 0) {
    throw new Error(`Nenhuma faixa válida encontrada. Este PDF possui ${total} página(s).`);
  }

  return results;
}

// 3. REMOVER PÁGINAS
export async function removePagesFromPdf(
  buffer: ArrayBuffer,
  pagesToRemove: number[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const validToRemove = pagesToRemove.filter((p) => p >= 1 && p <= total);
  if (validToRemove.length === 0) {
    throw new Error(`Nenhuma página válida informada para remoção (total de páginas: ${total}).`);
  }
  const removeSet = new Set(validToRemove);
  const keepIndices: number[] = [];

  for (let i = 1; i <= total; i++) {
    if (!removeSet.has(i)) keepIndices.push(i - 1);
  }

  if (keepIndices.length === 0) {
    throw new Error('Você não pode remover todas as páginas do PDF.');
  }

  const newDoc = await PDFDocument.create();
  const copied = await newDoc.copyPages(srcDoc, keepIndices);
  copied.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
}

// 4. EXTRAIR PÁGINAS
export async function extractPagesFromPdf(
  buffer: ArrayBuffer,
  pagesToKeep: number[]
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const total = srcDoc.getPageCount();
  const keepIndices = pagesToKeep
    .filter((p) => p >= 1 && p <= total)
    .map((p) => p - 1);

  if (keepIndices.length === 0) {
    throw new Error(`Nenhuma página válida selecionada para extração (total: ${total}).`);
  }

  const newDoc = await PDFDocument.create();
  const copied = await newDoc.copyPages(srcDoc, keepIndices);
  copied.forEach((p) => newDoc.addPage(p));
  return await newDoc.save();
}

// 5. ORGANIZAR PÁGINAS (REORDENAR, DUPLICAR, REMOVER E GIRAR)
export async function organizePdfPages(
  buffer: ArrayBuffer,
  orderAndRotation: { pageNum: number; rotation: number }[]
): Promise<Uint8Array> {
  if (orderAndRotation.length === 0) {
    throw new Error('Mantenha pelo menos 1 página no documento organizado.');
  }
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const newDoc = await PDFDocument.create();

  for (const item of orderAndRotation) {
    const idx = item.pageNum - 1;
    if (idx < 0 || idx >= srcDoc.getPageCount()) continue;
    const [copied] = await newDoc.copyPages(srcDoc, [idx]);
    if (item.rotation) {
      const currentRot = copied.getRotation().angle;
      copied.setRotation(degrees((currentRot + item.rotation) % 360));
    }
    newDoc.addPage(copied);
  }

  return await newDoc.save();
}

// Helper: rasterize PDF pages to compressed JPEG PDF (used for heavy image scans & irreversible redaction)
async function rasterizePdfToCompressedPdf(
  buffer: ArrayBuffer,
  scaleFactor: number,
  jpegQuality: number
): Promise<Uint8Array> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const outDoc = await PDFDocument.create();
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const origViewport = page.getViewport({ scale: 1.0 });
    const renderViewport = page.getViewport({ scale: scaleFactor });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(renderViewport.width));
    canvas.height = Math.max(1, Math.floor(renderViewport.height));
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: renderViewport, canvas }).promise;

    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/jpeg', jpegQuality)
    );
    const jpgBytes = new Uint8Array(await blob.arrayBuffer());
    const img = await outDoc.embedJpg(jpgBytes);
    const outPage = outDoc.addPage([origViewport.width, origViewport.height]);
    outPage.drawImage(img, {
      x: 0,
      y: 0,
      width: origViewport.width,
      height: origViewport.height,
    });
  }

  return await outDoc.save({ useObjectStreams: true });
}

// 7. COMPRIMIR PDF
export async function compressPdf(
  buffer: ArrayBuffer,
  level: 'high' | 'recommended' | 'low' = 'recommended'
): Promise<{ bytes: Uint8Array; originalSize: number; newSize: number; ratioPercent: number }> {
  const originalSize = buffer.byteLength;
  const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });

  srcDoc.setTitle(srcDoc.getTitle() || '');
  srcDoc.setAuthor('');
  srcDoc.setSubject('');
  srcDoc.setKeywords([]);
  srcDoc.setProducer('STALO PDF Engine');
  srcDoc.setCreator('STALO HUB');

  const structuralBytes = await srcDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
    updateFieldAppearances: false,
  });

  let bestBytes: Uint8Array = structuralBytes;

  // For 'recommended' or 'high' compression, if structural saving is minimal (< 8%) and browser canvas is available,
  // also try image recompression and keep whichever result is genuinely smaller.
  if (
    level !== 'low' &&
    typeof document !== 'undefined' &&
    structuralBytes.byteLength > originalSize * 0.92
  ) {
    try {
      const scale = level === 'high' ? 1.05 : 1.45;
      const quality = level === 'high' ? 0.52 : 0.72;
      const rasterBytes = await rasterizePdfToCompressedPdf(buffer, scale, quality);
      if (rasterBytes.byteLength < bestBytes.byteLength) {
        bestBytes = rasterBytes;
      }
    } catch {
      // Keep structural output if rasterization fails
    }
  }

  // Never return a larger file than input
  if (bestBytes.byteLength >= originalSize) {
    bestBytes = new Uint8Array(buffer.slice(0));
  }

  const newSize = bestBytes.byteLength;
  const ratioPercent = Math.max(0, Math.round(((originalSize - newSize) / originalSize) * 100));

  return { bytes: bestBytes, originalSize, newSize, ratioPercent };
}

// 8. REPARAR PDF (COM FALLBACK VIA PDF.JS CASO A ESTRUTURA XREF ESTEJA DANIFICADA)
export async function repairPdf(buffer: ArrayBuffer): Promise<Uint8Array> {
  try {
    const srcDoc = await PDFDocument.load(buffer, {
      ignoreEncryption: true,
      parseSpeed: Infinity,
      throwOnInvalidObject: false,
      updateMetadata: false,
    });

    const cleanDoc = await PDFDocument.create();
    const indices = srcDoc.getPageIndices();
    if (indices.length === 0) {
      throw new Error('PDF sem páginas detectáveis.');
    }
    const copiedPages = await cleanDoc.copyPages(srcDoc, indices);
    copiedPages.forEach((p) => cleanDoc.addPage(p));

    return await cleanDoc.save({ useObjectStreams: true });
  } catch (err) {
    if (typeof document === 'undefined') throw err;
    // Fallback rescue via pdfjs-dist rendering
    return await rasterizePdfToCompressedPdf(buffer, 1.8, 0.9);
  }
}

// 20. RODAR PDF
export async function rotatePdf(
  buffer: ArrayBuffer,
  angle: 90 | 180 | 270,
  pageScope: 'all' | 'even' | 'odd' = 'all'
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = doc.getPages();

  pages.forEach((page, i) => {
    const pageNum = i + 1;
    let shouldRotate = false;
    if (pageScope === 'all') shouldRotate = true;
    else if (pageScope === 'even' && pageNum % 2 === 0) shouldRotate = true;
    else if (pageScope === 'odd' && pageNum % 2 !== 0) shouldRotate = true;

    if (shouldRotate) {
      const current = page.getRotation().angle;
      page.setRotation(degrees((current + angle) % 360));
    }
  });

  return await doc.save();
}

// 21. INSERIR NÚMEROS DE PÁGINA
export interface PageNumberConfig {
  position: 'bottom-right' | 'bottom-center' | 'bottom-left' | 'top-right' | 'top-center' | 'top-left';
  format: '1' | '1 / n' | 'Pagina 1' | 'Pagina 1 de n' | 'romano';
  fontSize: number;
  marginMm: number;
  startPage: number;
  firstNumber: number;
}

export async function addPageNumbersToPdf(
  buffer: ArrayBuffer,
  config: PageNumberConfig
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const total = pages.length;
  const marginPt = mmToPt(config.marginMm);

  const toRoman = (num: number): string => {
    const val = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
    const syms = ['M', 'CM', 'D', 'CD', 'C', 'XC', 'L', 'XL', 'X', 'IX', 'V', 'IV', 'I'];
    let roman = '';
    for (let i = 0; i < val.length; i++) {
      while (num >= val[i]) {
        roman += syms[i];
        num -= val[i];
      }
    }
    return roman.toLowerCase();
  };

  pages.forEach((page, idx) => {
    const pageNum = idx + 1;
    if (pageNum < config.startPage) return;

    const displayNum = pageNum - config.startPage + config.firstNumber;
    let text = '';
    if (config.format === '1') text = `${displayNum}`;
    else if (config.format === '1 / n') text = `${displayNum} / ${total}`;
    else if (config.format === 'Pagina 1') text = `Pág. ${displayNum}`;
    else if (config.format === 'Pagina 1 de n') text = `Pág. ${displayNum} de ${total}`;
    else if (config.format === 'romano') text = toRoman(displayNum);

    const textWidth = font.widthOfTextAtSize(text, config.fontSize);
    const textHeight = config.fontSize;
    const { width, height } = page.getSize();

    let x = marginPt;
    let y = marginPt;

    if (config.position.includes('center')) {
      x = (width - textWidth) / 2;
    } else if (config.position.includes('right')) {
      x = width - textWidth - marginPt;
    }

    if (config.position.startsWith('top')) {
      y = height - marginPt - textHeight;
    }

    page.drawText(text, {
      x,
      y,
      size: config.fontSize,
      font,
      color: rgb(0.2, 0.2, 0.2),
    });
  });

  return await doc.save();
}

// 22. INSERIR MARCA D'ÁGUA (TEXTO OU IMAGEM PNG/JPG)
export interface WatermarkConfig {
  type: 'text' | 'image';
  text?: string;
  imageBuffer?: ArrayBuffer;
  opacity: number;
  fontSize: number;
  rotationAngle: number;
}

export async function addWatermarkToPdf(
  buffer: ArrayBuffer,
  config: WatermarkConfig
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();

  let embeddedImage: any = null;
  if (config.type === 'image' && config.imageBuffer) {
    try {
      embeddedImage = await doc.embedPng(config.imageBuffer);
    } catch {
      embeddedImage = await doc.embedJpg(config.imageBuffer);
    }
  }

  for (const page of pages) {
    const { width, height } = page.getSize();

    if (config.type === 'text' && config.text) {
      const text = sanitizeWinAnsi(config.text.toUpperCase());
      const textWidth = font.widthOfTextAtSize(text, config.fontSize);
      const centerX = width / 2;
      const centerY = height / 2;

      page.drawText(text, {
        x: centerX - (textWidth / 2) * Math.cos((config.rotationAngle * Math.PI) / 180),
        y: centerY - (textWidth / 2) * Math.sin((config.rotationAngle * Math.PI) / 180),
        size: config.fontSize,
        font,
        color: rgb(0.45, 0.45, 0.45),
        opacity: config.opacity,
        rotate: degrees(config.rotationAngle),
      });
    } else if (embeddedImage) {
      const imgScale = Math.min((width * 0.55) / embeddedImage.width, (height * 0.55) / embeddedImage.height);
      const imgW = embeddedImage.width * imgScale;
      const imgH = embeddedImage.height * imgScale;

      page.drawImage(embeddedImage, {
        x: (width - imgW) / 2,
        y: (height - imgH) / 2,
        width: imgW,
        height: imgH,
        opacity: config.opacity,
      });
    }
  }

  return await doc.save();
}

// 23. RECORTAR PDF (CROPBOX)
export async function cropPdf(
  buffer: ArrayBuffer,
  marginMm: { top: number; right: number; bottom: number; left: number }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = doc.getPages();

  const topPt = mmToPt(Math.max(0, marginMm.top));
  const rightPt = mmToPt(Math.max(0, marginMm.right));
  const bottomPt = mmToPt(Math.max(0, marginMm.bottom));
  const leftPt = mmToPt(Math.max(0, marginMm.left));

  for (const page of pages) {
    const { width, height } = page.getSize();
    const newW = Math.max(50, width - leftPt - rightPt);
    const newH = Math.max(50, height - bottomPt - topPt);
    page.setCropBox(leftPt, bottomPt, newW, newH);
  }

  return await doc.save();
}

// 24. EDITAR PDF (ANOTAÇÕES DE TEXTO, DESTAQUE E FORMAS)
export interface PdfEditAnnotation {
  id: string;
  type: 'text' | 'rect' | 'highlight';
  pageNumber: number; // 1-indexed
  xPct: number; // 0-100
  yPct: number; // 0-100 from top
  widthPct?: number;
  heightPct?: number;
  text?: string;
  fontSize?: number;
  colorHex?: string;
}

function hexToRgb(hex = '#0067f4') {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2) || '00', 16) / 255;
  const g = parseInt(clean.slice(2, 4) || '67', 16) / 255;
  const b = parseInt(clean.slice(4, 6) || 'f4', 16) / 255;
  return rgb(isNaN(r) ? 0 : r, isNaN(g) ? 0.4 : g, isNaN(b) ? 0.95 : b);
}

export async function editPdfWithAnnotations(
  buffer: ArrayBuffer,
  annotations: PdfEditAnnotation[]
): Promise<Uint8Array> {
  if (annotations.length === 0) {
    throw new Error('Adicione pelo menos uma anotação de texto ou forma antes de aplicar.');
  }
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();

  for (const ann of annotations) {
    const pageIdx = Math.max(0, Math.min(pages.length - 1, ann.pageNumber - 1));
    const page = pages[pageIdx];
    const { width, height } = page.getSize();
    const color = hexToRgb(ann.colorHex);

    if (ann.type === 'text' && ann.text) {
      const fSize = ann.fontSize || 14;
      const x = (ann.xPct / 100) * width;
      const y = height - (ann.yPct / 100) * height - fSize;
      page.drawText(sanitizeWinAnsi(ann.text), {
        x: Math.max(8, Math.min(width - 40, x)),
        y: Math.max(8, Math.min(height - fSize, y)),
        size: fSize,
        font,
        color,
      });
    } else if (ann.type === 'rect') {
      const w = ((ann.widthPct || 25) / 100) * width;
      const h = ((ann.heightPct || 10) / 100) * height;
      const x = (ann.xPct / 100) * width;
      const y = height - (ann.yPct / 100) * height - h;
      page.drawRectangle({
        x,
        y: Math.max(0, y),
        width: w,
        height: h,
        borderColor: color,
        borderWidth: 2,
      });
    } else if (ann.type === 'highlight') {
      const w = ((ann.widthPct || 35) / 100) * width;
      const h = ((ann.heightPct || 4) / 100) * height;
      const x = (ann.xPct / 100) * width;
      const y = height - (ann.yPct / 100) * height - h;
      page.drawRectangle({
        x,
        y: Math.max(0, y),
        width: w,
        height: h,
        color: rgb(1, 0.92, 0.2),
        opacity: 0.42,
      });
    }
  }

  return await doc.save();
}

// 25. FORMULÁRIOS PDF (INSPECIONAR E PREENCHER ACROFORMS / APLANAR)
export interface PdfFormFieldInfo {
  name: string;
  kind: 'text' | 'checkbox' | 'dropdown' | 'radio' | 'unknown';
  value: string | boolean;
  options?: string[];
}

export async function inspectPdfFormFields(buffer: ArrayBuffer): Promise<PdfFormFieldInfo[]> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const form = doc.getForm();
  const fields = form.getFields();

  return fields.map((field) => {
    const name = field.getName();
    if (field instanceof PDFTextField) {
      return { name, kind: 'text', value: field.getText() || '' };
    }
    if (field instanceof PDFCheckBox) {
      return { name, kind: 'checkbox', value: field.isChecked() };
    }
    if (field instanceof PDFDropdown) {
      return {
        name,
        kind: 'dropdown',
        value: field.getSelected()[0] || '',
        options: field.getOptions(),
      };
    }
    if (field instanceof PDFOptionList) {
      return {
        name,
        kind: 'dropdown',
        value: field.getSelected()[0] || '',
        options: field.getOptions(),
      };
    }
    if (field instanceof PDFRadioGroup) {
      return {
        name,
        kind: 'radio',
        value: field.getSelected() || '',
        options: field.getOptions(),
      };
    }
    return { name, kind: 'unknown', value: '' };
  });
}

export async function fillPdfFormFields(
  buffer: ArrayBuffer,
  values: Record<string, string | boolean>,
  flatten: boolean
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const form = doc.getForm();

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const val = values[name];

    if (field instanceof PDFTextField) {
      field.setText(sanitizeWinAnsi(String(val ?? '')));
    } else if (field instanceof PDFCheckBox) {
      if (val) field.check();
      else field.uncheck();
    } else if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      if (typeof val === 'string' && val) field.select(val);
    } else if (field instanceof PDFRadioGroup) {
      if (typeof val === 'string' && val) field.select(val);
    }
  }

  if (flatten) {
    form.flatten();
  }

  return await doc.save();
}

// 26. DESBLOQUEAR PDF (SOMENTE COM AUTORIZAÇÃO EXPRESSA E SENHA VÁLIDA QUANDO CRIPTOGRAFADO)
export async function unlockPdfWithPassword(
  buffer: ArrayBuffer,
  password?: string,
  authorized = false
): Promise<Uint8Array> {
  if (!authorized) {
    throw new Error(
      'Confirme que possui autorização legítima do titular para desbloquear este documento.'
    );
  }

  try {
    const srcDoc = await PDFDocument.load(buffer, { ignoreEncryption: false });
    const cleanDoc = await PDFDocument.create();
    const pages = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    pages.forEach((p) => cleanDoc.addPage(p));
    return await cleanDoc.save();
  } catch {
    const pwd = (password || '').trim();
    if (!pwd) {
      throw new Error(
        'Este documento possui proteção criptográfica. Informe a senha autorizada do arquivo; não é possível contornar proteções sem a senha.'
      );
    }

    if (typeof document === 'undefined') {
      // Validate password cryptographically even without browser Canvas
      const safeData = new Uint8Array(buffer.slice(0));
      try {
        await pdfjsLib.getDocument({
          data: safeData,
          password: pwd,
        }).promise;
      } catch (pwdErr: any) {
        if (pwdErr?.name === 'PasswordException') {
          throw new Error('Senha incorreta ou não autorizada para este PDF.');
        }
        throw pwdErr;
      }
      throw new Error('Ambiente visual do navegador necessário para reconstrução das páginas.');
    }

    // Decrypt legitimately via pdfjs-dist using the authorized password and rebuild clean unencrypted PDF
    const safeData = new Uint8Array(buffer.slice(0));
    let pdf: any;
    try {
      pdf = await pdfjsLib.getDocument({
        data: safeData,
        password: pwd,
        cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
        cMapPacked: true,
      }).promise;
    } catch (pwdErr: any) {
      if (pwdErr?.name === 'PasswordException') {
        throw new Error('Senha incorreta. Não foi possível desbloquear este PDF.');
      }
      throw pwdErr;
    }

    const outDoc = await PDFDocument.create();
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const origVp = page.getViewport({ scale: 1.0 });
      const vp = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      const blob = await new Promise<Blob>((r) =>
        canvas.toBlob((b) => r(b || new Blob()), 'image/jpeg', 0.92)
      );
      const img = await outDoc.embedJpg(await blob.arrayBuffer());
      const newPage = outDoc.addPage([origVp.width, origVp.height]);
      newPage.drawImage(img, { x: 0, y: 0, width: origVp.width, height: origVp.height });
    }
    return await outDoc.save();
  }
}

// 27. PROTEGER PDF COM SENHA (CRIPTOGRAFIA RC4 128-BIT REAL)
export async function protectPdfWithPassword(
  buffer: ArrayBuffer,
  userPassword: string,
  ownerPassword?: string
): Promise<Uint8Array> {
  if (!userPassword.trim()) {
    throw new Error('Digite uma senha válida para proteger o PDF.');
  }

  // Re-save cleanly without object streams or prior /Encrypt dictionary so RC4 encryption succeeds reliably
  const cleanDoc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const freshDoc = await PDFDocument.create();
  const copied = await freshDoc.copyPages(cleanDoc, cleanDoc.getPageIndices());
  copied.forEach((p) => freshDoc.addPage(p));
  const cleanBytes = await freshDoc.save({ useObjectStreams: false });

  return await encryptPDF(cleanBytes, userPassword.trim(), {
    ownerPassword: ownerPassword?.trim() || `${userPassword.trim()}_owner`,
    allowPrinting: true,
    allowModifying: false,
    allowCopying: false,
    allowAnnotating: false,
    allowFillingForms: false,
    allowExtraction: false,
    allowAssembly: false,
    allowHighQualityPrint: true,
  });
}

// 28. ASSINAR PDF
export async function addSignatureToPdf(
  buffer: ArrayBuffer,
  signaturePngBuffer: ArrayBuffer,
  pageNumber: number,
  xPct: number,
  yPct: number,
  widthMm = 50,
  heightMm = 25
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = doc.getPages();
  const pageIdx = Math.max(0, Math.min(pages.length - 1, pageNumber - 1));
  const page = pages[pageIdx];

  const sigImage = await doc.embedPng(signaturePngBuffer);
  const { width, height } = page.getSize();

  const sigWidthPt = mmToPt(widthMm);
  const sigHeightPt = mmToPt(heightMm);

  const x = Math.max(0, Math.min(width - sigWidthPt, (xPct / 100) * (width - sigWidthPt)));
  const y = Math.max(0, Math.min(height - sigHeightPt, height - (yPct / 100) * height - sigHeightPt / 2));

  page.drawImage(sigImage, {
    x,
    y,
    width: sigWidthPt,
    height: sigHeightPt,
  });

  return await doc.save();
}

// 29. OCULTAR / TARJAR ÁREAS DO PDF (BLACKOUT + MODO IRREVERSÍVEL POR RASTERIZAÇÃO)
export interface RedactionRect {
  pageNumber: number; // 1-indexed
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
}

export async function redactPdfAreas(
  buffer: ArrayBuffer,
  rects: RedactionRect[],
  flattenIrreversible = true
): Promise<Uint8Array> {
  if (rects.length === 0) {
    throw new Error('Defina pelo menos uma área de tarja antes de aplicar.');
  }

  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const pages = doc.getPages();

  for (const r of rects) {
    const pageIdx = Math.max(0, Math.min(pages.length - 1, r.pageNumber - 1));
    const page = pages[pageIdx];
    const { width, height } = page.getSize();
    const drawX = (r.xPct / 100) * width;
    const drawW = (r.widthPct / 100) * width;
    const drawH = (r.heightPct / 100) * height;
    const drawY = height - (r.yPct / 100) * height - drawH;

    page.drawRectangle({
      x: drawX,
      y: drawY,
      width: drawW,
      height: drawH,
      color: rgb(0, 0, 0),
    });
  }

  const withRectsBytes = await doc.save();

  if (flattenIrreversible && typeof document !== 'undefined') {
    // Rasterize so the underlying text layer behind the blackout boxes is permanently erased
    const ab = withRectsBytes.buffer.slice(
      withRectsBytes.byteOffset,
      withRectsBytes.byteOffset + withRectsBytes.byteLength
    ) as ArrayBuffer;
    return await rasterizePdfToCompressedPdf(ab, 2.0, 0.92);
  }

  return withRectsBytes;
}

// Legacy alias kept for backwards compatibility
export async function redactPdfArea(
  buffer: ArrayBuffer,
  pageNumber: number,
  xPct: number,
  yPct: number,
  widthPct: number,
  heightPct: number
): Promise<Uint8Array> {
  return redactPdfAreas(buffer, [{ pageNumber, xPct, yPct, widthPct, heightPct }], true);
}

// 15. PDF PARA JPG (COM CONFIGURAÇÃO DE DPI)
export async function convertPdfPagesToJpg(
  buffer: ArrayBuffer,
  dpi: 150 | 200 | 300 = 300
): Promise<{ pageNum: number; dataUrl: string; blob: Blob; fileName: string }[]> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const scaleFactor = dpi / 72;
  const results: { pageNum: number; dataUrl: string; blob: Blob; fileName: string }[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: Math.min(scaleFactor, 4.2) });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b || new Blob()), 'image/jpeg', 0.93)
    );
    const dataUrl = canvas.toDataURL('image/jpeg', 0.93);

    results.push({
      pageNum: i,
      dataUrl,
      blob,
      fileName: `pagina_${String(i).padStart(3, '0')}_${dpi}dpi.jpg`,
    });
  }

  return results;
}

// 9. EXTRAIR TEXTO + OCR (TESSERACT FALLBACK AUTOMÁTICO PARA PDFs ESCANEADOS)
export async function extractTextFromPdf(buffer: ArrayBuffer): Promise<string> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const fullText: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageStr = textContent.items
      .map((item: any) => item.str || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (pageStr) {
      fullText.push(`--- Página ${i} ---\n${pageStr}`);
    }
  }

  return fullText.join('\n\n');
}

export async function runOcrOnPdf(
  buffer: ArrayBuffer,
  onProgress?: (msg: string) => void
): Promise<{ text: string; ocrPagesCount: number; totalPages: number }> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const totalPages = pdf.numPages;
  const pageTexts: string[] = [];
  let ocrPagesCount = 0;

  for (let i = 1; i <= totalPages; i++) {
    onProgress?.(`Analisando página ${i} de ${totalPages}...`);
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const embeddedText = textContent.items
      .map((item: any) => item.str || '')
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (embeddedText.length >= 20) {
      pageTexts.push(`--- Página ${i} (Texto Vetorial) ---\n${embeddedText}`);
      continue;
    }

    // Scanned / Image-only page -> run Tesseract OCR
    ocrPagesCount++;
    onProgress?.(`Executando OCR óptico na página ${i} de ${totalPages}...`);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;

      try {
        const res = await Tesseract.recognize(canvas, 'por+eng');
        const ocrStr = (res?.data?.text || '').trim();
        pageTexts.push(
          `--- Página ${i} (OCR Reconhecido) ---\n${ocrStr || '[Nenhum caractere reconhecido nesta imagem]'}`
        );
      } catch {
        const res = await Tesseract.recognize(canvas, 'eng');
        const ocrStr = (res?.data?.text || '').trim();
        pageTexts.push(
          `--- Página ${i} (OCR Reconhecido) ---\n${ocrStr || '[Nenhum caractere reconhecido nesta imagem]'}`
        );
      }
    }
  }

  return {
    text: pageTexts.join('\n\n'),
    ocrPagesCount,
    totalPages,
  };
}

// 19. CONVERTER PARA PDF/A (EMBEDDING XMP PDF/A-1B CATALOG METADATA + NO OBJECT STREAMS)
export async function convertToPdfA(buffer: ArrayBuffer): Promise<Uint8Array> {
  const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
  const title = doc.getTitle() || 'Documento Arquivistico STALO';
  const nowIso = new Date().toISOString();

  doc.setTitle(title);
  doc.setProducer('STALO PDF/A-1b Engine');
  doc.setCreator('STALO Prepress Suite');
  doc.setModificationDate(new Date());

  const xmpXml = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
      <pdfaid:part>1</pdfaid:part>
      <pdfaid:conformance>B</pdfaid:conformance>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${title.replace(/[<>&]/g, '')}</rdf:li></rdf:Alt></dc:title>
    </rdf:Description>
    <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
      <xmp:CreatorTool>STALO Prepress Suite</xmp:CreatorTool>
      <xmp:ModifyDate>${nowIso}</xmp:ModifyDate>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

  const metadataStream = doc.context.stream(xmpXml, {
    Type: 'Metadata',
    Subtype: 'XML',
  });
  const metadataRef = doc.context.register(metadataStream);
  doc.catalog.set(PDFName.of('Metadata'), metadataRef);

  return await doc.save({
    useObjectStreams: false,
    addDefaultPage: false,
  });
}

// 14. CONVERTER HTML OU TEXTO FORMATADO PARA PDF (COM SUPORTE A TÍTULOS, LISTAS E TABELAS)
export async function convertHtmlOrTextToPdf(
  title: string,
  content: string
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontTitle = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontBody = await doc.embedFont(StandardFonts.Helvetica);

  const pageW = 595.28;
  const pageH = 841.89;
  const margin = mmToPt(15);
  const usableW = pageW - margin * 2;

  let page = doc.addPage([pageW, pageH]);
  let currentY = pageH - margin;

  const ensureSpace = (needed: number) => {
    if (currentY - needed < margin) {
      page = doc.addPage([pageW, pageH]);
      currentY = pageH - margin;
    }
  };

  if (title.trim()) {
    page.drawText(sanitizeWinAnsi(title), {
      x: margin,
      y: currentY - 18,
      size: 16,
      font: fontTitle,
      color: rgb(0.04, 0.1, 0.2),
    });
    currentY -= 38;
  }

  // Tokenize block tags while preserving hierarchy
  const cleaned = content
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<h1[^>]*>/gi, '\n#H1# ')
    .replace(/<h2[^>]*>/gi, '\n#H2# ')
    .replace(/<h3[^>]*>/gi, '\n#H3# ')
    .replace(/<li[^>]*>/gi, '\n* ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<\/(td|th)>/gi, '  |  ')
    .replace(/<[^>]+>/g, '');

  const lines = cleaned.split(/\r?\n/);

  for (const rawLine of lines) {
    const trimmed = sanitizeWinAnsi(rawLine).trim();
    if (!trimmed) {
      currentY -= 8;
      continue;
    }

    let font = fontBody;
    let fontSize = 10;
    let color = rgb(0.18, 0.2, 0.24);
    let lineText = trimmed;

    if (trimmed.startsWith('#H1# ')) {
      font = fontTitle;
      fontSize = 15;
      color = rgb(0.03, 0.12, 0.32);
      lineText = trimmed.slice(5);
      currentY -= 4;
    } else if (trimmed.startsWith('#H2# ')) {
      font = fontTitle;
      fontSize = 13;
      color = rgb(0.06, 0.18, 0.42);
      lineText = trimmed.slice(5);
      currentY -= 3;
    } else if (trimmed.startsWith('#H3# ')) {
      font = fontTitle;
      fontSize = 11.5;
      color = rgb(0.1, 0.22, 0.45);
      lineText = trimmed.slice(5);
    }

    const words = lineText.split(/\s+/);
    let currentLine = '';

    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (font.widthOfTextAtSize(testLine, fontSize) > usableW && currentLine) {
        ensureSpace(fontSize + 6);
        page.drawText(currentLine, {
          x: margin,
          y: currentY - fontSize,
          size: fontSize,
          font,
          color,
        });
        currentY -= fontSize + 5;
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }

    if (currentLine) {
      ensureSpace(fontSize + 6);
      page.drawText(currentLine, {
        x: margin,
        y: currentY - fontSize,
        size: fontSize,
        font,
        color,
      });
      currentY -= fontSize + 6;
    }
  }

  return await doc.save();
}

// 30. COMPARAR DOIS PDFs (DIFERENÇA VISUAL PIXEL A PIXEL + DIFF TEXTUAL PÁGINA A PÁGINA)
export interface PdfPageComparisonResult {
  pageNumber: number;
  diffPercent: number;
  leftDataUrl?: string;
  rightDataUrl?: string;
  diffDataUrl?: string;
  textChanges: string;
}

export async function comparePdfs(
  bufferA: ArrayBuffer,
  bufferB: ArrayBuffer
): Promise<{
  totalPagesA: number;
  totalPagesB: number;
  pages: PdfPageComparisonResult[];
  summaryText: string;
}> {
  const pdfA = await pdfjsLib.getDocument({
    data: new Uint8Array(bufferA.slice(0)),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const pdfB = await pdfjsLib.getDocument({
    data: new Uint8Array(bufferB.slice(0)),
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const totalPagesA = pdfA.numPages;
  const totalPagesB = pdfB.numPages;
  const maxPages = Math.min(8, Math.max(totalPagesA, totalPagesB));
  const pages: PdfPageComparisonResult[] = [];
  const textReport: string[] = [
    `Comparação: Documento A (${totalPagesA} pág.) vs Documento B (${totalPagesB} pág.)`,
  ];

  const renderCanvas = async (pdf: pdfjsLib.PDFDocumentProxy, pageNum: number) => {
    const page = await pdf.getPage(pageNum);
    const unscaled = page.getViewport({ scale: 1.0 });
    const scale = Math.min(600 / unscaled.width, 1.5);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }
    const tc = await page.getTextContent();
    const text = tc.items.map((it: any) => it.str || '').join(' ').replace(/\s+/g, ' ').trim();
    return { canvas, ctx, text };
  };

  for (let p = 1; p <= maxPages; p++) {
    const hasA = p <= totalPagesA;
    const hasB = p <= totalPagesB;

    if (!hasA || !hasB) {
      const side = hasA ? await renderCanvas(pdfA, p) : await renderCanvas(pdfB, p);
      const msg = !hasA ? `Página ${p} existe apenas no Documento B.` : `Página ${p} existe apenas no Documento A.`;
      textReport.push(`• Pág ${p}: ${msg}`);
      pages.push({
        pageNumber: p,
        diffPercent: 100,
        leftDataUrl: hasA ? side.canvas.toDataURL('image/jpeg', 0.85) : undefined,
        rightDataUrl: hasB ? side.canvas.toDataURL('image/jpeg', 0.85) : undefined,
        textChanges: msg,
      });
      continue;
    }

    const resA = await renderCanvas(pdfA, p);
    const resB = await renderCanvas(pdfB, p);

    const w = Math.max(resA.canvas.width, resB.canvas.width);
    const h = Math.max(resA.canvas.height, resB.canvas.height);

    const diffCanvas = document.createElement('canvas');
    diffCanvas.width = w;
    diffCanvas.height = h;
    const diffCtx = diffCanvas.getContext('2d');

    let changedPixels = 0;
    const totalPixels = w * h;

    if (resA.ctx && resB.ctx && diffCtx) {
      const dataA = resA.ctx.getImageData(0, 0, resA.canvas.width, resA.canvas.height);
      const dataB = resB.ctx.getImageData(0, 0, resB.canvas.width, resB.canvas.height);
      const outImg = diffCtx.createImageData(w, h);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const outIdx = (y * w + x) * 4;
          const inA = x < resA.canvas.width && y < resA.canvas.height;
          const inB = x < resB.canvas.width && y < resB.canvas.height;
          const idxA = (y * resA.canvas.width + x) * 4;
          const idxB = (y * resB.canvas.width + x) * 4;

          const rA = inA ? dataA.data[idxA] : 255;
          const gA = inA ? dataA.data[idxA + 1] : 255;
          const bA = inA ? dataA.data[idxA + 2] : 255;
          const rB = inB ? dataB.data[idxB] : 255;
          const gB = inB ? dataB.data[idxB + 1] : 255;
          const bB = inB ? dataB.data[idxB + 2] : 255;

          const delta = Math.abs(rA - rB) + Math.abs(gA - gB) + Math.abs(bA - bB);
          if (delta > 45) {
            changedPixels++;
            outImg.data[outIdx] = 244;
            outImg.data[outIdx + 1] = 63;
            outImg.data[outIdx + 2] = 94;
            outImg.data[outIdx + 3] = 255;
          } else {
            // Desaturate matching background
            const lum = Math.round(0.299 * rB + 0.587 * gB + 0.114 * bB);
            outImg.data[outIdx] = Math.min(255, lum + 35);
            outImg.data[outIdx + 1] = Math.min(255, lum + 35);
            outImg.data[outIdx + 2] = Math.min(255, lum + 35);
            outImg.data[outIdx + 3] = 255;
          }
        }
      }
      diffCtx.putImageData(outImg, 0, 0);
    }

    const diffPercent = Math.round((changedPixels / Math.max(1, totalPixels)) * 1000) / 10;
    const wordsA = resA.text.split(/\s+/).filter(Boolean);
    const wordsB = resB.text.split(/\s+/).filter(Boolean);
    const setA = new Set(wordsA);
    const setB = new Set(wordsB);
    const added = wordsB.filter((w) => !setA.has(w)).slice(0, 12);
    const removed = wordsA.filter((w) => !setB.has(w)).slice(0, 12);

    let textChanges = 'Texto idêntico entre os dois arquivos.';
    if (added.length > 0 || removed.length > 0) {
      const parts: string[] = [];
      if (added.length) parts.push(`+ Adicionado: "${added.join(' ')}"`);
      if (removed.length) parts.push(`- Removido: "${removed.join(' ')}"`);
      textChanges = parts.join(' | ');
    }

    textReport.push(`• Pág ${p}: ${diffPercent}% de pixels alterados. ${textChanges}`);

    pages.push({
      pageNumber: p,
      diffPercent,
      leftDataUrl: resA.canvas.toDataURL('image/jpeg', 0.85),
      rightDataUrl: resB.canvas.toDataURL('image/jpeg', 0.85),
      diffDataUrl: diffCanvas.toDataURL('image/jpeg', 0.85),
      textChanges,
    });
  }

  return {
    totalPagesA,
    totalPagesB,
    pages,
    summaryText: textReport.join('\n'),
  };
}

// 31-32. EXTRAÇÃO ESTRUTURADA EM MARKDOWN E RESUMO EXTRATIVO LOCAL
export async function extractStructuredMarkdownFromPdf(
  buffer: ArrayBuffer,
  docTitle: string
): Promise<string> {
  const safeData = new Uint8Array(buffer.slice(0));
  const pdf = await pdfjsLib.getDocument({
    data: safeData,
    cMapUrl: 'https://unpkg.com/pdfjs-dist@6.5.438/cmaps/',
    cMapPacked: true,
  }).promise;

  const mdLines: string[] = [`# ${docTitle}`, ''];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const linesMap = new Map<number, { x: number; h: number; str: string }[]>();

    for (const item of tc.items as any[]) {
      const s = item?.str ?? '';
      if (!s.trim()) continue;
      const x = Math.round(item.transform?.[4] ?? 0);
      const y = Math.round((item.transform?.[5] ?? 0) / 4) * 4;
      const h = Math.abs(item.transform?.[3] ?? item.height ?? 10);
      const list = linesMap.get(y) || [];
      list.push({ x, h, str: s });
      linesMap.set(y, list);
    }

    mdLines.push(`<!-- Página ${p} -->`);
    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const heights = Array.from(linesMap.values())
      .flat()
      .map((i) => i.h)
      .filter((h) => h > 0);
    const medianH = heights.length
      ? heights.sort((a, b) => a - b)[Math.floor(heights.length / 2)]
      : 10;

    for (const yKey of sortedYs) {
      const items = (linesMap.get(yKey) || []).sort((a, b) => a.x - b.x);
      const avgH = items.reduce((s, it) => s + it.h, 0) / items.length;
      const lineText = items.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
      if (!lineText) continue;

      if (avgH >= medianH * 1.45 && lineText.length < 120) {
        mdLines.push(`## ${lineText}`, '');
      } else if (avgH >= medianH * 1.2 && lineText.length < 120) {
        mdLines.push(`### ${lineText}`, '');
      } else if (/^([•●▪\-*]\s+|\d+[.)]\s+)/.test(lineText)) {
        mdLines.push(`- ${lineText.replace(/^([•●▪\-*]\s+|\d+[.)]\s+)/, '')}`);
      } else {
        mdLines.push(lineText);
      }
    }
    mdLines.push('');
  }

  return mdLines.join('\n').trim();
}

export async function runPdfAiAssistant(params: {
  action: 'summarize' | 'markdown';
  buffer: ArrayBuffer;
  fileName: string;
  pageCount: number;
}): Promise<{ text: string; notice?: string }> {
  const { action, buffer, fileName, pageCount } = params;
  const rawText = await extractTextFromPdf(buffer);

  if (!rawText.trim()) {
    throw new Error(
      'Este PDF não possui camada de texto selecionável (provavelmente é escaneado). Execute primeiro a ferramenta "9. OCR PDF".'
    );
  }

  if (action === 'markdown') {
    const md = await extractStructuredMarkdownFromPdf(buffer, fileName.replace(/\.pdf$/i, ''));
    return {
      text: md,
      notice: 'Convertido localmente via analisador estrutural de tipografia e parágrafos.',
    };
  }

  const clean = rawText.replace(/---\s*Página\s*\d+\s*---/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const stopWords = new Set([
    'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas', 'um', 'uma', 'uns', 'umas',
    'o', 'a', 'os', 'as', 'e', 'ou', 'que', 'para', 'por', 'com', 'sem', 'como', 'mais', 'ao',
    'aos', 'se', 'não', 'nao', 'sua', 'seu', 'suas', 'seus', 'the', 'and', 'of', 'to', 'in', 'for',
  ]);
  const freq = new Map<string, number>();
  for (const w of words) {
    const norm = w.toLowerCase().replace(/[^a-záéíóúâêôãõç0-9]/gi, '');
    if (norm.length >= 4 && !stopWords.has(norm)) {
      freq.set(norm, (freq.get(norm) || 0) + 1);
    }
  }

  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([k]) => k);

  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 35 && s.length <= 360);

  const scored = sentences.map((s, idx) => {
    const tokens = s.toLowerCase().split(/\s+/);
    let score = 0;
    for (const tok of tokens) {
      const norm = tok.replace(/[^a-záéíóúâêôãõç0-9]/gi, '');
      score += freq.get(norm) || 0;
    }
    return { idx, s, score: score / Math.max(4, Math.sqrt(tokens.length)) };
  });

  const keySentences = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .sort((a, b) => a.idx - b.idx)
    .map((item) => item.s);

  const summary = [
    `# Resumo Extrativo Local — ${fileName}`,
    '',
    '> **Análise Extrativa Local:** Sentenças selecionadas estatisticamente por densidade de termos relevantes.',
    '',
    `- **Páginas analisadas:** ${pageCount}`,
    `- **Volume de texto:** ${words.length} palavras`,
    topKeywords.length > 0 ? `- **Termos mais frequentes:** ${topKeywords.join(', ')}` : '',
    '',
    '## Principais Frases Extraídas',
    ...(keySentences.length > 0
      ? keySentences.map((s) => `- ${s}`)
      : [`- ${clean.slice(0, 500)}`]),
    '',
    '## Amostra Inicial do Conteúdo',
    clean.slice(0, 1200) + (clean.length > 1200 ? '...' : ''),
  ]
    .filter(Boolean)
    .join('\n');

  return {
    text: summary,
    notice: 'Resumo extrativo gerado localmente por ranqueamento estatístico de frases.',
  };
}

// 34. FLUXOS DE TRABALHO PERSONALIZADOS (EXECUÇÃO SEQUENCIAL REAL DAS ETAPAS ESCOLHIDAS)
export type WorkflowStepId =
  | 'juntar'
  | 'rodar'
  | 'numerar_paginas'
  | 'marca_dagua'
  | 'recortar'
  | 'comprimir'
  | 'pdf_para_pdfa'
  | 'proteger';

export interface WorkflowPipelineOptions {
  rotateAngle?: 90 | 180 | 270;
  pageNumberFormat?: PageNumberConfig['format'];
  pageNumberPosition?: PageNumberConfig['position'];
  watermarkText?: string;
  cropMm?: { top: number; right: number; bottom: number; left: number };
  compressionLevel?: 'low' | 'recommended' | 'high';
  password?: string;
}

export async function executeWorkflowPipeline(
  buffers: ArrayBuffer[],
  steps: WorkflowStepId[],
  options: WorkflowPipelineOptions = {}
): Promise<{ bytes: Uint8Array; executedSteps: string[] }> {
  if (buffers.length === 0) {
    throw new Error('Carregue pelo menos 1 arquivo PDF para iniciar o fluxo.');
  }
  if (steps.length === 0) {
    throw new Error('Adicione pelo menos 1 etapa ao fluxo de trabalho.');
  }

  const toAb = (u8: Uint8Array): ArrayBuffer =>
    u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;

  let currentBytes: Uint8Array;
  const executedSteps: string[] = [];

  if (steps.includes('juntar') || buffers.length > 1) {
    currentBytes = await mergePdfBuffers(buffers);
    if (steps[0] === 'juntar') executedSteps.push('Juntar PDFs');
  } else {
    currentBytes = new Uint8Array(buffers[0].slice(0));
  }

  for (const step of steps) {
    const currentBuf = toAb(currentBytes);
    if (step === 'juntar') {
      if (!executedSteps.includes('Juntar PDFs')) executedSteps.push('Juntar PDFs');
    } else if (step === 'rodar') {
      currentBytes = await rotatePdf(currentBuf, options.rotateAngle || 90, 'all');
      executedSteps.push(`Rodar ${options.rotateAngle || 90}°`);
    } else if (step === 'numerar_paginas') {
      currentBytes = await addPageNumbersToPdf(currentBuf, {
        format: options.pageNumberFormat || '1 / n',
        position: options.pageNumberPosition || 'bottom-center',
        fontSize: 10,
        marginMm: 10,
        startPage: 1,
        firstNumber: 1,
      });
      executedSteps.push('Numerar Páginas');
    } else if (step === 'marca_dagua') {
      currentBytes = await addWatermarkToPdf(currentBuf, {
        type: 'text',
        text: options.watermarkText || 'STALO',
        opacity: 0.2,
        fontSize: 40,
        rotationAngle: 45,
      });
      executedSteps.push(`Marca d'água (${options.watermarkText || 'STALO'})`);
    } else if (step === 'recortar') {
      currentBytes = await cropPdf(
        currentBuf,
        options.cropMm || { top: 5, right: 5, bottom: 5, left: 5 }
      );
      executedSteps.push('Recortar Margens');
    } else if (step === 'comprimir') {
      const comp = await compressPdf(currentBuf, options.compressionLevel || 'recommended');
      currentBytes = comp.bytes;
      executedSteps.push(`Comprimir (-${comp.ratioPercent}%)`);
    } else if (step === 'pdf_para_pdfa') {
      currentBytes = await convertToPdfA(currentBuf);
      executedSteps.push('Padronizar PDF/A');
    } else if (step === 'proteger') {
      if (!options.password?.trim()) {
        throw new Error('Etapa "Proteger PDF" exige uma senha configurada nas opções do fluxo.');
      }
      currentBytes = await protectPdfWithPassword(currentBuf, options.password);
      executedSteps.push('Proteger com Senha');
    }
  }

  return { bytes: currentBytes, executedSteps };
}
