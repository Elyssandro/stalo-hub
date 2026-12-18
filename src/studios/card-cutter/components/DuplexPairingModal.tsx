import React, { useState, useRef } from 'react';
import {
  X,
  Check,
  Layers,
  Sparkles,
  Upload,
  ArrowRight,
  RotateCcw,
  Shield,
} from 'lucide-react';
import { CardItem } from '../types/card';
import { processImageFiles } from '../utils/zipHandler';
import { toast } from '../../../components/liqui/toast';

interface DuplexPairingModalProps {
  isOpen: boolean;
  onClose: () => void;
  cards: CardItem[];
  onUpdateCard: (updatedCard: CardItem) => void;
  onBatchUpdateCards: (updatedCards: CardItem[]) => void;
  onAddNewCards: (newCards: CardItem[]) => void;
  commonBackCardId?: string;
  onSetCommonBackId: (id?: string) => void;
  cardWidthMm: number;
  cardHeightMm: number;
  backMarginMm: number;
}

export const DuplexPairingModal: React.FC<DuplexPairingModalProps> = ({
  isOpen,
  onClose,
  cards,
  onUpdateCard,
  onBatchUpdateCards,
  onAddNewCards,
  commonBackCardId,
  onSetCommonBackId,
  cardWidthMm,
  cardHeightMm,
  backMarginMm,
}) => {
  const [selectedTargetCardId, setSelectedTargetCardId] = useState<string | null>(null);
  const uploadBackInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const cardsMap = new Map<string, CardItem>();
  for (const c of cards) {
    cardsMap.set(c.id, c);
  }

  // Cards that are printed as front cards (not marked as isBackOnly)
  const frontCards = cards.filter((c) => !c.isBackOnly);
  // All potential cards that can serve as back art
  const availableBackCards = cards;

  // Auto-pair by name similarity (e.g. "Carta 1" with "Carta 1 Verso" or matching prefixes)
  const handleAutoPairByName = () => {
    const updated = [...cards];
    let pairedCount = 0;

    for (let i = 0; i < updated.length; i++) {
      const card = updated[i];
      if (card.isBackOnly) continue;

      const cleanName = card.name.toLowerCase().replace(/[-_]?(frente|front|face|a)\b/gi, '').trim();

      // Look for a card whose name matches cleanName + verso/back
      const match = updated.find((other) => {
        if (other.id === card.id) return false;
        const otherName = other.name.toLowerCase();
        return (
          otherName.includes(cleanName) &&
          (otherName.includes('verso') ||
            otherName.includes('back') ||
            otherName.includes('reverso') ||
            otherName.includes('_b') ||
            otherName.includes('-b'))
        );
      });

      if (match) {
        updated[i] = { ...card, backCardId: match.id };
        // Mark the matched card as isBackOnly so it doesn't also print as a front
        const matchIdx = updated.findIndex((c) => c.id === match.id);
        if (matchIdx !== -1) {
          updated[matchIdx] = { ...updated[matchIdx], isBackOnly: true };
        }
        pairedCount++;
      }
    }

    if (pairedCount > 0) {
      onBatchUpdateCards(updated);
      toast.success('Pareamento concluído', {
        description: `${pairedCount} carta(s) vinculada(s) automaticamente pelo nome do arquivo.`,
      });
    } else {
      toast.info('Nenhuma correspondência automática', {
        description: 'Nenhuma correspondência óbvia encontrada (ex: "Nome_Frente" e "Nome_Verso"). Selecione manualmente abaixo.',
      });
    }
  };

  // Upload a new back image directly
  const handleUploadBack = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    try {
      const newItems = await processImageFiles(Array.from(files));
      // Mark uploaded backs as isBackOnly by default
      const marked = newItems.map((item) => ({ ...item, isBackOnly: true, category: 'Verso' }));
      onAddNewCards(marked);

      // If a target card was selected, pair the first uploaded back to it
      if (selectedTargetCardId && marked.length > 0) {
        const target = cards.find((c) => c.id === selectedTargetCardId);
        if (target) {
          onUpdateCard({ ...target, backCardId: marked[0].id });
        }
      }
    } catch (err: any) {
      toast.error('Erro ao carregar verso', { description: err.message || 'Erro ao carregar imagem de verso.' });
    } finally {
      if (uploadBackInputRef.current) uploadBackInputRef.current.value = '';
    }
  };

  const handlePairCard = (frontId: string, backId?: string) => {
    const target = cards.find((c) => c.id === frontId);
    if (target) {
      onUpdateCard({ ...target, backCardId: backId });
    }
  };

  const handleToggleBackOnly = (cardId: string) => {
    const target = cards.find((c) => c.id === cardId);
    if (target) {
      onUpdateCard({ ...target, isBackOnly: !target.isBackOnly });
    }
  };

  const commonBackCard = commonBackCardId ? cardsMap.get(commonBackCardId) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-4xl max-h-[92vh] bg-neutral-900 border border-neutral-800 rounded-2xl flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
                <span>Gerenciador de Frente e Verso Individual</span>
                <span className="text-xs font-normal text-amber-400/90 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  Duplex
                </span>
              </h3>
              <p className="text-xs text-neutral-400">
                Associe versos específicos para cada modelo de carta (ex: 5 cartas com 5 versos diferentes).
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Global Toolbar & Info Banner */}
        <div className="px-5 py-3 bg-neutral-950/80 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={handleAutoPairByName}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 transition-colors"
              title="Tenta relacionar cartas frente e verso pelo nome dos arquivos (ex: Carta1_Frente e Carta1_Verso)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Vincular Auto por Nome</span>
            </button>

            <button
              onClick={() => uploadBackInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium text-neutral-200 bg-neutral-800 hover:bg-neutral-750 border border-neutral-700 transition-colors"
              title="Importar novas artes de verso do seu computador"
            >
              <Upload className="w-3.5 h-3.5 text-rose-400" />
              <span>+ Adicionar Imagem de Verso</span>
            </button>

            <input
              ref={uploadBackInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,.pdf"
              onChange={handleUploadBack}
              className="hidden"
            />
          </div>

          {/* Registration Info Note */}
          <div className="text-[11px] text-neutral-400 flex items-center gap-1.5 bg-neutral-900 px-2.5 py-1 rounded border border-neutral-800">
            <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              Frente: <strong className="text-neutral-200">{cardWidthMm}×{cardHeightMm}mm</strong> · Verso expande para:{' '}
              <strong className="text-amber-400 font-mono">
                {cardWidthMm + backMarginMm * 2}×{cardHeightMm + backMarginMm * 2}mm
              </strong>{' '}
              (Sem marcas de corte no verso)
            </span>
          </div>
        </div>

        {/* Cards Pairing List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-neutral-950">
          {frontCards.length === 0 ? (
            <div className="text-center py-12 text-neutral-500">
              <Layers className="w-12 h-12 mx-auto mb-2 opacity-30" />
              <p>Nenhuma carta encontrada para frente. Adicione cartas primeiro.</p>
            </div>
          ) : (
            frontCards.map((card, idx) => {
              const assignedBack = card.backCardId
                ? cardsMap.get(card.backCardId)
                : commonBackCard;

              return (
                <div
                  key={card.id}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-neutral-900 rounded-xl border border-neutral-800 hover:border-neutral-700 transition-colors"
                >
                  {/* Front Card Info */}
                  <div className="flex items-center gap-3 min-w-[200px]">
                    <div className="w-12 h-16 bg-neutral-950 rounded border border-neutral-800 overflow-hidden flex items-center justify-center shrink-0">
                      <img
                        src={card.thumbnailUrl}
                        alt={card.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="truncate">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-neutral-200 truncate">
                          {idx + 1}. {card.name}
                        </span>
                      </div>
                      <span className="text-[10px] text-neutral-400 font-mono">
                        {card.category} · {card.quantity} cópia(s)
                      </span>
                    </div>
                  </div>

                  {/* Association Arrow */}
                  <div className="flex items-center justify-center text-neutral-500">
                    <ArrowRight className="w-5 h-5 text-amber-500/80 rotate-90 sm:rotate-0" />
                  </div>

                  {/* Back Card Preview & Selector */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 flex-1">
                    <div className="flex items-center gap-2">
                      {assignedBack ? (
                        <div className="flex items-center gap-2 bg-neutral-950 border border-neutral-800 px-2 py-1 rounded-lg">
                          <div className="w-8 h-11 bg-neutral-900 rounded border border-neutral-800 overflow-hidden flex items-center justify-center shrink-0">
                            <img
                              src={assignedBack.thumbnailUrl}
                              alt={assignedBack.name}
                              className="max-h-full max-w-full object-contain"
                            />
                          </div>
                          <div className="truncate max-w-[130px]">
                            <span className="text-xs text-neutral-200 block truncate font-medium">
                              {assignedBack.name}
                            </span>
                            <span className="text-[9px] text-amber-400 font-mono">
                              {card.backCardId ? 'Verso Individual' : 'Verso Padrão'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-neutral-950/80 border border-dashed border-neutral-800 px-3 py-2 rounded-lg text-[11px] text-neutral-500">
                          Espelhar arte da frente
                        </div>
                      )}
                    </div>

                    {/* Selector Dropdown */}
                    <div className="flex items-center gap-1.5">
                      <select
                        value={card.backCardId || ''}
                        onChange={(e) => handlePairCard(card.id, e.target.value || undefined)}
                        className="bg-neutral-950 border border-neutral-800 text-neutral-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-amber-500 max-w-[180px]"
                      >
                        <option value="">
                          {commonBackCard ? `Usar Verso Geral (${commonBackCard.name})` : 'Espelhar Frente'}
                        </option>
                        {availableBackCards.map((b) => (
                          <option key={b.id} value={b.id} className="bg-neutral-900 text-white">
                            {b.name} {b.isBackOnly ? '(Apenas Verso)' : ''}
                          </option>
                        ))}
                      </select>

                      {card.backCardId && (
                        <button
                          type="button"
                          onClick={() => handlePairCard(card.id, undefined)}
                          className="p-1.5 rounded text-neutral-500 hover:text-red-400 hover:bg-neutral-800 transition-colors"
                          title="Remover verso individual (usar padrão)"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}

          {/* Cards marked as isBackOnly */}
          {cards.some((c) => c.isBackOnly) && (
            <div className="pt-4 border-t border-neutral-800">
              <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider block mb-2">
                Artes Cadastradas Apenas como Verso (Não são impressas como frente)
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {cards
                  .filter((c) => c.isBackOnly)
                  .map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center gap-2 p-2 bg-neutral-900 rounded-lg border border-neutral-800 text-xs"
                    >
                      <div className="w-8 h-10 bg-neutral-950 rounded border border-neutral-800 overflow-hidden flex items-center justify-center shrink-0">
                        <img
                          src={b.thumbnailUrl}
                          alt={b.name}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="truncate flex-1">
                        <span className="truncate block font-medium text-neutral-200">{b.name}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleBackOnly(b.id)}
                          className="text-[10px] text-amber-400 hover:underline"
                        >
                          Tornar Frente
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 bg-neutral-900 border-t border-neutral-800 flex items-center justify-between text-xs">
          <span className="text-neutral-400">
            {cards.filter((c) => c.backCardId).length} de {frontCards.length} cartas com verso individual personalizado
          </span>

          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-4 py-2 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold rounded-lg shadow transition-colors"
          >
            <Check className="w-4 h-4" />
            <span>Concluir Vínculos</span>
          </button>
        </div>
      </div>
    </div>
  );
};
