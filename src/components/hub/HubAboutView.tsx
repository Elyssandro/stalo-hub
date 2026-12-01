import React from 'react';
import { CheckCircle2, Clock, Cpu, HardDrive, Layers, ShieldCheck } from 'lucide-react';
import { HUB_TOOLS, resolveEffectiveAvailability } from '../../core/catalog/toolCatalog';
import { useHub } from '../../context/HubContext';
import { HubLogo } from './HubLogo';

const ROADMAP_PHASES = [
  {
    phase: 'Fase 1 · Fundação',
    status: 'Concluída',
    detail: 'Layout principal com menu lateral recolhível, página inicial de controle, catálogo centralizado, tema claro/escuro e banco local.',
  },
  {
    phase: 'Fase 2 · Núcleo PDF e Arquivos',
    status: 'Concluída',
    detail: 'Ferramentas oficiais de PDF (juntar, dividir, comprimir, organizar, girar, excluir, extrair, imagens/PDF, sobrepor, pôster, achatar, redimensionar, OCR, leitor dedicado, proteção e desbloqueio autorizado).',
  },
  {
    phase: 'Fase 3 · Ferramentas de Imagem',
    status: 'Concluída',
    detail: 'Estúdio Canvas API para redimensionar imagens preservando proporção e converter entre PNG, JPG e WebP em lote.',
  },
  {
    phase: 'Fase 4 · Gráfica e Pré-Impressão',
    status: 'Concluída',
    detail: 'Todas as ferramentas de gráfica operacionais: imposição N-Up, livreto grampo canoa, gabaritos, nesting 2D, marcas de corte em PDF e calculadoras de papel, custo, lombada, área (m²) e aproveitamento.',
  },
  {
    phase: 'Fase 5 · Expansão',
    status: 'Concluída',
    detail: 'Estúdio completo de imagens/design, compactação ZIP/conversão de arquivos, utilitários técnicos (QR Code, régua, calculadora, cubagem) e assistentes inteligentes offline.',
  },
  {
    phase: 'Fase 6 · Otimização e PWA',
    status: 'Ativa',
    detail: 'Code-splitting sob demanda (React.lazy + divisão de chunks), instalação PWA completa, cache offline e interface criativa em temas claro e escuro.',
  },
];

export const HubAboutView: React.FC = () => {
  const { aiApiReady } = useHub();
  const availableCount = HUB_TOOLS.filter(
    (t) => resolveEffectiveAvailability(t, aiApiReady) === 'disponivel'
  ).length;

  return (
    <div className="space-y-6 max-w-4xl">
      <section className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-6 space-y-4">
        <HubLogo />
        <p className="text-sm text-[#465A75] dark:text-[#CBE3F7] leading-relaxed max-w-2xl">
          O <strong>STALO HUB 1.0</strong> é uma plataforma criativa modular para documentos PDF, produção gráfica e pré-impressão, imagens, arquivos e utilitários — projetada com foco em velocidade, privacidade local no navegador e arquitetura expansível.
        </p>

        <div className="pt-4 border-t border-[#EDF6FB] dark:border-[#24395E] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#1B7F6B] dark:text-[#8DD4EB] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#10203A] dark:text-white">Processamento local</p>
              <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                Arquivos permanecem no seu dispositivo sem necessidade de cadastro.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <HardDrive className="w-4 h-4 text-[#57B8DC] dark:text-[#8DD4EB] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#10203A] dark:text-white">Persistência local</p>
              <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                Favoritos, preferências e histórico salvos via IndexedDB e LocalStorage.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Layers className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA] mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold text-[#10203A] dark:text-white font-mono tabular-nums">
                {availableCount} de {HUB_TOOLS.length} disponíveis
              </p>
              <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF]">
                Catálogo transparente com execução real.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-[24px] bg-white dark:bg-[#192948] border border-[#E4F2F9] dark:border-[#273C63] hub-card-shadow p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-[#9270E8] dark:text-[#A78BFA]" />
          <h2 className="text-sm sm:text-base font-extrabold text-[#10203A] dark:text-white">
            Arquitetura evolutiva por fases
          </h2>
        </div>

        <div className="divide-y divide-[#EDF6FB] dark:divide-[#24395E]">
          {ROADMAP_PHASES.map((item) => (
            <div key={item.phase} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-[#10203A] dark:text-white">
                  {item.phase}
                </p>
                <p className="text-xs text-[#5B6D85] dark:text-[#9FB4CF] leading-relaxed">
                  {item.detail}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9270E8] dark:text-[#A78BFA] shrink-0">
                {item.status === 'Ativa' || item.status === 'Concluída' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1B7F6B] dark:text-[#8DD4EB]" />
                ) : (
                  <Clock className="w-3.5 h-3.5 text-[#7E92AA]" />
                )}
                <span>{item.status}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
