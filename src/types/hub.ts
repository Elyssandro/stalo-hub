import { ViewMode, PdfToolId } from '../types';

export type HubSectionId =
  | 'inicio'
  | 'todas_ferramentas'
  | 'estudios'
  | 'pdf_documentos'
  | 'grafica_impressao'
  | 'imagens_design'
  | 'arquivos'
  | 'utilitarios'
  | 'analise_producao'
  | 'favoritos'
  | 'historico'
  | 'configuracoes'
  | 'admin'
  | 'sobre';


export type HubCategoryId =
  | 'estudios'
  | 'pdf_documentos'
  | 'grafica_impressao'
  | 'imagens_design'
  | 'arquivos'
  | 'utilitarios'
  | 'analise_producao';

export type ToolAvailability = 'disponivel' | 'em_desenvolvimento' | 'indisponivel';

export type ImageDesignToolMode =
  | 'compress'
  | 'crop'
  | 'rotate'
  | 'custom_canvas'
  | 'palette'
  | 'gradient'
  | 'extract_colors'
  | 'presets';

export type FilesToolMode =
  | 'zip'
  | 'unzip'
  | 'organizer'
  | 'viewer'
  | 'converter'
  | 'manager';

export type UtilityToolMode =
  | 'calculator'
  | 'units'
  | 'percentage'
  | 'area'
  | 'volume'
  | 'qrcode'
  | 'ruler'
  | 'paper_sizes'
  | 'color_converter';

export type AiAssistantToolMode =
  | 'print_suggestion'
  | 'file_analysis'
  | 'format_id';

export type PdfAdvancedToolMode =
  | 'sobrepor'
  | 'redimensionar_paginas'
  | 'extrair_imagens'
  | 'extrair_texto'
  | 'poster'
  | 'dividir_paginas_duplas'
  | 'achatar'
  | 'tons_cinza'
  | 'metadados'
  | 'remover_metadados'
  | 'otimizar_web'
  | 'color_bars';

export type HubToolTarget =
  | { kind: 'view'; view: ViewMode }
  | { kind: 'pdf_tool'; toolId: PdfToolId }
  | { kind: 'pdf_advanced_tool'; mode: PdfAdvancedToolMode }
  | { kind: 'viewer' }
  | { kind: 'image_tool'; mode: 'resize' | 'png' | 'jpg' | 'webp' }
  | { kind: 'image_design_tool'; mode: ImageDesignToolMode }
  | {
      kind: 'grafica_calc';
      calcId: 'papel' | 'custo' | 'lombada' | 'area' | 'aproveitamento_material';
    }
  | { kind: 'crop_marks' }
  | { kind: 'files_tool'; mode: FilesToolMode }
  | { kind: 'utility_tool'; mode: UtilityToolMode }
  | { kind: 'ai_assistant_tool'; mode: AiAssistantToolMode }
  | { kind: 'studio'; studioId: 'agenda' | 'card_cutter' | 'baralho' };

export interface HubToolDefinition {
  id: string;
  name: string;
  category: HubCategoryId;
  description: string;
  iconName: string;
  availability: ToolAvailability;
  availabilityReason?: string;
  keywords: string[];
  offlineCapable: boolean;
  phaseLabel: string;
  popular?: boolean;
  requiresApi?: boolean;
  target?: HubToolTarget;
}

export interface HubCategoryMeta {
  id: HubCategoryId;
  title: string;
  shortTitle: string;
  description: string;
  iconName: string;
  accentClass: string;
}

export interface HubHistoryEntry {
  id: string;
  toolId: string;
  toolName: string;
  category: HubCategoryId;
  timestamp: string;
  filesCount: number;
  status: 'sucesso' | 'aberto' | 'erro';
  detail?: string;
}

export interface HubSessionArtifact {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  toolId: string;
  toolName: string;
  createdAt: string;
  downloadUrl: string;
  thumbnailUrl?: string;
}

export type AppearanceMode = 'classic' | 'liquid' | 'liquid-webgl';
export type ThemeMode = 'dark' | 'light' | 'midnight';

export interface HubSettings {
  theme: ThemeMode;
  appearance: AppearanceMode;
  glassIntensity: number;
  accentColor: string;
  animationIntensity: number;
  reduceEffects: boolean;
  bentoOrder: string[];
  hiddenBentoBlocks: string[];
  language: 'pt-BR';
  sidebarCollapsed: boolean;
  saveHistory: boolean;
  compactCards: boolean;
  maxUploadHintMb: number;
}

export interface HubNotification {
  id: string;
  title: string;
  message: string;
  level: 'info' | 'warning';
  timestamp: string;
}
