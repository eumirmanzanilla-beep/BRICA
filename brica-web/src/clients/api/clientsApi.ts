import { buildQueryString, requestJson, requestList, requestVoid, type JsonResult, type PaginatedListResult } from '../../core/http/apiClient';
import type { ClientDto, CreateClientRequest, UpdateClientRequest } from './clientDtos';

export interface ListClientsParams {
  page?: number;
  size?: number;
  q?: string;
}

export async function listClients(params: ListClientsParams = {}): Promise<PaginatedListResult<ClientDto>> {
  const qs = buildQueryString({
    page: params.page ?? 0,
    size: params.size ?? 20,
    q: params.q?.trim() || undefined,
  });
  return requestList<ClientDto>(`/clients${qs}`);
}

export async function getClient(id: number): Promise<JsonResult<ClientDto>> {
  return requestJson<ClientDto>(`/clients/${id}`);
}

export async function createClient(payload: CreateClientRequest): Promise<JsonResult<ClientDto>> {
  return requestJson<ClientDto>('/clients', {
    method: 'POST',
    body: payload,
  });
}

export async function updateClient(
  id: number,
  payload: UpdateClientRequest,
  etag: string,
): Promise<JsonResult<ClientDto>> {
  return requestJson<ClientDto>(`/clients/${id}`, {
    method: 'PUT',
    body: payload,
    ifMatch: etag,
  });
}

export async function updateClientDocumentName(
  id: number,
  documentName: string,
  etag: string,
): Promise<JsonResult<ClientDto>> {
  return requestJson<ClientDto>(`/clients/${id}/document-name`, {
    method: 'PUT',
    body: { documentName },
    ifMatch: etag,
  });
}

export async function deleteClient(id: number, etag: string): Promise<void> {
  await requestVoid(`/clients/${id}`, {
    method: 'DELETE',
    ifMatch: etag,
  });
}
