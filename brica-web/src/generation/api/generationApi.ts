import {
  buildQueryString,
  requestBlob,
  requestJson,
  requestList,
  requestVoid,
  type BlobDownloadResult,
  type JsonResult,
  type PaginatedListResult,
} from '../../core/http/apiClient';
import type {
  DocumentPreviewDto,
  GenerationDto,
  HistoryItemDto,
  PackageOptionDto,
  ResolvedDocumentDto,
  ResolveSelectionRequest,
  ReviewGenerationRequest,
  SourceChangesDto,
  StartGenerationRequest,
} from './generationDtos';

export interface ListHistoryParams {
  page?: number;
  size?: number;
  includeDeleted?: boolean;
}

export async function listDocumentOptions(workId: number, page = 0, size = 50): Promise<PackageOptionDto[]> {
  const qs = buildQueryString({ page, size });
  const { data } = await requestJson<PackageOptionDto[]>(`/works/${workId}/document-options${qs}`);
  return data;
}

export async function resolveDocumentSelection(
  workId: number,
  payload: ResolveSelectionRequest,
): Promise<ResolvedDocumentDto[]> {
  const { data } = await requestJson<ResolvedDocumentDto[]>(`/works/${workId}/document-selection/resolve`, {
    method: 'POST',
    body: payload,
  });
  return data;
}

export async function listWorkGenerations(workId: number, page = 0, size = 50): Promise<GenerationDto[]> {
  const qs = buildQueryString({ page, size });
  const { data } = await requestJson<GenerationDto[]>(`/works/${workId}/generations${qs}`);
  return data;
}

export async function startGeneration(
  workId: number,
  payload: StartGenerationRequest,
): Promise<JsonResult<GenerationDto>> {
  return requestJson<GenerationDto>(`/works/${workId}/generations`, {
    method: 'POST',
    body: payload,
  });
}

export async function getGeneration(workId: number, generationId: number): Promise<JsonResult<GenerationDto>> {
  return requestJson<GenerationDto>(`/works/${workId}/generations/${generationId}`);
}

export async function discardGeneration(workId: number, generationId: number, etag: string): Promise<void> {
  await requestVoid(`/works/${workId}/generations/${generationId}`, {
    method: 'DELETE',
    ifMatch: etag,
  });
}

export async function getSourceChanges(workId: number, generationId: number): Promise<SourceChangesDto> {
  const { data } = await requestJson<SourceChangesDto>(`/works/${workId}/generations/${generationId}/review`);
  return data;
}

export async function reviewGeneration(
  workId: number,
  generationId: number,
  payload: ReviewGenerationRequest,
  etag: string,
): Promise<JsonResult<GenerationDto>> {
  return requestJson<GenerationDto>(`/works/${workId}/generations/${generationId}/review`, {
    method: 'PUT',
    body: payload,
    ifMatch: etag,
  });
}

export async function confirmGeneration(
  workId: number,
  generationId: number,
  substitutionsReviewed: boolean,
  etag: string,
): Promise<JsonResult<GenerationDto>> {
  return requestJson<GenerationDto>(`/works/${workId}/generations/${generationId}/confirmation`, {
    method: 'POST',
    body: { substitutionsReviewed },
    ifMatch: etag,
  });
}

export async function previewDraftDocument(
  workId: number,
  generationId: number,
  documentId: number,
): Promise<DocumentPreviewDto> {
  const { data } = await requestJson<DocumentPreviewDto>(
    `/works/${workId}/generations/${generationId}/documents/${documentId}/preview`,
  );
  return data;
}

export async function previewOutputDocument(
  workId: number,
  generationId: number,
  documentId: number,
): Promise<DocumentPreviewDto> {
  const { data } = await requestJson<DocumentPreviewDto>(
    `/works/${workId}/generations/${generationId}/documents/${documentId}/output-preview`,
  );
  return data;
}

export async function downloadDraftDocument(
  workId: number,
  generationId: number,
  documentId: number,
): Promise<BlobDownloadResult> {
  return requestBlob(`/works/${workId}/generations/${generationId}/documents/${documentId}/draft-file`);
}

export async function downloadFinalDocument(
  workId: number,
  generationId: number,
  documentId: number,
): Promise<BlobDownloadResult> {
  return requestBlob(`/works/${workId}/generations/${generationId}/documents/${documentId}/file`);
}

export async function downloadGenerationZip(
  workId: number,
  generationId: number,
  documentIds: number[],
): Promise<BlobDownloadResult> {
  const search = new URLSearchParams();
  for (const id of documentIds) {
    search.append('documentId', String(id));
  }
  return requestBlob(`/works/${workId}/generations/${generationId}/downloads?${search.toString()}`);
}

export async function listGlobalHistory(params: ListHistoryParams = {}): Promise<PaginatedListResult<HistoryItemDto>> {
  const qs = buildQueryString({
    page: params.page ?? 0,
    size: params.size ?? 20,
    includeDeleted: params.includeDeleted ? true : false,
  });
  return requestList<HistoryItemDto>(`/generations${qs}`);
}
