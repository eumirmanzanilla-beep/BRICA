export type WorkStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD' | 'CANCELLED';

export interface WorkDto {
  id: number;
  clientId: number;
  name: string;
  location: string | null;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  documentName: string | null;
  deleted: boolean;
  clientName: string;
  clientDeleted: boolean;
  status: WorkStatus;
  updatedAt: string;
  hasPendingDocs: boolean;
}

export interface DocumentInformationDto {
  contractNumber: string | null;
  contractor: string | null;
  contractedAmount: number | null;
  amountBeforeTax: number | null;
  taxAmount: number | null;
  startDate: string | null;
  endDate: string | null;
  actualEndDate: string | null;
  status: WorkStatus;
  additionalValues: Record<string, string>;
}

export interface WorkCompleteInfoDto {
  work: WorkDto;
  documentInformation: DocumentInformationDto;
}

export interface CreateWorkRequest {
  clientId: number;
  name: string;
  location?: string | null;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}

export interface DocumentInformationInput {
  contractNumber?: string | null;
  contractor?: string | null;
  contractedAmount?: number | null;
  amountBeforeTax?: number | null;
  taxAmount?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  actualEndDate?: string | null;
  status: WorkStatus;
  additionalValues: Record<string, string>;
}

export interface UpdateWorkCompleteRequest {
  name: string;
  location?: string | null;
  description?: string | null;
  documentInformation: DocumentInformationInput;
}

export type WorkAttachmentKind = 'CONTRACT' | 'BASE_BUDGET';

export interface WorkAttachmentDto {
  id: number;
  kind: WorkAttachmentKind;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
}
