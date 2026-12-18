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
import { StaloButton, StaloPanel, StaloTabs } from '../ui/StaloGlass';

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
      <StaloPanel className="p-4 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search mirror inside catalog */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#7E92AA] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Filtrar por nome ou palavra-chave..."
              className="w-full h-11 sm:h-10 pl-10 pr-3 rounded-xl bg-white/80 dark:bg-[#121E36]/75 border border-[#DCEEF7] dark:border-[#283E67] text-base sm:text-xs text-[#10203A] dark:text-white placeholder:text-[#7E92AA] focus:outline-hidden focus:border-[var(--ac,#9270E8)]"
            />
          </div>

          {/* Availability Filter (Liquid Glass Sliding Lens Tabs) */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#5B6D85] dark:text-[#9FB4CF]">
              <Filter className="w-3.5 h-3.5 text-[var(--ac,#9270E8)]" />
              <span>Estado:</span>
            </span>
            <div className="max-w-full overflow-x-auto no-scrollbar">
              <StaloTabs<ToolAvailability | 'todas'>
                aria-label="Filtrar ferramentas por disponibilidade"
                size="sm"
                value={availabilityFilter}
                onValueChange={setAvailabilityFilter}
                options={[
                  { value: 'todas', label: 'Todos' },
                  { value: 'disponivel', label: 'Disponível' },
                  { value: 'em_desenvolvimento', label: 'Em breve' },
                  { value: 'indisponivel', label: 'Indisponível' },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Category Filter Tabs when viewing full catalog */}
        {!lockedCategory && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2.5 border-t border-[#DCEEF7] dark:border-[#253A61]">
            <button
              type="button"
              onClick={() => setSelectedCategory('todas')}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === 'todas'
                  ? 'bg-[var(--ac-soft)] text-[var(--ac,#9270E8)]'
                  : 'text-[#5B6D85] dark:text-[#9FB4CF] hover:bg-white/70 dark:hover:bg-[#192948]'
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
                      : 'text-[#5B6D85] dark:text-[#9FB4CF] hover:bg-white/70 dark:hover:bg-[#192948]'
                  }`}
                >
                  {cat.title} ({count})
                </button>
              );
            })}
          </div>
        )}
      </StaloPanel>

      {/* Results Grid or Clean Empty State */}
      {filteredTools.length === 0 ? (
        <StaloPanel className="p-10 text-center space-y-3">
          <p className="text-sm font-bold text-[#10203A] dark:text-white">
            Nenhuma ferramenta encontrada com os filtros atuais.
          </p>
          <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
            Ajuste o termo de pesquisa ou limpe os filtros aplicados.
          </p>
          <div className="pt-1 flex justify-center">
            <StaloButton
              variant="primary"
              size="sm"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={handleResetFilters}
            >
              Limpar filtros
            </StaloButton>
          </div>
        </StaloPanel>
      ) : (
        <div className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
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
