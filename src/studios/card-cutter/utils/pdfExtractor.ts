import * as pdfjsLib from 'pdfjs-dist';
import { CardItem } from '../types/card';
import { createThumbnail, detectCardCategory, detectCardOrientation } from './imageProcessing';

import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

// Configure local bundled PDF.js worker (offline-capable)
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;
}

export type PdfProgressCallback = (current: number, total: number, message: string) => void;

/**
 * Extracts each page of a PDF file as an individual high-resolution card image
 */
export async function extractCardsFromPdf(
  pdfFile: File | Blob,
  fileName = 'Documento.pdf',
  onProgress?: PdfProgressCallback
): Promise<CardItem[]> {
  onProgress?.(0, 100, 'Lendo arquivo PDF...');
  const rawBuffer = await pdfFile.arrayBuffer();
  const sourcePdfBuffer = rawBuffer.slice(0);
  const workerDataBuffer = rawBuffer.slice(0);

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(workerDataBuffer),
    cMapUrl: `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/cmaps/`,
    cMapPacked: true,
  });

  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;

  if (numPages === 0) {
    throw new Error('O arquivo PDF não contém páginas legíveis.');
  }

  const cards: CardItem[] = [];
  const baseName = fileName.replace(/\.[^/.]+$/, '').trim();
  const category = detectCardCategory(baseName) || 'PDF';

  for (let pageNum = 1; pageNum <= numPages; pageNum++) {
    onProgress?.(
      pageNum,
      numPages,
      `Renderizando página ${pageNum} de ${numPages} do PDF...`
    );

    // Yield control so UI stays responsive
    await new Promise((r) => setTimeout(r, 0));

    const page = await pdf.getPage(pageNum);
    
    // Scale: 3.0 gives ~216 DPI, crisp for card artwork
    const viewport = page.getViewport({ scale: 3.0 });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { alpha: false });

    if (!ctx) {
      throw new Error('Não foi possível obter contexto 2D para renderizar o PDF.');
    }

    // Fill white background before rendering page content
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const renderContext = {
      canvasContext: ctx,
      viewport,
    };

    // @ts-ignore
    await page.render(renderContext).promise;

    const pageBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Falha ao gerar imagem da página do PDF'));
      }, 'image/png');
    });

    const originalUrl = URL.createObjectURL(pageBlob);
    const { thumbnailUrl, width, height } = await createThumbnail(pageBlob);
    const orientation = detectCardOrientation(width, height);

    const cardName = numPages === 1 ? baseName : `${baseName} - Pág ${pageNum}`;

    cards.push({
      id: 'card_pdf_' + Date.now() + '_' + pageNum + '_' + Math.random().toString(36).substring(2, 7),
      name: cardName,
      category,
      fileBlob: pageBlob,
      originalUrl,
      thumbnailUrl,
      originalWidth: width,
      originalHeight: height,
      cropBox: { x: 0, y: 0, width: 1, height: 1 },
      cropMode: 'none',
      rotation: 0,
      quantity: 1,
      detectedOrientation: orientation,
      pdfSource: {
        pdfBytes: sourcePdfBuffer.slice(0),
        pageIndex: pageNum - 1,
        originalPageWidthPt: viewport.width / 3.0,
        originalPageHeightPt: viewport.height / 3.0,
      },
      isVector: true,
      createdAt: Date.now() + pageNum,
    });
  }

  return cards;
}
