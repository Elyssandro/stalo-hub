import React, { useMemo } from 'react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRight, GripHorizontal, Star } from 'lucide-react';
import { getToolById } from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubToolCard } from './HubToolCard';
import { StaloButton, StaloPanel } from '../ui/StaloGlass';
import { NumberTicker } from '../ui/PremiumEffects';
import { HubToolDefinition } from '../../types/hub';

const SortableFavoriteCard: React.FC<{ tool: HubToolDefinition }> = ({ tool }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: tool.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 40 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative group/drag ${isDragging ? 'opacity-90 scale-[1.02]' : ''}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Arrastar para reordenar ${tool.name}`}
        title="Arraste para reordenar"
        className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 inline-flex items-center justify-center w-9 h-6 rounded-full bg-white/85 dark:bg-[#132240]/90 border border-slate-200/80 dark:border-[#2A426E] text-slate-400 hover:text-[var(--ac,#9270E8)] opacity-75 sm:opacity-0 sm:group-hover/drag:opacity-100 focus:opacity-100 transition-opacity cursor-grab active:cursor-grabbing touch-none shadow-xs"
      >
        <GripHorizontal className="w-3.5 h-3.5" />
      </button>
      <HubToolCard tool={tool} />
    </div>
  );
};

export const HubFavoritesView: React.FC = () => {
  const { favorites, reorderFavorites, navigateSection } = useHub();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const favoriteTools = useMemo(
    () =>
      favorites
        .map((id) => getToolById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [favorites]
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = favorites.indexOf(String(active.id));
    const newIndex = favorites.indexOf(String(over.id));
    if (oldIndex < 0 || newIndex < 0) return;
    reorderFavorites(arrayMove(favorites, oldIndex, newIndex));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#10203A] dark:text-white tracking-tight">
            Favoritos
          </h1>
          <p className="text-xs sm:text-sm text-[#475C76] dark:text-[#A9C0DA] mt-1">
            Arraste os cards para organizar a ordem dos seus atalhos no painel e no Dock.
          </p>
        </div>

        <p className="text-xs font-mono tabular-nums text-[#475C76] dark:text-[#8DD4EB] font-semibold">
          <NumberTicker value={favoriteTools.length} /> favorita{favoriteTools.length === 1 ? '' : 's'}
        </p>
      </div>

      {favoriteTools.length === 0 ? (
        <StaloPanel className="p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl mx-auto bg-[#EAE1FF] dark:bg-[#9270E8]/20 flex items-center justify-center text-[#9270E8] dark:text-[#A78BFA]">
            <Star className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-[#10203A] dark:text-white">
            Nenhuma ferramenta favoritada ainda
          </h2>
          <p className="text-xs text-[#475C76] dark:text-[#A9C0DA] max-w-md mx-auto leading-relaxed">
            Clique no ícone de estrela em qualquer ferramenta do catálogo para mantê-la fixada aqui e no painel inicial.
          </p>
          <div className="pt-1 flex justify-center">
            <StaloButton
              variant="primary"
              size="md"
              icon={<ArrowRight className="w-3.5 h-3.5" />}
              iconPosition="end"
              onClick={() => navigateSection('todas_ferramentas')}
            >
              Explorar ferramentas
            </StaloButton>
          </div>
        </StaloPanel>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={favoriteTools.map((t) => t.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {favoriteTools.map((tool) => (
                <SortableFavoriteCard key={tool.id} tool={tool} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      )}
    </div>
  );
};
