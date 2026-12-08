export type RoutePath =
  | '/login'
  | '/inicio'
  | '/clientes'
  | '/cliente-ficha'
  | '/obras'
  | '/obra-registro'
  | '/obra-generacion'
  | '/obra-previsualizacion'
  | '/paquetes'
  | '/historial'
  | '/catalogo'
  | '/campo-referencial'
  | '/configuraciones';

export interface RouteState {
  path: RoutePath;
  id?: string;
  query: Record<string, string>;
}

export interface ClientContact {
  id: string;
  name: string;
  phone: string;
  email: string;
}

export interface Client {
  id: string;
  cif: string;
  name: string;
  representative: string;
  contacts: ClientContact[];
  linkedPackageIds: string[];
}

export type ObraStatus = 'En proceso' | 'Terminada' | 'En pausa';

export interface Obra {
  id: string;
  code: string;
  name: string;
  clientId: string;
  clientName: string;
  updatedAt: string;
  status: ObraStatus;
  pendingDocs: boolean;
  location: string;
  contractNumber: string;
  contractor: string;
  contractAmount: string;
  vat: string;
  startDate: string; // DD/MM/YYYY display
  startDateIso?: string; // YYYY-MM-DD for date input
  endDate: string;
  endDateIso?: string;
  description: string;
  contractFileName?: string;
  budgetFileName?: string;
  selectedPackageId?: string;
  docsCount?: number;
}

export interface DocSection {
  heading: string;
  paragraphs?: string[];
  table?: string[][];
}

export interface TemplateVersion {
  id: string;
  name: string;
  file: string;
  date: string;
  docTitle: string;
  docSubtitle?: string;
  sections: DocSection[];
}

export interface DocTemplate {
  id: string;
  name: string;
  vigente: boolean;
  updatedAt: string;
  versions: TemplateVersion[];
}

export interface DocPackage {
  id: string;
  name: string;
  pinned: boolean;
  updatedAt: string;
  clients: string[];
  templates: DocTemplate[];
}

export interface HistoryVersion {
  id: string;
  name: string;
  file: string;
  date: string;
  docTitle: string;
  docSubtitle?: string;
  sections: DocSection[];
}

export interface HistoryTemplate {
  id: string;
  name: string;
  confirmedAt: string;
  versions: HistoryVersion[];
}

export interface HistoryEntry {
  id: string;
  name: string;
  obra: string;
  expediente: string;
  confirmedAt: string;
  templates: HistoryTemplate[];
}

export interface ReferentialField {
  id: string;
  key: string;
  label: string;
  desc: string;
  type: 'Texto' | 'Fecha' | 'Importe (€)' | 'Número' | 'Correo';
}

export interface GenerationValidationError {
  severity: 'Error crítico' | 'Advertencia';
  isDanger: boolean;
  file: string;
  title: string;
  desc: string;
  hint: string;
}
