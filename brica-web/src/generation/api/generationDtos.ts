import type { ReferenceDataType, ReferenceOrigin } from '../../documents/api/documentDtos';

export type GenerationStatus = 'DRAFT' | 'PROCESSING' | 'FINALIZED' | 'ERROR';
export type ResolutionStatus = 'PRESENT' | 'MISSING' | 'INVALID';

export interface TemplateOptionDto {
  id: number;
  name: string;
  documentType: string;
  version: number;
}

export interface PackageOptionDto {
  id: number;
  name: string;
  revision: number;
  templates: TemplateOptionDto[];
}

export interface SelectionInput {
  templateId: number;
  version: number;
}

export interface ResolveSelectionRequest {
  packageId: number;
  packageRevision: number;
  selections: SelectionInput[];
}

export interface ResolvedFieldDto {
  marker: string;
  key: string;
  type: ReferenceDataType;
  textValue: string | null;
  presentationValue: string | null;
  origin: ReferenceOrigin;
  required: boolean;
  status: ResolutionStatus;
}

export interface ResolvedDocumentDto {
  templateId: number;
  templateName: string;
  version: number;
  versionName: string;
  fileId: number;
  staticDocument: boolean;
  fields: ResolvedFieldDto[];
}

export interface SubstitutionRequestDto {
  documentId: number;
  key: string;
  proposedValue: string;
  reason: string;
}

export interface SubstitutionSnapshotDto {
  key: string;
  originalValue: string | null;
  proposedValue: string;
  reason: string;
  proposedBy: number;
  proposedAt: string;
}

export interface GenerationFieldViewDto {
  key: string;
  type: string;
  textValue: string | null;
  presentationValue: string | null;
  origin: string;
  required: boolean;
  status: ResolutionStatus | string;
  substitution: SubstitutionSnapshotDto | null;
}

export interface GenerationDocumentViewDto {
  id: number;
  templateId: number;
  templateName: string;
  version: number;
  versionName: string;
  outputName: string | null;
  fields: GenerationFieldViewDto[];
  substitutions: SubstitutionSnapshotDto[];
  substitutionsReviewed: boolean;
}

export interface GenerationDto {
  id: number;
  workId: number;
  packageId: number;
  packageRevision: number;
  state: GenerationStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
  failure: string | null;
  documents: GenerationDocumentViewDto[];
}

export interface HistoryItemDto {
  id: number;
  workId: number;
  workName: string;
  workDeleted: boolean;
  packageId: number;
  packageName: string | null;
  packageRevision: number;
  state: GenerationStatus;
  revision: number;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  documents: GenerationDocumentViewDto[];
}

export interface SourceFieldChangeDto {
  key: string;
  previousValue: string | null;
  previousStatus: string;
  previousOrigin: string;
  currentValue: string | null;
  currentStatus: string;
  currentOrigin: string;
}

export interface DocumentSourceChangeDto {
  documentId: number;
  templateName: string;
  fields: SourceFieldChangeDto[];
}

export interface SourceChangesDto {
  stale: boolean;
  documents: DocumentSourceChangeDto[];
}

export interface PreviewPageDto {
  pngBase64: string;
  width: number;
  height: number;
}

export interface DocumentPreviewDto {
  documentId: number;
  pages: PreviewPageDto[];
}

export interface StartGenerationRequest {
  creationKey: string;
  packageId: number;
  packageRevision: number;
  selections: SelectionInput[];
}

export interface ReviewGenerationRequest {
  refreshSource: boolean;
  substitutions?: SubstitutionRequestDto[];
}
