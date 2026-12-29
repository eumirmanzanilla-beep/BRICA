export type PackageState = 'DRAFT' | 'CONFIRMED';
export type TemplateState = 'DRAFT' | 'CURRENT' | 'UNAVAILABLE';
export type ReferenceDataType = 'TEXT' | 'DATE' | 'AMOUNT' | 'NUMBER' | 'EMAIL';
export type ReferenceOrigin = 'WORK' | 'CLIENT' | 'ADDITIONAL';

export interface PackageTemplateDto {
  id: number;
  name: string;
  state: TemplateState;
  deleted: boolean;
}

export interface DocumentPackageDto {
  id: number;
  clientId: number | null;
  name: string;
  state: PackageState;
  revision: number;
  templates: PackageTemplateDto[];
  workId: number | null;
  ready: boolean;
  pinned: boolean;
  linkedClientIds: number[];
}

export interface DocumentTemplateDto {
  id: number;
  name: string;
  documentType: string;
  state: TemplateState;
  deleted: boolean;
  latestVersion: number | null;
  clientId: number | null;
  workId: number | null;
}

export interface VersionFieldDto {
  id: number;
  key: string;
  visibleName: string;
  marker: string;
  required: boolean;
}

export interface TemplateVersionDto {
  templateId: number;
  number: number;
  status: string;
  staticDocument: boolean;
  originalName: string;
  sha256: string;
  fields: VersionFieldDto[];
  analysisJson: string;
  name: string;
  deleted: boolean;
  current: boolean;
  registeredAt: string;
}

export interface CreatePackageTemplateResponse {
  documentPackage: DocumentPackageDto;
  template: DocumentTemplateDto;
}

export interface SavePackageRequest {
  clientId?: number | null;
  workId?: number | null;
  name: string;
  templateIds: number[];
  confirm: boolean;
}

export interface CreateTemplateInPackageRequest {
  name: string;
  documentType?: string | null;
}

export interface UpdateTemplateRequest {
  name: string;
  documentType?: string | null;
  state: TemplateState;
}

export interface ReferenceFieldDto {
  id: number;
  key: string;
  visibleName: string;
  type: ReferenceDataType;
  origin: ReferenceOrigin;
  sourcePath: string;
  description: string | null;
  systemDefined: boolean;
}

export interface ApprovedAttributeDto {
  id: string;
  label: string;
  type: ReferenceDataType;
  origin: ReferenceOrigin;
  sourcePath: string;
}

export interface CreateReferenceFieldRequest {
  key: string;
  visibleName?: string | null;
  attribute?: string | null;
  additionalType?: ReferenceDataType | null;
  description?: string | null;
}

export interface UpdateReferenceFieldRequest {
  visibleName: string;
  description?: string | null;
}
