import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';

export interface ZipInputEntry {
  name: string;
  data: ArrayBuffer | Uint8Array;
}

export interface ZipInspectedEntry {
  name: string;
  dir: boolean;
  uncompressedSize: number;
  compressedSize: number;
  dateIso: string;
  extractBytes: () => Promise<Uint8Array>;
}

export interface BatchRenameOptions {
  prefix: string;
  suffix: string;
  findText: string;
  replaceText: string;
  caseMode: 'original' | 'lower' | 'upper' | 'kebab';
  numbering: boolean;
  startIndex: number;
  padDigits: number;
}

export interface RenamedFilePlanItem {
  originalName: string;
  newName: string;
}

export type CompatibleTargetFormat = 'csv' | 'json' | 'xlsx' | 'html' | 'txt';

export interface FileConversionOutput {
  blob: Blob;
  outputFileName: string;
  mimeType: string;
  summary: string;
}

export async function buildZipArchive(
  entries: ZipInputEntry[],
  compressionLevel = 6
): Promise<Uint8Array> {
  if (entries.length === 0) {
    throw new Error('Adicione ao menos um arquivo para compactar.');
  }
  const zip = new JSZip();
  const level = Math.max(0, Math.min(9, Math.round(compressionLevel)));

  const usedNames = new Set<string>();
  for (const entry of entries) {
    let targetName = entry.name.trim() || 'arquivo';
    if (usedNames.has(targetName)) {
      const dotIdx = targetName.lastIndexOf('.');
      const stem = dotIdx > 0 ? targetName.slice(0, dotIdx) : targetName;
      const ext = dotIdx > 0 ? targetName.slice(dotIdx) : '';
      let counter = 2;
      while (usedNames.has(`${stem}_${counter}${ext}`)) counter++;
      targetName = `${stem}_${counter}${ext}`;
    }
    usedNames.add(targetName);
    zip.file(targetName, entry.data);
  }

  return zip.generateAsync({
    type: 'uint8array',
    compression: level === 0 ? 'STORE' : 'DEFLATE',
    compressionOptions: { level },
  });
}

export async function inspectZipArchive(
  buffer: ArrayBuffer
): Promise<ZipInspectedEntry[]> {
  const zip = await JSZip.loadAsync(buffer);
  const result: ZipInspectedEntry[] = [];

  zip.forEach((relativePath, fileObj) => {
    const internalData = (fileObj as unknown as { _data?: { uncompressedSize?: number; compressedSize?: number } })._data;
    result.push({
      name: relativePath,
      dir: fileObj.dir,
      uncompressedSize: internalData?.uncompressedSize ?? 0,
      compressedSize: internalData?.compressedSize ?? 0,
      dateIso: fileObj.date ? fileObj.date.toISOString() : new Date().toISOString(),
      extractBytes: async () => fileObj.async('uint8array'),
    });
  });

  return result;
}

export function batchRenamePlan(
  originalNames: string[],
  options: BatchRenameOptions
): RenamedFilePlanItem[] {
  const used = new Set<string>();

  return originalNames.map((orig, idx) => {
    const dotIdx = orig.lastIndexOf('.');
    const hasExt = dotIdx > 0 && dotIdx < orig.length - 1;
    let stem = hasExt ? orig.slice(0, dotIdx) : orig;
    const ext = hasExt ? orig.slice(dotIdx) : '';

    if (options.findText) {
      stem = stem.split(options.findText).join(options.replaceText);
    }

    if (options.caseMode === 'lower') {
      stem = stem.toLowerCase();
    } else if (options.caseMode === 'upper') {
      stem = stem.toUpperCase();
    } else if (options.caseMode === 'kebab') {
      stem = stem
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    }

    const seqStr = options.numbering
      ? `_${String(options.startIndex + idx).padStart(Math.max(1, options.padDigits), '0')}`
      : '';

    const safeStem = `${options.prefix}${stem}${options.suffix}${seqStr}` || `arquivo_${idx + 1}`;
    let candidate = `${safeStem}${ext}`;

    if (used.has(candidate)) {
      let c = 2;
      while (used.has(`${safeStem}_${c}${ext}`)) c++;
      candidate = `${safeStem}_${c}${ext}`;
    }
    used.add(candidate);
    return { originalName: orig, newName: candidate };
  });
}

export function parseCsvText(csvText: string): Array<Record<string, unknown>> {
  const wb = XLSX.read(csvText, { type: 'string' });
  const firstSheet = wb.Sheets[wb.SheetNames[0]];
  if (!firstSheet) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
}

export function rowsToCsvText(rows: Array<Record<string, unknown>>): string {
  if (rows.length === 0) return '';
  const ws = XLSX.utils.json_to_sheet(rows);
  return XLSX.utils.sheet_to_csv(ws);
}

export function getSupportedTargetsForFileName(fileName: string): CompatibleTargetFormat[] {
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (ext === 'csv') return ['json', 'xlsx', 'html'];
  if (ext === 'json') return ['csv', 'xlsx', 'html', 'txt'];
  if (ext === 'xlsx' || ext === 'xls') return ['csv', 'json', 'html'];
  if (ext === 'docx') return ['html', 'txt'];
  if (ext === 'txt' || ext === 'md') return ['html'];
  return [];
}

export async function convertCompatibleFile(
  buffer: ArrayBuffer,
  sourceName: string,
  targetFormat: CompatibleTargetFormat
): Promise<FileConversionOutput> {
  const ext = (sourceName.split('.').pop() || '').toLowerCase();
  const baseName = sourceName.replace(/\.[^.]+$/, '') || 'arquivo';
  const decoder = new TextDecoder('utf-8');

  if (ext === 'csv') {
    const csvText = decoder.decode(buffer);
    const rows = parseCsvText(csvText);
    if (targetFormat === 'json') {
      const content = JSON.stringify(rows, null, 2);
      return {
        blob: new Blob([content], { type: 'application/json;charset=utf-8' }),
        outputFileName: `${baseName}.json`,
        mimeType: 'application/json',
        summary: `${rows.length} registros convertidos de CSV para JSON.`,
      };
    }
    if (targetFormat === 'xlsx') {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'Dados');
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
      return {
        blob: new Blob([out], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        outputFileName: `${baseName}.xlsx`,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        summary: `Planilha XLSX gerada com ${rows.length} linhas.`,
      };
    }
    if (targetFormat === 'html') {
      const ws = XLSX.utils.json_to_sheet(rows);
      const htmlTable = XLSX.utils.sheet_to_html(ws);
      return {
        blob: new Blob([htmlTable], { type: 'text/html;charset=utf-8' }),
        outputFileName: `${baseName}.html`,
        mimeType: 'text/html',
        summary: `Tabela HTML gerada com ${rows.length} registros.`,
      };
    }
  }

  if (ext === 'json') {
    const raw = decoder.decode(buffer);
    const parsed = JSON.parse(raw) as unknown;
    const rows: Array<Record<string, unknown>> = Array.isArray(parsed)
      ? parsed.map((item) =>
          typeof item === 'object' && item !== null
            ? (item as Record<string, unknown>)
            : { valor: item }
        )
      : [
          typeof parsed === 'object' && parsed !== null
            ? (parsed as Record<string, unknown>)
            : { valor: parsed },
        ];

    if (targetFormat === 'csv') {
      const csv = rowsToCsvText(rows);
      return {
        blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        outputFileName: `${baseName}.csv`,
        mimeType: 'text/csv',
        summary: `${rows.length} registros exportados para CSV.`,
      };
    }
    if (targetFormat === 'xlsx') {
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, 'JSON');
      const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
      return {
        blob: new Blob([out], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
        outputFileName: `${baseName}.xlsx`,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        summary: `Planilha XLSX gerada a partir do JSON (${rows.length} linhas).`,
      };
    }
    if (targetFormat === 'html') {
      const ws = XLSX.utils.json_to_sheet(rows);
      const html = XLSX.utils.sheet_to_html(ws);
      return {
        blob: new Blob([html], { type: 'text/html;charset=utf-8' }),
        outputFileName: `${baseName}.html`,
        mimeType: 'text/html',
        summary: `Tabela HTML gerada a partir do JSON.`,
      };
    }
    if (targetFormat === 'txt') {
      const txt = JSON.stringify(parsed, null, 2);
      return {
        blob: new Blob([txt], { type: 'text/plain;charset=utf-8' }),
        outputFileName: `${baseName}.txt`,
        mimeType: 'text/plain',
        summary: `JSON formatado salvo como texto TXT.`,
      };
    }
  }

  if (ext === 'xlsx' || ext === 'xls') {
    const wb = XLSX.read(buffer, { type: 'array' });
    const firstSheetName = wb.SheetNames[0];
    const ws = wb.Sheets[firstSheetName];
    if (!ws) throw new Error('Planilha sem abas válidas.');

    if (targetFormat === 'csv') {
      const csv = XLSX.utils.sheet_to_csv(ws);
      return {
        blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
        outputFileName: `${baseName}.csv`,
        mimeType: 'text/csv',
        summary: `Aba "${firstSheetName}" convertida para CSV.`,
      };
    }
    if (targetFormat === 'json') {
      const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
      const json = JSON.stringify(rows, null, 2);
      return {
        blob: new Blob([json], { type: 'application/json;charset=utf-8' }),
        outputFileName: `${baseName}.json`,
        mimeType: 'application/json',
        summary: `${rows.length} linhas da aba "${firstSheetName}" convertidas para JSON.`,
      };
    }
    if (targetFormat === 'html') {
      const html = XLSX.utils.sheet_to_html(ws);
      return {
        blob: new Blob([html], { type: 'text/html;charset=utf-8' }),
        outputFileName: `${baseName}.html`,
        mimeType: 'text/html',
        summary: `Tabela HTML gerada da aba "${firstSheetName}".`,
      };
    }
  }

  if (ext === 'docx') {
    if (targetFormat === 'html') {
      const res = await mammoth.convertToHtml({ arrayBuffer: buffer });
      const docHtml = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${baseName}</title></head><body>${res.value}</body></html>`;
      return {
        blob: new Blob([docHtml], { type: 'text/html;charset=utf-8' }),
        outputFileName: `${baseName}.html`,
        mimeType: 'text/html',
        summary: `Documento DOCX convertido localmente para HTML.`,
      };
    }
    if (targetFormat === 'txt') {
      const res = await mammoth.extractRawText({ arrayBuffer: buffer });
      return {
        blob: new Blob([res.value], { type: 'text/plain;charset=utf-8' }),
        outputFileName: `${baseName}.txt`,
        mimeType: 'text/plain',
        summary: `Texto bruto extraído do arquivo DOCX.`,
      };
    }
  }

  if ((ext === 'txt' || ext === 'md') && targetFormat === 'html') {
    const raw = decoder.decode(buffer);
    const escaped = raw
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${baseName}</title><style>body{font-family:system-ui,sans-serif;max-width:780px;margin:2rem auto;line-height:1.6;padding:0 1rem;white-space:pre-wrap;}</style></head><body>${escaped}</body></html>`;
    return {
      blob: new Blob([html], { type: 'text/html;charset=utf-8' }),
      outputFileName: `${baseName}.html`,
      mimeType: 'text/html',
      summary: `Arquivo de texto encapsulado em página HTML.`,
    };
  }

  throw new Error(
    `Conversão de .${ext || '?'} para .${targetFormat} não é suportada localmente pelas bibliotecas instaladas.`
  );
}
