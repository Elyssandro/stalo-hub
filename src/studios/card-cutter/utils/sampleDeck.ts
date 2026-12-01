import { CardItem } from '../types/card';
import { createThumbnail } from './imageProcessing';

export interface SampleCardDefinition {
  name: string;
  category: string;
  color: string;
  secondaryColor: string;
  cost: number;
  attack: number;
  defense: number;
  type: string;
  desc: string;
  icon: string;
}

const SAMPLE_DEFINITIONS: SampleCardDefinition[] = [
  {
    name: 'Sobrevivente Arqueiro',
    category: 'Sobrevivente',
    color: '#059669', // Emerald
    secondaryColor: '#064e3b',
    cost: 3,
    attack: 4,
    defense: 3,
    type: 'Humano / Tático',
    desc: 'Dispara à distância ignorando escudos frontais de monstros mutantes.',
    icon: '🏹',
  },
  {
    name: 'Caça Armadilha de Espinhos',
    category: 'Caça',
    color: '#d97706', // Amber
    secondaryColor: '#78350f',
    cost: 2,
    attack: 0,
    defense: 5,
    type: 'Armadilha / Floresta',
    desc: 'Imobiliza o primeiro predador que entrar na clareira por 2 turnos.',
    icon: '🪤',
  },
  {
    name: 'Santuário de Cristal Antigo',
    category: 'Santuário',
    color: '#0284c7', // Sky
    secondaryColor: '#0c4a6e',
    cost: 4,
    attack: 0,
    defense: 8,
    type: 'Edificação / Sagrado',
    desc: 'Cura todos os sobreviventes adjacentes em 2 pontos a cada rodada.',
    icon: '🏛️',
  },
  {
    name: 'Mutação I Garra Titânica',
    category: 'Mutação I',
    color: '#dc2626', // Red
    secondaryColor: '#7f1d1d',
    cost: 5,
    attack: 7,
    defense: 4,
    type: 'Besta / Mutação',
    desc: 'Causa dano devastador que se espalha para os alvos adjacentes.',
    icon: '🦖',
  },
  {
    name: 'Mutação II Couraça Bioelétrica',
    category: 'Mutação II',
    color: '#7c3aed', // Purple
    secondaryColor: '#4c1d95',
    cost: 4,
    attack: 3,
    defense: 9,
    type: 'Armadura / Bio-elétrico',
    desc: 'Reflete metade do dano recebido de volta ao agressor.',
    icon: '⚡',
  },
  {
    name: 'Exploração Mapa do Ermo',
    category: 'Exploração',
    color: '#d97706', // Brown/Amber
    secondaryColor: '#451a03',
    cost: 1,
    attack: 0,
    defense: 1,
    type: 'Item / Conhecimento',
    desc: 'Permite comprar 2 cartas adicionais do baralho de sobrevivência.',
    icon: '🗺️',
  },
  {
    name: 'Personalidade Lança Carmesim',
    category: 'Personalidade',
    color: '#e11d48', // Rose
    secondaryColor: '#881337',
    cost: 4,
    attack: 6,
    defense: 5,
    type: 'Heroína / Guerreira',
    desc: 'Lidera a vanguarda e concede +2 de ataque a todos os aliados.',
    icon: '⚔️',
  },
  {
    name: 'Bônus Elixir de Vigor',
    category: 'Bônus',
    color: '#10b981', // Teal
    secondaryColor: '#065f46',
    cost: 2,
    attack: 0,
    defense: 0,
    type: 'Consumível / Alquimia',
    desc: 'Restaura a estamina e remove todas as aflições venenosas.',
    icon: '🧪',
  },
  {
    name: 'Verso Padrão Guardiões',
    category: 'Verso',
    color: '#1e293b', // Slate
    secondaryColor: '#0f172a',
    cost: 0,
    attack: 0,
    defense: 0,
    type: 'Card Back / Verso',
    desc: 'Arte oficial do verso para baralhos de jogo de cartas táticos.',
    icon: '🛡️',
  },
];

/**
 * Creates a high-res sample game card canvas
 */
function createSampleCardBlob(def: SampleCardDefinition, width = 744, height = 1039): Promise<Blob> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;

    // Card outer border (simulating card border with slight scanner margin)
    // Dark outer border
    ctx.fillStyle = '#0a0d14';
    ctx.fillRect(0, 0, width, height);

    // Inner card background
    const margin = 28;
    const innerW = width - margin * 2;
    const innerH = height - margin * 2;

    // Card frame
    const gradient = ctx.createLinearGradient(0, margin, 0, height - margin);
    gradient.addColorStop(0, def.color);
    gradient.addColorStop(1, def.secondaryColor);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.roundRect(margin, margin, innerW, innerH, 20);
    ctx.fill();

    // Frame border
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Header bar (Name & Cost)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(margin + 16, margin + 16, innerW - 32, 64, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cost circle
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(margin + 52, margin + 48, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${def.cost}`, margin + 52, margin + 49);

    // Card Name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.name, margin + 86, margin + 48);

    // Card Art Box
    const artMargin = margin + 16;
    const artY = margin + 92;
    const artW = innerW - 32;
    const artH = 460;

    const artGrad = ctx.createRadialGradient(
      artMargin + artW / 2,
      artY + artH / 2,
      50,
      artMargin + artW / 2,
      artY + artH / 2,
      artW / 2
    );
    artGrad.addColorStop(0, 'rgba(255, 255, 255, 0.15)');
    artGrad.addColorStop(1, 'rgba(0, 0, 0, 0.6)');

    ctx.fillStyle = artGrad;
    ctx.beginPath();
    ctx.roundRect(artMargin, artY, artW, artH, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Large Center Icon
    ctx.font = '140px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, artMargin + artW / 2, artY + artH / 2);

    // Subtype banner
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(artMargin + 10, artY + artH - 44, artW - 20, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.type, artMargin + artW / 2, artY + artH - 26);

    // Description text box
    const descY = artY + artH + 16;
    const descH = 260;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(artMargin, descY, artW, descH, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Category banner inside desc
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[ ${def.category.toUpperCase()} ]`, artMargin + 20, descY + 32);

    // Card description text wrapped
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '18px system-ui, sans-serif';
    wrapText(ctx, def.desc, artMargin + 20, descY + 70, artW - 40, 26);

    // Bottom Stats Bar (Attack / Defense)
    if (def.attack > 0 || def.defense > 0) {
      // Attack badge
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(artMargin + 50, descY + descH - 35, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`⚔ ${def.attack}`, artMargin + 50, descY + descH - 35);

      // Defense badge
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(artMargin + artW - 50, descY + descH - 35, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText(`🛡 ${def.defense}`, artMargin + artW - 50, descY + descH - 35);
    }

    // Bottom copyright / serial text
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CARD CUTTER • EDIÇÃO IMPRESSÃO GRÁFICA • 300 DPI', width / 2, height - 12);

    canvas.toBlob((blob) => {
      resolve(blob || new Blob([]));
    }, 'image/png');
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    const testWidth = metrics.width;
    if (testWidth > maxWidth && n > 0) {
      ctx.fillText(line, x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line, x, currentY);
}

/**
 * Generates an initial sample deck of 9 cards ready for immediate testing
 */
export async function generateSampleCards(): Promise<CardItem[]> {
  const cards: CardItem[] = [];

  for (let i = 0; i < SAMPLE_DEFINITIONS.length; i++) {
    const def = SAMPLE_DEFINITIONS[i];
    const blob = await createSampleCardBlob(def);
    const originalUrl = URL.createObjectURL(blob);
    const { thumbnailUrl, width, height } = await createThumbnail(blob);

    cards.push({
      id: 'sample_card_' + (i + 1),
      name: def.name,
      category: def.category,
      fileBlob: blob,
      originalUrl,
      thumbnailUrl,
      originalWidth: width,
      originalHeight: height,
      cropBox: { x: 0, y: 0, width: 1, height: 1 },
      cropMode: 'none',
      rotation: 0,
      quantity: 1,
      detectedOrientation: 'vertical',
      createdAt: Date.now() + i,
    });
  }

  return cards;
}
