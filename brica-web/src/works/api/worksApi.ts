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
  CreateWorkRequest,
  UpdateWorkCompleteRequest,
  WorkAttachmentDto,
  WorkAttachmentKind,
  WorkCompleteInfoDto,
  WorkDto,
} from './workDtos';

export interface ListWorksParams {
  page?: number;
  size?: number;
  q?: string;
  clientId?: number;
  includeDeleted?: boolean;
}

export async function listWorks(params: ListWorksParams = {}): Promise<PaginatedListResult<WorkDto>> {
  const qs = buildQueryString({
    page: params.page ?? 0,
    size: params.size ?? 20,
    q: params.q?.trim() || undefined,
    clientId: params.clientId,
    includeDeleted: params.includeDeleted ? true : undefined,
  });
  return requestList<WorkDto>(`/works${qs}`);
}

export async function getWork(id: number): Promise<JsonResult<WorkDto>> {
  return requestJson<WorkDto>(`/works/${id}`);
}

export async function getWorkInformation(id: number): Promise<JsonResult<WorkCompleteInfoDto>> {
  return requestJson<WorkCompleteInfoDto>(`/works/${id}/information`);
}

export async function createWork(payload: CreateWorkRequest): Promise<JsonResult<WorkDto>> {
  return requestJson<WorkDto>('/works', {
    method: 'POST',
    body: payload,
  });
}

export async function updateWorkInformation(
  id: number,
  payload: UpdateWorkCompleteRequest,
  etag: string,
): Promise<JsonResult<WorkCompleteInfoDto>> {
  return requestJson<WorkCompleteInfoDto>(`/works/${id}/information`, {
    method: 'PUT',
    body: payload,
    ifMatch: etag,
  });
}

export async function updateWorkDocumentName(
  id: number,
  documentName: string,
  etag: string,
): Promise<JsonResult<WorkDto>> {
  return requestJson<WorkDto>(`/works/${id}/document-name`, {
    method: 'PUT',
    body: { documentName },
    ifMatch: etag,
  });
}

export async function deleteWork(id: number): Promise<void> {
  await requestVoid(`/works/${id}`, {
    method: 'DELETE',
  });
}

export async function listWorkAttachments(workId: number, page = 0, size = 50): Promise<WorkAttachmentDto[]> {
  const qs = buildQueryString({ page, size });
  const { data } = await requestJson<WorkAttachmentDto[]>(`/works/${workId}/attachments${qs}`);
  return data;
}

export async function uploadWorkAttachment(
  workId: number,
  kind: WorkAttachmentKind,
  file: File,
): Promise<JsonResult<WorkAttachmentDto>> {
  const form = new FormData();
  form.append('kind', kind);
  form.append('file', file);
  return requestMultipart<WorkAttachmentDto>(`/works/${workId}/attachments`, form);
}

export async function downloadWorkAttachment(workId: number, attachmentId: number): Promise<BlobDownloadResult> {
  return requestBlob(`/works/${workId}/attachments/${attachmentId}/file`);
}

export async function deleteWorkAttachment(workId: number, attachmentId: number): Promise<void> {
  await requestVoid(`/works/${workId}/attachments/${attachmentId}`, {
    method: 'DELETE',
  });
}
