import React, { useMemo } from 'react';
import { ArrowRight, Star } from 'lucide-react';
import { getToolById } from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubToolCard } from './HubToolCard';

export const HubFavoritesView: React.FC = () => {
  const { favorites, navigateSection } = useHub();

  const favoriteTools = useMemo(
    () =>
      favorites
        .map((id) => getToolById(id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [favorites]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#10203A] dark:text-white tracking-tight">
            Favoritos
          </h1>
          <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] mt-1">
            Ferramentas marcadas por você para acesso rápido local.
          </p>
        </div>

        <p className="text-xs font-mono tabular-nums text-[#5B6D85] dark:text-[#8DD4EB] font-semibold">
          {favoriteTools.length} favorita{favoriteTools.length === 1 ? '' : 's'}
        </p>
      </div>

      {favoriteTools.length === 0 ? (
        <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl mx-auto bg-[#EAE1FF] dark:bg-[#9270E8]/20 flex items-center justify-center text-[#9270E8] dark:text-[#A78BFA]">
            <Star className="w-5 h-5" />
          </div>
          <h2 className="text-sm font-bold text-[#10203A] dark:text-white">
            Nenhuma ferramenta favoritada ainda
          </h2>
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] max-w-md mx-auto leading-relaxed">
            Clique no ícone de estrela em qualquer ferramenta do catálogo para mantê-la fixada aqui e no painel inicial.
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => navigateSection('todas_ferramentas')}
              className="px-4 py-2.5 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Explorar ferramentas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {favoriteTools.map((tool) => (
            <HubToolCard key={tool.id} tool={tool} />
          ))}
        </div>
      )}
    </div>
  );
};
