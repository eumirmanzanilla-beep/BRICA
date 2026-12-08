import { clientConfig } from '../../config/clientConfig';
import { NetworkUnavailableError, parseProblemResponse } from './apiProblem';

export interface CsrfToken {
  headerName: string;
  token: string;
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  ifMatch?: string | null;
  signal?: AbortSignal;
  skipUnauthorizedHandler?: boolean;
}

export interface JsonResult<T> {
  data: T;
  etag: string | null;
  status: number;
  headers: Headers;
}

export interface PaginatedListResult<T> {
  items: T[];
  total: number;
  headers: Headers;
}

export interface BlobDownloadResult {
  blob: Blob;
  filename: string | null;
  mimeType: string;
}

let activeCsrf: CsrfToken | null = null;
let onUnauthorized: (() => void) | null = null;

export function setCsrfToken(token: CsrfToken | null): void {
  activeCsrf = token;
}

export function getCsrfToken(): CsrfToken | null {
  return activeCsrf;
}

export function clearCsrfToken(): void {
  activeCsrf = null;
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

function resolveApiUrl(path: string): string {
  if (path.startsWith('/api/')) {
    return path;
  }
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${clientConfig.API_BASE_PATH}${normalized}`;
}

async function executeFetch(path: string, options: ApiRequestOptions = {}): Promise<Response> {
  const method = options.method ?? 'GET';
  const headers = new Headers(options.headers);

  if (method !== 'GET' && activeCsrf) {
    headers.set(activeCsrf.headerName, activeCsrf.token);
  }
  if (options.ifMatch) {
    headers.set('If-Match', options.ifMatch);
  }

  let bodyInit: BodyInit | undefined;
  if (options.body instanceof FormData || options.body instanceof URLSearchParams || typeof options.body === 'string') {
    bodyInit = options.body;
  } else if (options.body !== undefined) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    bodyInit = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(resolveApiUrl(path), {
      method,
      headers,
      body: bodyInit,
      credentials: 'same-origin',
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new NetworkUnavailableError();
  }

  if (response.status === 401 && !options.skipUnauthorizedHandler) {
    onUnauthorized?.();
  }

  if (!response.ok) {
    throw await parseProblemResponse(response);
  }

  return response;
}

export async function requestJson<T>(path: string, options: ApiRequestOptions = {}): Promise<JsonResult<T>> {
  const response = await executeFetch(path, options);
  const data = (await response.json()) as T;
  return {
    data,
    etag: response.headers.get('ETag'),
    status: response.status,
    headers: response.headers,
  };
}

export async function requestList<T>(path: string, options: ApiRequestOptions = {}): Promise<PaginatedListResult<T>> {
  const response = await executeFetch(path, options);
  const items = (await response.json()) as T[];
  const rawTotal = response.headers.get('X-Total-Count');
  const parsedTotal = rawTotal !== null ? Number(rawTotal) : Number.NaN;
  return {
    items,
    total: Number.isFinite(parsedTotal) && parsedTotal >= 0 ? parsedTotal : items.length,
    headers: response.headers,
  };
}

export async function requestVoid(path: string, options: ApiRequestOptions = {}): Promise<void> {
  await executeFetch(path, options);
}

export async function requestFormUrlEncoded<T>(
  path: string,
  params: Record<string, string>,
  options: Omit<ApiRequestOptions, 'body'> = {},
): Promise<JsonResult<T>> {
  const encoded = new URLSearchParams(params);
  return requestJson<T>(path, {
    ...options,
    method: options.method ?? 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      ...options.headers,
    },
    body: encoded,
  });
}

export async function requestMultipart<T>(
  path: string,
  formData: FormData,
  options: Omit<ApiRequestOptions, 'body'> = {},
): Promise<JsonResult<T>> {
  return requestJson<T>(path, {
    ...options,
    method: options.method ?? 'POST',
    body: formData,
  });
}

export async function requestBlob(path: string, options: ApiRequestOptions = {}): Promise<BlobDownloadResult> {
  const response = await executeFetch(path, options);
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition');
  return {
    blob,
    filename: extractFilename(disposition),
    mimeType: response.headers.get('Content-Type') ?? blob.type ?? 'application/octet-stream',
  };
}

export function extractFilename(disposition: string | null): string | null {
  if (!disposition) {
    return null;
  }
  const utf8Match = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(disposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const quotedMatch = /filename\s*=\s*"([^"]+)"/i.exec(disposition);
  if (quotedMatch?.[1]) {
    return quotedMatch[1];
  }
  const plainMatch = /filename\s*=\s*([^;]+)/i.exec(disposition);
  return plainMatch?.[1]?.trim() ?? null;
}

export function buildQueryString(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : '';
}
