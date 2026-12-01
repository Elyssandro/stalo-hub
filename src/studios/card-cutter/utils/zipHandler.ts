import JSZip from 'jszip';
import { CardItem } from '../types/card';
import {
  createThumbnail,
  detectCardCategory,
  detectCardOrientation,
} from './imageProcessing';
import { extractCardsFromPdf } from './pdfExtractor';

export type ProgressCallback = (current: number, total: number, message: string) => void;

const VALID_IMAGE_EXTENSIONS = /\.(png|jpe?g|webp)$/i;
const VALID_FILE_EXTENSIONS = /\.(png|jpe?g|webp|pdf)$/i;

function naturalSort(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Extracts all valid image and PDF files from a ZIP archive
 */
export async function extractCardsFromZip(
  zipFile: File | Blob,
  onProgress?: ProgressCallback
): Promise<CardItem[]> {
  onProgress?.(0, 100, 'Lendo arquivo ZIP...');
  const zip = new JSZip();
  const unzipped = await zip.loadAsync(zipFile);

  const fileEntries: { name: string; zipObject: JSZip.JSZipObject }[] = [];

  unzipped.forEach((relativePath, zipEntry) => {
    if (zipEntry.dir) return;
    if (relativePath.includes('__MACOSX') || relativePath.startsWith('.') || relativePath.includes('/.')) {
      return;
    }
    if (VALID_FILE_EXTENSIONS.test(relativePath)) {
      fileEntries.push({ name: relativePath, zipObject: zipEntry });
    }
  });

  // Natural sort by file name/path
  fileEntries.sort((a, b) => naturalSort(a.name, b.name));

  const total = fileEntries.length;
  if (total === 0) {
    throw new Error('Nenhum arquivo compatível encontrado no ZIP. Formatos suportados: PNG, JPG, JPEG, WEBP, PDF.');
  }

  const cards: CardItem[] = [];

  for (let i = 0; i < total; i++) {
    const entry = fileEntries[i];
    const cleanFileName = entry.name.split('/').pop() || entry.name;
    onProgress?.(i + 1, total, `Extraindo ${cleanFileName} (${i + 1} de ${total})...`);

    if (i % 2 === 0) {
      await new Promise((r) => setTimeout(r, 0));
    }

    const blob = await entry.zipObject.async('blob');

    if (cleanFileName.toLowerCase().endsWith('.pdf')) {
      const pdfCards = await extractCardsFromPdf(blob, cleanFileName, (curr, tot, msg) => {
        onProgress?.(i + 1, total, `[PDF: ${cleanFileName}] ${msg}`);
      });
      cards.push(...pdfCards);
    } else {
      const mimeType = cleanFileName.endsWith('.png')
        ? 'image/png'
        : cleanFileName.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
      const typedBlob = new Blob([blob], { type: mimeType });

      const originalUrl = URL.createObjectURL(typedBlob);
      const { thumbnailUrl, width, height } = await createThumbnail(typedBlob);
      const orientation = detectCardOrientation(width, height);
      const category = detectCardCategory(cleanFileName);

      cards.push({
        id: 'card_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9),
        name: cleanFileName.replace(/\.[^/.]+$/, ''),
        category,
        fileBlob: typedBlob,
        originalUrl,
        thumbnailUrl,
        originalWidth: width,
        originalHeight: height,
        cropBox: { x: 0, y: 0, width: 1, height: 1 },
        cropMode: 'none',
        rotation: 0,
        quantity: 1,
        detectedOrientation: orientation,
        createdAt: Date.now() + i,
      });
    }
  }

  return cards;
}

/**
 * Processes a list of File objects (from regular multi-upload, drag & drop, folder upload, or PDF)
 */
export async function processImageFiles(
  files: File[],
  onProgress?: ProgressCallback
): Promise<CardItem[]> {
  const supportedFiles = files
    .filter((f) => VALID_FILE_EXTENSIONS.test(f.name) && !f.name.startsWith('.'))
    .sort((a, b) => naturalSort(a.name, b.name));

  const total = supportedFiles.length;
  if (total === 0) {
    throw new Error('Nenhum arquivo válido encontrado. Formatos suportados: PDF, PNG, JPG, JPEG, WEBP.');
  }

  const cards: CardItem[] = [];

  for (let i = 0; i < total; i++) {
    const file = supportedFiles[i];

    if (file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf') {
      onProgress?.(i + 1, total, `Processando páginas do PDF ${file.name}...`);
      const pdfCards = await extractCardsFromPdf(file, file.name, (curr, tot, msg) => {
        onProgress?.(i + 1, total, msg);
      });
      cards.push(...pdfCards);
    } else {
      onProgress?.(i + 1, total, `Processando ${file.name} (${i + 1} de ${total})...`);

      if (i % 2 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }

      const originalUrl = URL.createObjectURL(file);
      const { thumbnailUrl, width, height } = await createThumbnail(file);
      const orientation = detectCardOrientation(width, height);
      const category = detectCardCategory(file.name);

      cards.push({
        id: 'card_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9),
        name: file.name.replace(/\.[^/.]+$/, ''),
        category,
        fileBlob: file,
        originalUrl,
        thumbnailUrl,
        originalWidth: width,
        originalHeight: height,
        cropBox: { x: 0, y: 0, width: 1, height: 1 },
        cropMode: 'none',
        rotation: 0,
        quantity: 1,
        detectedOrientation: orientation,
        createdAt: Date.now() + i,
      });
    }
  }

  return cards;
}
