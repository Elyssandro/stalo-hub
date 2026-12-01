import JSZip from 'jszip';
import { CardItem, SheetSettings } from '../types/card';
import { createThumbnail, detectCardOrientation } from './imageProcessing';
import { downloadBlob } from './pdfGenerator';

const SETTINGS_STORAGE_KEY = 'cardcutter_settings_v1';

export function saveSettingsToLocal(settings: SheetSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch (err) {
    console.warn('Não foi possível salvar configurações no localStorage:', err);
  }
}

export function loadSettingsFromLocal(defaultSettings: SheetSettings): SheetSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return { ...defaultSettings, ...JSON.parse(raw) };
    }
  } catch (err) {
    console.warn('Erro ao carregar configurações do localStorage:', err);
  }
  return defaultSettings;
}

/**
 * Exports entire project (all images + settings + crops + quantities) into a .cardcutter file (ZIP bundle)
 */
export async function exportProjectBundle(
  cards: CardItem[],
  settings: SheetSettings,
  onProgress?: (current: number, total: number, msg: string) => void
): Promise<void> {
  const zip = new JSZip();
  const manifest = {
    version: 1,
    savedAt: new Date().toISOString(),
    settings,
    cards: cards.map((c) => ({
      id: c.id,
      name: c.name,
      category: c.category,
      cropBox: c.cropBox,
      cropMode: c.cropMode,
      rotation: c.rotation,
      quantity: c.quantity,
      detectedOrientation: c.detectedOrientation,
      backCardId: c.backCardId,
      filename: `${c.id}.png`,
    })),
  };

  zip.file('project.json', JSON.stringify(manifest, null, 2));

  const total = cards.length;
  for (let i = 0; i < total; i++) {
    const card = cards[i];
    onProgress?.(i + 1, total, `Empacotando ${card.name} (${i + 1}/${total})...`);
    zip.file(`cards/${card.id}.png`, card.fileBlob);
    if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0));
  }

  onProgress?.(total, total, 'Gerando arquivo de projeto (.cardcutter)...');
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const filename = `projeto_cardcutter_${new Date().toISOString().slice(0, 10)}.cardcutter`;
  downloadBlob(blob, filename);
}

/**
 * Loads a .cardcutter project file and restores all cards and settings
 */
export async function importProjectBundle(
  file: File | Blob,
  onProgress?: (current: number, total: number, msg: string) => void
): Promise<{ cards: CardItem[]; settings: SheetSettings }> {
  onProgress?.(0, 100, 'Abrindo arquivo do projeto...');
  const zip = new JSZip();
  const unzipped = await zip.loadAsync(file);

  const manifestFile = unzipped.file('project.json');
  if (!manifestFile) {
    throw new Error('Arquivo de projeto inválido: project.json não encontrado.');
  }

  const manifestJson = await manifestFile.async('text');
  const manifest = JSON.parse(manifestJson);

  const cardMetaList = manifest.cards || [];
  const cards: CardItem[] = [];
  const total = cardMetaList.length;

  for (let i = 0; i < total; i++) {
    const meta = cardMetaList[i];
    onProgress?.(i + 1, total, `Restaurando carta ${meta.name} (${i + 1}/${total})...`);

    const imageFile = unzipped.file(`cards/${meta.filename}`);
    if (imageFile) {
      const blob = await imageFile.async('blob');
      const originalUrl = URL.createObjectURL(blob);
      const { thumbnailUrl, width, height } = await createThumbnail(blob);

      cards.push({
        id: meta.id,
        name: meta.name,
        category: meta.category || 'Geral',
        fileBlob: blob,
        originalUrl,
        thumbnailUrl,
        originalWidth: width,
        originalHeight: height,
        cropBox: meta.cropBox || { x: 0, y: 0, width: 1, height: 1 },
        cropMode: meta.cropMode || 'none',
        rotation: meta.rotation || 0,
        quantity: Math.max(1, meta.quantity || 1),
        detectedOrientation: meta.detectedOrientation || detectCardOrientation(width, height),
        backCardId: meta.backCardId,
        createdAt: Date.now() + i,
      });
    }
  }

  return {
    cards,
    settings: manifest.settings,
  };
}
