import {
  buildQueryString,
  requestBlob,
  requestJson,
  requestList,
  requestMultipart,
  requestVoid,
  type BlobDownloadResult,
  type JsonResult,
  type PaginatedListResult,
} from '../../core/http/apiClient';
import type {
  CreatePackageTemplateResponse,
  CreateTemplateInPackageRequest,
  DocumentPackageDto,
  DocumentTemplateDto,
  SavePackageRequest,
  TemplateVersionDto,
  UpdateTemplateRequest,
} from './documentDtos';

export interface ListPackagesParams {
  page?: number;
  size?: number;
  clientId?: number;
  workId?: number;
  q?: string;
}

export async function listPackages(params: ListPackagesParams = {}): Promise<PaginatedListResult<DocumentPackageDto>> {
  const qs = buildQueryString({
    page: params.page ?? 0,
    size: params.size ?? 20,
    clientId: params.clientId,
    workId: params.workId,
    q: params.q?.trim() || undefined,
  });
  return requestList<DocumentPackageDto>(`/document-packages${qs}`);
}

export async function getPackage(id: number): Promise<JsonResult<DocumentPackageDto>> {
  return requestJson<DocumentPackageDto>(`/document-packages/${id}`);
}

export async function createPackage(payload: SavePackageRequest): Promise<JsonResult<DocumentPackageDto>> {
  return requestJson<DocumentPackageDto>('/document-packages', {
    method: 'POST',
    body: payload,
  });
}

export async function updatePackage(
  id: number,
  payload: SavePackageRequest,
  etag: string,
): Promise<JsonResult<DocumentPackageDto>> {
  return requestJson<DocumentPackageDto>(`/document-packages/${id}`, {
    method: 'PUT',
    body: payload,
    ifMatch: etag,
  });
}

export async function pinPackage(
  id: number,
  pinned: boolean,
  etag: string,
): Promise<JsonResult<DocumentPackageDto>> {
  return requestJson<DocumentPackageDto>(`/document-packages/${id}/pin`, {
    method: 'PUT',
    body: { pinned },
    ifMatch: etag,
  });
}

export async function updatePackageClients(
  id: number,
  clientIds: number[],
  etag: string,
): Promise<JsonResult<DocumentPackageDto>> {
  return requestJson<DocumentPackageDto>(`/document-packages/${id}/clients`, {
    method: 'PUT',
    body: { clientIds },
    ifMatch: etag,
  });
}

export async function deletePackage(id: number, etag: string): Promise<void> {
  await requestVoid(`/document-packages/${id}`, {
    method: 'DELETE',
    ifMatch: etag,
  });
}

export async function createPackageTemplate(
  packageId: number,
  payload: CreateTemplateInPackageRequest,
  etag: string,
): Promise<JsonResult<CreatePackageTemplateResponse>> {
  return requestJson<CreatePackageTemplateResponse>(`/document-packages/${packageId}/templates`, {
    method: 'POST',
    body: payload,
    ifMatch: etag,
  });
}

export async function getTemplate(id: number): Promise<JsonResult<DocumentTemplateDto>> {
  return requestJson<DocumentTemplateDto>(`/document-templates/${id}`);
}

export async function updateTemplate(
  id: number,
  payload: UpdateTemplateRequest,
): Promise<JsonResult<DocumentTemplateDto>> {
  return requestJson<DocumentTemplateDto>(`/document-templates/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function deleteTemplate(id: number): Promise<void> {
  await requestVoid(`/document-templates/${id}`, {
    method: 'DELETE',
  });
}

export async function listTemplateVersions(templateId: number): Promise<TemplateVersionDto[]> {
  const { data } = await requestJson<TemplateVersionDto[]>(`/document-templates/${templateId}/versions`);
  return data;
}

export async function getTemplateVersion(templateId: number, number: number): Promise<TemplateVersionDto> {
  const { data } = await requestJson<TemplateVersionDto>(`/document-templates/${templateId}/versions/${number}`);
  return data;
}

export async function registerTemplateVersionDirect(
  templateId: number,
  params: { file: File; name: string; confirmationId: string },
): Promise<JsonResult<TemplateVersionDto>> {
  const form = new FormData();
  form.append('file', params.file);
  form.append('name', params.name);
  form.append('confirmationId', params.confirmationId);
  return requestMultipart<TemplateVersionDto>(`/document-templates/${templateId}/versions/direct`, form);
}

export async function renameTemplateVersion(
  templateId: number,
  number: number,
  name: string,
): Promise<JsonResult<TemplateVersionDto>> {
  return requestJson<TemplateVersionDto>(`/document-templates/${templateId}/versions/${number}/name`, {
    method: 'PUT',
    body: { name },
  });
}

export async function changeTemplateVersionAvailability(
  templateId: number,
  number: number,
  current: boolean,
): Promise<JsonResult<TemplateVersionDto>> {
  return requestJson<TemplateVersionDto>(`/document-templates/${templateId}/versions/${number}/availability`, {
    method: 'PUT',
    body: { current },
  });
}

export async function deleteTemplateVersion(templateId: number, number: number): Promise<void> {
  await requestVoid(`/document-templates/${templateId}/versions/${number}`, {
    method: 'DELETE',
  });
}

export async function downloadTemplateVersionFile(templateId: number, number: number): Promise<BlobDownloadResult> {
  return requestBlob(`/document-templates/${templateId}/versions/${number}/file`);
}
