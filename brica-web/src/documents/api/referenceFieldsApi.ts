import {
  buildQueryString,
  requestJson,
  requestList,
  requestVoid,
  type JsonResult,
  type PaginatedListResult,
} from '../../core/http/apiClient';
import type {
  ApprovedAttributeDto,
  CreateReferenceFieldRequest,
  ReferenceFieldDto,
  UpdateReferenceFieldRequest,
} from './documentDtos';

export interface ListReferenceFieldsParams {
  page?: number;
  size?: number;
  q?: string;
}

export async function listReferenceFields(
  params: ListReferenceFieldsParams = {},
): Promise<PaginatedListResult<ReferenceFieldDto>> {
  const qs = buildQueryString({
    page: params.page ?? 0,
    size: params.size ?? 20,
    q: params.q?.trim() || undefined,
  });
  return requestList<ReferenceFieldDto>(`/reference-fields${qs}`);
}

export async function getReferenceField(id: number): Promise<ReferenceFieldDto> {
  const { data } = await requestJson<ReferenceFieldDto>(`/reference-fields/${id}`);
  return data;
}

export async function listApprovedAttributes(): Promise<ApprovedAttributeDto[]> {
  const { data } = await requestJson<ApprovedAttributeDto[]>('/document-attributes');
  return data;
}

export async function createReferenceField(payload: CreateReferenceFieldRequest): Promise<JsonResult<ReferenceFieldDto>> {
  return requestJson<ReferenceFieldDto>('/reference-fields', {
    method: 'POST',
    body: payload,
  });
}

export async function updateReferenceField(
  id: number,
  payload: UpdateReferenceFieldRequest,
): Promise<JsonResult<ReferenceFieldDto>> {
  return requestJson<ReferenceFieldDto>(`/reference-fields/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export async function deleteReferenceField(id: number): Promise<void> {
  await requestVoid(`/reference-fields/${id}`, {
    method: 'DELETE',
  });
}
