import React, { useState, useMemo, useEffect } from 'react';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { HubCategoryId, ToolAvailability } from '../../types/hub';
import {
  HUB_CATEGORIES,
  HUB_TOOLS,
  filterHubTools,
  getCategoryMeta,
} from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubIcon } from './HubIcon';
import { HubToolCard } from './HubToolCard';

interface HubCatalogViewProps {
  lockedCategory?: HubCategoryId;
}

export const HubCatalogView: React.FC<HubCatalogViewProps> = ({ lockedCategory }) => {
  const { globalSearch, setGlobalSearch, aiApiReady } = useHub();
  const [selectedCategory, setSelectedCategory] = useState<HubCategoryId | 'todas'>(
    lockedCategory || 'todas'
  );
  const [availabilityFilter, setAvailabilityFilter] = useState<ToolAvailability | 'todas'>('todas');

  useEffect(() => {
    setSelectedCategory(lockedCategory || 'todas');
  }, [lockedCategory]);

  const effectiveCategory = lockedCategory || selectedCategory;

  const filteredTools = useMemo(
    () =>
      filterHubTools(HUB_TOOLS, {
        query: globalSearch,
        category: effectiveCategory,
        availability: availabilityFilter,
        aiApiReady,
      }),
    [globalSearch, effectiveCategory, availabilityFilter, aiApiReady]
  );

  const categoryMeta = lockedCategory ? getCategoryMeta(lockedCategory) : null;

  const handleResetFilters = () => {
    setGlobalSearch('');
    setAvailabilityFilter('todas');
    if (!lockedCategory) setSelectedCategory('todas');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-3.5">
          {categoryMeta && (
            <div className="w-12 h-12 rounded-2xl bg-[#DDF2FA] dark:bg-[#192948] border border-[#BDE8F5] dark:border-[#2A4068] flex items-center justify-center shrink-0 text-[#9270E8] dark:text-[#8DD4EB]">
              <HubIcon name={categoryMeta.iconName} className="w-5 h-5" />
            </div>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#10203A] dark:text-white tracking-tight">
              {categoryMeta ? categoryMeta.title : 'Todas as ferramentas'}
            </h1>
            <p className="text-xs sm:text-sm text-[#5B6D85] dark:text-[#9FB4CF] mt-1">
              {categoryMeta
                ? categoryMeta.description
                : 'Catálogo completo do STALO HUB com filtros por módulo e disponibilidade.'}
            </p>
          </div>
        </div>

        <p className="text-xs font-mono tabular-nums text-[#5B6D85] dark:text-[#8DD4EB] shrink-0 font-semibold">
          {filteredTools.length} ferramenta{filteredTools.length === 1 ? '' : 's'}
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-[24px] bg-[#F4FAFD] dark:bg-[#162544] border border-[#DCEEF7] dark:border-[#263C64] p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search mirror inside catalog */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7E92AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Filtrar por nome ou palavra-chave..."
              className="w-full h-10 pl-10 pr-3 rounded-xl bg-white dark:bg-[#192948] border border-[#DCEEF7] dark:border-[#283E67] text-xs text-[#10203A] dark:text-white placeholder:text-[#7E92AA] focus:outline-hidden focus:border-[#9270E8]"
            />
          </div>

          {/* Availability Filter */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5B6D85] dark:text-[#9FB4CF] mr-1">
              <Filter className="w-3.5 h-3.5 text-[#9270E8] dark:text-[#A78BFA]" />
              <span>Estado:</span>
            </span>
            {(
              [
                { id: 'todas', label: 'Todos' },
                { id: 'disponivel', label: 'Disponível' },
                { id: 'em_desenvolvimento', label: 'Em desenvolvimento' },
                { id: 'indisponivel', label: 'Indisponível' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAvailabilityFilter(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  availabilityFilter === opt.id
                    ? 'bg-[#9270E8] text-white shadow-xs'
                    : 'bg-white dark:bg-[#192948] text-[#465A75] dark:text-[#CBE3F7] hover:bg-[#DDF2FA] dark:hover:bg-[#22365E]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs when viewing full catalog */}
        {!lockedCategory && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-2.5 border-t border-[#DCEEF7] dark:border-[#253A61]">
            <button
              type="button"
              onClick={() => setSelectedCategory('todas')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === 'todas'
                  ? 'bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6F49D8] dark:text-[#EAE1FF]'
                  : 'text-[#5B6D85] dark:text-[#9FB4CF] hover:bg-white dark:hover:bg-[#192948]'
              }`}
            >
              Todas ({HUB_TOOLS.length})
            </button>
            {HUB_CATEGORIES.map((cat) => {
              const count = HUB_TOOLS.filter((t) => t.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-[#EAE1FF] dark:bg-[#9270E8]/25 text-[#6F49D8] dark:text-[#EAE1FF]'
                      : 'text-[#5B6D85] dark:text-[#9FB4CF] hover:bg-white dark:hover:bg-[#192948]'
                  }`}
                >
                  {cat.title} ({count})
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Results Grid or Clean Empty State */}
      {filteredTools.length === 0 ? (
        <div className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-10 text-center space-y-3">
          <p className="text-sm font-bold text-[#10203A] dark:text-white">
            Nenhuma ferramenta encontrada com os filtros atuais.
          </p>
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
            Ajuste o termo de pesquisa ou limpe os filtros aplicados.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9270E8] hover:bg-[#7F5CE0] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Limpar filtros</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTools.map((tool) => (
            <HubToolCard
              key={tool.id}
              tool={tool}
              showCategory={!lockedCategory}
            />
          ))}
        </div>
      )}
    </div>
  );
};
