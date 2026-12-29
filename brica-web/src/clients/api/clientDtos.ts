export interface ClientContactDto {
  id: number;
  name: string;
  phone: string;
  email: string;
}

export interface ClientContactInput {
  id?: number;
  name: string;
  phone: string;
  email: string;
}

export interface LinkedPackageSummaryDto {
  id: number;
  name: string;
  ready: boolean;
  activeTemplateCount: number;
}

export interface ClientDto {
  id: number;
  name: string;
  legalRepresentative: string;
  documentName: string | null;
  revision: string;
  contacts: ClientContactDto[];
  workCount: number;
  linkedPackageIds: number[];
  linkedPackages: LinkedPackageSummaryDto[];
}

export interface CreateClientRequest {
  name: string;
  legalRepresentative: string;
  documentName?: string | null;
  contacts?: ClientContactInput[];
  linkedPackageIds?: number[];
}

export interface UpdateClientRequest {
  name: string;
  legalRepresentative: string;
  documentName?: string | null;
  contacts?: ClientContactInput[];
  linkedPackageIds?: number[];
}
