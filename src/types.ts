export type ViewMode = 
  | 'inicio' 
  | 'medidas' 
  | 'folha' 
  | 'livreto'
  | 'combinar' 
  | 'gabaritos' 
  | 'aproveitamento' 
  | 'nesting'
  | 'ferramentas_pdf';

export type PdfCategory = 
  | 'organizacao'
  | 'otimizacao'
  | 'converter_para'
  | 'converter_de'
  | 'edicao'
  | 'seguranca'
  | 'analise'
  | 'fluxos'
  | 'ia';

export type PdfToolId =
  // Organização
  | 'juntar'
  | 'dividir'
  | 'remover_paginas'
  | 'extrair_paginas'
  | 'organizar'
  | 'digitalizar'
  // Otimização
  | 'comprimir'
  | 'reparar'
  | 'ocr'
  // Converter para PDF
  | 'jpg_para_pdf'
  | 'word_para_pdf'
  | 'ppt_para_pdf'
  | 'excel_para_pdf'
  | 'html_para_pdf'
  // Converter de PDF
  | 'pdf_para_jpg'
  | 'pdf_para_word'
  | 'pdf_para_ppt'
  | 'pdf_para_excel'
  | 'pdf_para_pdfa'
  // Edição
  | 'rodar'
  | 'numerar_paginas'
  | 'marca_dagua'
  | 'recortar'
  | 'editar'
  | 'formularios'
  // Segurança
  | 'desbloquear'
  | 'proteger'
  | 'assinar'
  | 'ocultar'
  | 'comparar'
  // Análise e extração local
  | 'resumir_pdf'
  | 'pdf_para_markdown'
  // Fluxos de trabalho
  | 'fluxos_trabalho';

export type ThemeMode = 'dark' | 'light';

export type SyncStatus = 'synced' | 'syncing' | 'offline' | 'error';

export interface FileItem {
  id: string;
  name: string;
  kind: 'pdf' | 'img';
  b: ArrayBuffer;
  pages: number;
  type?: string;
  sizeBytes?: number;
  format?: 'pdf' | 'png' | 'jpg' | 'webp' | 'gif' | 'bmp' | 'tiff';
}

export type UnitKey = 'mm' | 'cm' | 'm' | 'in' | 'pt' | 'pc' | 'px';

export interface UnitInfo {
  key: UnitKey;
  label: string;
}

export type SheetFormat = 'A4' | 'A3' | 'SRA3' | 'Carta';

export interface ImpositionConfig {
  sheetFormat: SheetFormat;
  pagesPerSheet: number;
  repeatCount: number;
  marginMm: number;
  gapMm: number;
  cutMarks: boolean;
  autoRotate: boolean;
}

export interface PaperSize {
  name: string;
  widthMm: number;
  heightMm: number;
  category?: 'iso' | 'grafica' | 'comunicacao';
}

export interface GabaritoPreset {
  id: string;
  name: string;
  category: string;
  widthMm: number;
  heightMm: number;
  defaultSangriaMm: number;
  defaultSegurancaMm: number;
  desc?: string;
}

export interface SheetCuttingOption {
  name: string;
  widthMm: number;
  heightMm: number;
}

export type UserRole = 
  | 'Designer Gráfico' 
  | 'Operador de Impressão' 
  | 'Pré-Impressão / CTP' 
  | 'Orçamentos / Atendimento'
  | 'Gerente de Produção';

// Local User Profile
export interface LocalUserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  role: UserRole;
  notes?: string;
  avatarColor?: string;
  createdAt?: string;
  lastLoginAt?: string;
}

// Backwards-compatible UserAccount alias
export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarColor: string;
  emailVerified?: boolean;
  createdAt: string;
}

export interface SavedImpositionProject {
  id: string;
  title: string;
  createdAt: string;
  sheetFormat: SheetFormat;
  pagesPerSheet: number;
  repeatCount: number;
  marginMm: number;
  gapMm: number;
  cutMarks: boolean;
  autoRotate: boolean;
  notes?: string;
}

export interface SavedGabarito {
  id: string;
  title: string;
  createdAt: string;
  widthMm: number;
  heightMm: number;
  sangriaMm: number;
  segurancaMm: number;
  notes?: string;
}

export interface SavedCalculation {
  id: string;
  title: string;
  createdAt: string;
  sheetName: string;
  sheetW: number;
  sheetH: number;
  pieceW: number;
  pieceH: number;
  totalPoses: number;
  utilizationPercent: number;
  qtdDesejada: number;
  folhasNecessarias: number;
}

export interface SavedAudit {
  id: string;
  title: string;
  createdAt: string;
  fileName: string;
  completedCount: number;
  totalCount: number;
  percentage: number;
  notes?: string;
}

export interface UserSavedData {
  impositionProjects: SavedImpositionProject[];
  customGabaritos: SavedGabarito[];
  calculations: SavedCalculation[];
  audits: SavedAudit[];
}

