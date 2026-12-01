import React, { useState, useMemo } from 'react';
import {
  RotateCw,
  Crop,
  Copy,
  Trash2,
  CheckSquare,
  Square,
  ArrowUpDown,
  Search,
  Filter,
  Check,
  ChevronDown,
  Layers,
} from 'lucide-react';
import { CardItem, CardOrientation } from '../types/card';

interface CardGalleryProps {
  cards: CardItem[];
  onUpdateCard: (updatedCard: CardItem) => void;
  onDeleteCard: (cardId: string) => void;
  onDuplicateCard: (card: CardItem) => void;
  onRotateCard: (cardId: string) => void;
  onOpenCrop: (card: CardItem) => void;
  onBatchDelete: (cardIds: string[]) => void;
  onBatchRotate: (cardIds: string[]) => void;
  onBatchQuantity: (cardIds: string[], quantity: number) => void;
  onReorderCards: (newCards: CardItem[]) => void;
  onOpenDuplexManager?: () => void;
}

export const CardGallery: React.FC<CardGalleryProps> = ({
  cards,
  onUpdateCard,
  onDeleteCard,
  onDuplicateCard,
  onRotateCard,
  onOpenCrop,
  onBatchDelete,
  onBatchRotate,
  onBatchQuantity,
  onReorderCards,
  onOpenDuplexManager,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'original' | 'name' | 'category' | 'orientation' | 'resolution'>('original');
  const [draggedCardIndex, setDraggedCardIndex] = useState<number | null>(null);

  // Categories list with counts
  const categoriesWithCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const card of cards) {
      counts[card.category] = (counts[card.category] || 0) + 1;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [cards]);

  // Filtered and sorted cards
  const filteredCards = useMemo(() => {
    return cards
      .filter((card) => {
        if (activeCategory !== 'all' && card.category !== activeCategory) return false;
        if (searchQuery.trim() !== '') {
          const q = searchQuery.toLowerCase();
          return card.name.toLowerCase().includes(q) || card.category.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name, undefined, { numeric: true });
        if (sortBy === 'category') return a.category.localeCompare(b.category);
        if (sortBy === 'orientation') return a.detectedOrientation.localeCompare(b.detectedOrientation);
        if (sortBy === 'resolution') return b.originalWidth * b.originalHeight - a.originalWidth * a.originalHeight;
        return a.createdAt - b.createdAt;
      });
  }, [cards, activeCategory, searchQuery, sortBy]);

  // Selection actions
  const isAllSelected = filteredCards.length > 0 && filteredCards.every((c) => selectedIds.has(c.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredCards.map((c) => c.id)));
    }
  };

  const toggleSelectCard = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedIds(next);
  };

  const handleBatchQtyPrompt = () => {
    const qtyStr = prompt('Defina a quantidade de cópias para as cartas selecionadas:', '1');
    if (!qtyStr) return;
    const qty = parseInt(qtyStr, 10);
    if (!isNaN(qty) && qty > 0) {
      onBatchQuantity(Array.from(selectedIds), qty);
    }
  };

  // Drag and drop cards reordering
  const handleDragStart = (index: number) => {
    setDraggedCardIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (draggedCardIndex === null || draggedCardIndex === targetIndex) return;
    const updated = [...cards];
    const [moved] = updated.splice(draggedCardIndex, 1);
    updated.splice(targetIndex, 0, moved);
    setDraggedCardIndex(targetIndex);
    onReorderCards(updated);
  };

  const handleDragEnd = () => {
    setDraggedCardIndex(null);
  };

  return (
    <div className="space-y-4">
      {/* Category Tabs & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pb-2 border-b border-neutral-800">
        {/* Categories Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar">
          <button
            onClick={() => setActiveCategory('all')}
            className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors ${
              activeCategory === 'all'
                ? 'bg-amber-400 text-neutral-950 font-semibold'
                : 'bg-neutral-800/80 text-neutral-300 hover:text-white hover:bg-neutral-750'
            }`}
          >
            Todas ({cards.length})
          </button>
          {categoriesWithCounts.map(([cat, count]) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors ${
                activeCategory === cat
                  ? 'bg-amber-400 text-neutral-950 font-semibold'
                  : 'bg-neutral-800/80 text-neutral-300 hover:text-white hover:bg-neutral-750'
              }`}
            >
              {cat} ({count})
            </button>
          ))}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-500" />
            <input
              type="text"
              placeholder="Buscar carta..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-lg text-xs text-neutral-200 placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded-lg px-2 py-1 text-xs">
            <ArrowUpDown className="w-3.5 h-3.5 text-neutral-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="bg-transparent text-neutral-300 focus:outline-none cursor-pointer"
            >
              <option value="original" className="bg-neutral-900 text-white">
                Ordem Original
              </option>
              <option value="name" className="bg-neutral-900 text-white">
                Nome A-Z
              </option>
              <option value="category" className="bg-neutral-900 text-white">
                Categoria
              </option>
              <option value="orientation" className="bg-neutral-900 text-white">
                Orientação
              </option>
              <option value="resolution" className="bg-neutral-900 text-white">
                Resolução
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Batch Operations Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-neutral-900/80 rounded-xl border border-neutral-800 text-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={toggleSelectAll}
            className="flex items-center gap-1.5 px-2.5 py-1 text-neutral-300 hover:text-white rounded hover:bg-neutral-800 transition-colors"
          >
            {isAllSelected ? (
              <CheckSquare className="w-4 h-4 text-amber-400" />
            ) : (
              <Square className="w-4 h-4 text-neutral-500" />
            )}
            <span>
              {isAllSelected
                ? 'Desmarcar Tudo'
                : `Selecionar Tudo (${filteredCards.length})`}
            </span>
          </button>

          {selectedIds.size > 0 && (
            <span className="text-amber-400 font-medium">
              {selectedIds.size} selecionada{selectedIds.size > 1 ? 's' : ''}
            </span>
          )}
        </div>

        {selectedIds.size > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onBatchRotate(Array.from(selectedIds))}
              className="flex items-center gap-1 px-2.5 py-1 text-neutral-200 bg-neutral-800 hover:bg-neutral-700 rounded-md transition-colors"
              title="Girar 90° as selecionadas"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Girar +90°</span>
            </button>

            <button
              onClick={handleBatchQtyPrompt}
              className="flex items-center gap-1 px-2.5 py-1 text-neutral-200 bg-neutral-800 hover:bg-neutral-700 rounded-md transition-colors"
              title="Definir quantidade em lote"
            >
              <span>Alterar Qtd</span>
            </button>

            <button
              onClick={() => {
                if (confirm(`Excluir as ${selectedIds.size} cartas selecionadas?`)) {
                  onBatchDelete(Array.from(selectedIds));
                  setSelectedIds(new Set());
                }
              }}
              className="flex items-center gap-1 px-2.5 py-1 text-red-400 hover:text-red-300 bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 rounded-md transition-colors"
              title="Excluir selecionadas"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Excluir</span>
            </button>
          </div>
        )}

        {onOpenDuplexManager && (
          <button
            type="button"
            onClick={onOpenDuplexManager}
            className="flex items-center gap-1.5 px-3 py-1 bg-neutral-800 hover:bg-neutral-750 text-amber-300 hover:text-amber-200 border border-amber-500/30 rounded-lg transition-colors font-medium text-xs ml-auto"
            title="Gerenciar vínculos individuais de frente e verso das cartas"
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span>Versos Individuais (Duplex)</span>
          </button>
        )}
      </div>

      {/* Grid of Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
        {filteredCards.map((card, index) => {
          const isSelected = selectedIds.has(card.id);
          const rot = card.rotation || 0;

          return (
            <div
              key={card.id}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDragEnd={handleDragEnd}
              className={`group relative flex flex-col bg-neutral-900 rounded-xl border transition-all overflow-hidden cursor-grab active:cursor-grabbing ${
                isSelected
                  ? 'border-amber-400 ring-1 ring-amber-400/50 shadow-lg'
                  : 'border-neutral-800 hover:border-neutral-700'
              }`}
            >
              {/* Top Card Bar with Checkbox & Category */}
              <div className="p-2 flex items-center justify-between gap-1 text-[11px] bg-neutral-950/60 border-b border-neutral-800/80">
                <button
                  type="button"
                  onClick={() => toggleSelectCard(card.id)}
                  className="text-neutral-400 hover:text-white"
                >
                  {isSelected ? (
                    <CheckSquare className="w-4 h-4 text-amber-400" />
                  ) : (
                    <Square className="w-4 h-4 text-neutral-600 hover:text-neutral-400" />
                  )}
                </button>
                <span className="truncate max-w-[100px] text-neutral-400 font-medium" title={card.category}>
                  {card.category}
                </span>
                <span className="text-[10px] text-neutral-500 uppercase tracking-wider">
                  {card.detectedOrientation === 'vertical'
                    ? 'Vert'
                    : card.detectedOrientation === 'horizontal'
                    ? 'Horiz'
                    : 'Quad'}
                </span>
              </div>

              {/* Thumbnail Container */}
              <div
                className="relative aspect-[63/88] w-full bg-neutral-950 flex items-center justify-center p-2 overflow-hidden cursor-pointer"
                onClick={() => onOpenCrop(card)}
              >
                <img
                  src={card.thumbnailUrl}
                  alt={card.name}
                  style={{
                    transform: `rotate(${rot}deg)`,
                  }}
                  className="max-h-full max-w-full object-contain rounded shadow transition-transform duration-150"
                />

                {/* Crop indicator badge */}
                {card.cropMode !== 'none' && (
                  <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-mono bg-amber-500/90 text-neutral-950 font-bold shadow">
                    {card.cropMode === 'auto' ? 'AUTO CROP' : 'MANUAL'}
                  </span>
                )}

                {/* Vector PDF badge */}
                {card.isVector && (
                  <span
                    className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/95 text-neutral-950 font-bold shadow tracking-wider"
                    title="Arte vetorial original preservada no PDF exportado"
                  >
                    VETOR
                  </span>
                )}
              </div>

              {/* Card Info & Meta */}
              <div className="p-2.5 flex-1 flex flex-col justify-between bg-neutral-900 border-t border-neutral-800/80 space-y-2">
                <div>
                  <h4
                    className="text-xs font-semibold text-neutral-100 truncate"
                    title={card.name}
                  >
                    {card.name}
                  </h4>
                  <div className="flex items-center justify-between text-[11px] text-neutral-500 mt-0.5">
                    <span className="font-mono tabular-nums">
                      {card.originalWidth} × {card.originalHeight}
                    </span>
                    {rot !== 0 && (
                      <span className="text-amber-400/90 font-mono text-[10px]">{rot}°</span>
                    )}
                  </div>
                </div>

                {/* Quantity Selector: [-] Qty [+] */}
                <div className="flex items-center justify-between bg-neutral-950 rounded-lg p-1 border border-neutral-800">
                  <span className="text-[11px] text-neutral-400 pl-1 font-medium">Cópias:</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCard({
                          ...card,
                          quantity: Math.max(1, (card.quantity || 1) - 1),
                        })
                      }
                      className="w-5 h-5 flex items-center justify-center rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold transition-colors"
                    >
                      -
                    </button>
                    <span className="w-5 text-center text-xs font-mono font-semibold text-amber-400 tabular-nums">
                      {card.quantity || 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCard({
                          ...card,
                          quantity: (card.quantity || 1) + 1,
                        })
                      }
                      className="w-5 h-5 flex items-center justify-center rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold transition-colors"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Back card assignment indicator */}
                {card.backCardId ? (
                  <div className="flex items-center justify-between text-[10px] bg-neutral-950 px-2 py-1 rounded border border-neutral-800">
                    <span className="flex items-center gap-1 truncate text-amber-300">
                      <Layers className="w-3 h-3 text-amber-400 shrink-0" />
                      <span className="truncate">Verso: {cards.find((c) => c.id === card.backCardId)?.name || 'Vinculado'}</span>
                    </span>
                    {onOpenDuplexManager && (
                      <button
                        type="button"
                        onClick={onOpenDuplexManager}
                        className="text-[9px] text-neutral-400 hover:text-white underline ml-1 shrink-0"
                      >
                        Trocar
                      </button>
                    )}
                  </div>
                ) : card.isBackOnly ? (
                  <div className="text-[10px] bg-rose-950/40 border border-rose-800/40 text-rose-300 px-2 py-0.5 rounded text-center font-medium">
                    Arte de Verso
                  </div>
                ) : onOpenDuplexManager ? (
                  <button
                    type="button"
                    onClick={onOpenDuplexManager}
                    className="w-full text-left text-[10px] bg-neutral-950/60 hover:bg-neutral-950 text-neutral-500 hover:text-neutral-300 px-2 py-1 rounded border border-neutral-800/80 flex items-center justify-between transition-colors"
                  >
                    <span className="flex items-center gap-1">
                      <Layers className="w-3 h-3 text-neutral-600" />
                      <span>Verso Geral</span>
                    </span>
                    <span className="text-[9px] text-amber-400/80 hover:underline">Vincular</span>
                  </button>
                ) : null}

                {/* Card Action Buttons */}
                <div className="grid grid-cols-4 gap-1 pt-1 border-t border-neutral-800/60">
                  <button
                    type="button"
                    onClick={() => onRotateCard(card.id)}
                    className="p-1.5 flex items-center justify-center rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                    title="Girar 90°"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenCrop(card)}
                    className="p-1.5 flex items-center justify-center rounded hover:bg-neutral-800 text-neutral-400 hover:text-amber-400 transition-colors"
                    title="Editar Recorte"
                  >
                    <Crop className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDuplicateCard(card)}
                    className="p-1.5 flex items-center justify-center rounded hover:bg-neutral-800 text-neutral-400 hover:text-white transition-colors"
                    title="Duplicar Carta"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteCard(card.id)}
                    className="p-1.5 flex items-center justify-center rounded hover:bg-red-950/60 text-neutral-400 hover:text-red-400 transition-colors"
                    title="Excluir Carta"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
