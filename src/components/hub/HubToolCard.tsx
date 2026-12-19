import React from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, Clock, Star } from 'lucide-react';
import { HubToolDefinition } from '../../types/hub';
import { getCategoryMeta, resolveEffectiveAvailability } from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubIcon } from './HubIcon';
import { useCardSpotlight } from '../ui/StaloGlass';

interface HubToolCardProps {
  tool: HubToolDefinition;
  compact?: boolean;
  showCategory?: boolean;
}

const CARD_ICON_STYLES: Record<string, string> = {
  estudios: 'bg-[#EDE3FF] text-[#6532C9] dark:bg-[#9270E8]/25 dark:text-[#DDD6FE]',
  pdf_documentos: 'bg-[#EAE1FF] text-[#6F49D8] dark:bg-[#9270E8]/22 dark:text-[#C4B5FD]',
  grafica_impressao: 'bg-[#DDF2FA] text-[#14658A] dark:bg-[#8DD4EB]/18 dark:text-[#8DD4EB]',
  imagens_design: 'bg-[#F0E9FF] text-[#7A54E3] dark:bg-[#A78BFA]/20 dark:text-[#DDD6FE]',
  arquivos: 'bg-[#E2F5FC] text-[#165C7D] dark:bg-[#8DD4EB]/16 dark:text-[#BDE8F5]',
  utilitarios: 'bg-[#E6ECFF] text-[#3F48BA] dark:bg-[#6366F1]/20 dark:text-[#C7D2FE]',
  analise_producao: 'bg-[#EDE3FF] text-[#6532C9] dark:bg-[#9270E8]/22 dark:text-[#EAE1FF]',
};

export const HubToolCard: React.FC<HubToolCardProps> = ({
  tool,
  compact,
  showCategory = true,
}) => {
  const { aiApiReady, openTool, toggleFavorite, isFavorite, settings, appearanceState } = useHub();
  const isCompact = compact ?? settings.compactCards;
  const isGlass = appearanceState.effective !== 'classic';
  const spotlightHandlers = useCardSpotlight(isGlass);
  const effectiveAvailability = resolveEffectiveAvailability(tool, aiApiReady);
  const category = getCategoryMeta(tool.category);
  const starred = isFavorite(tool.id);

  const isAvailable = effectiveAvailability === 'disponivel';
  const isUnavailable = effectiveAvailability === 'indisponivel';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => openTool(tool)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openTool(tool);
        }
      }}
      {...spotlightHandlers}
      className={`group rounded-[22px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hover:border-[var(--ac,#9270E8)] hub-card-shadow transition-all cursor-pointer flex flex-col justify-between min-w-0 ${
        isGlass ? 'stalo-glass-surface stalo-glass-interactive stalo-spotlight-card' : ''
      } ${isCompact ? 'p-3.5 gap-2.5' : 'p-3.5 sm:p-5 gap-3'} ${!isAvailable ? 'opacity-80 hover:opacity-100' : ''}`}
    >
      <div className="space-y-2.5 sm:space-y-3 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              isAvailable
                ? CARD_ICON_STYLES[tool.category] || CARD_ICON_STYLES.pdf_documentos
                : 'bg-[#F1F6FA] dark:bg-[#22355B] text-[#7E92AA] dark:text-[#9FB4CF]'
            }`}
          >
            <HubIcon name={tool.iconName} className="w-5 h-5" />
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(tool.id);
            }}
            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              starred
                ? 'text-[var(--ac,#9270E8)] bg-[var(--ac-soft)]'
                : 'text-[#8FA3B8] hover:text-[var(--ac,#9270E8)] hover:bg-[#F3F8FC] dark:hover:bg-[#22355B]'
            }`}
            title={starred ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
            aria-label={starred ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
          >
            <Star className={`w-4 h-4 ${starred ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="min-w-0">
          <h3 className="text-[13px] sm:text-sm font-bold text-[#10203A] dark:text-white group-hover:text-[var(--ac,#9270E8)] transition-colors leading-snug line-clamp-2">
            {tool.name}
          </h3>
          {!isCompact && (
            <p className="text-[11px] sm:text-xs text-[#5B6D85] dark:text-[#9FB4CF] mt-1 leading-relaxed line-clamp-2">
              {tool.description}
            </p>
          )}
        </div>
      </div>

      <div className="pt-2.5 border-t border-[#EDF6FB] dark:border-[#24395E] flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {isAvailable ? (
            <span className="inline-flex items-center gap-1 text-[#1B7F6B] dark:text-[#8DD4EB] font-semibold shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Pronta</span>
            </span>
          ) : isUnavailable ? (
            <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-semibold shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Indisponível</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[#6C8099] dark:text-[#9FB4CF] font-medium shrink-0">
              <Clock className="w-3.5 h-3.5" />
              <span>Em breve</span>
            </span>
          )}

          {showCategory && (
            <>
              <span className="text-[#CBDCE8] dark:text-[#354E7A]">·</span>
              <span className="text-[#5B6D85] dark:text-[#9FB4CF] truncate">
                {category.shortTitle}
              </span>
            </>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1 font-bold shrink-0 ${
            isAvailable
              ? 'text-[#9270E8] dark:text-[#A78BFA]'
              : 'text-[#7E92AA] dark:text-[#6D85A6]'
          }`}
        >
          <span>{isAvailable ? 'Abrir' : 'Detalhes'}</span>
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </div>
  );
};
