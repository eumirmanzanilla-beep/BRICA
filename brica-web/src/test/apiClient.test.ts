import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearCsrfToken,
  getCsrfToken,
  requestJson,
  requestList,
  setCsrfToken,
  setUnauthorizedHandler,
} from '../core/http/apiClient';
import { ApiProblemError } from '../core/http/apiProblem';

describe('apiClient', () => {
  beforeEach(() => {
    clearCsrfToken();
    setUnauthorizedHandler(null);
    vi.restoreAllMocks();
  });

  it('reads X-Total-Count on requestList and attaches CSRF and If-Match headers on mutations', async () => {
    setCsrfToken({ headerName: 'X-CSRF-TOKEN', token: 'tok-123' });

    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 1, name: 'Obra Alpha' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json', 'X-Total-Count': '42' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 1, name: 'Obra Editada' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json', ETag: '"rev-2"' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const listResult = await requestList<{ id: number; name: string }>('/works?page=0&size=20');
    expect(listResult.items).toHaveLength(1);
    expect(listResult.total).toBe(42);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/v1/works?page=0&size=20',
      expect.objectContaining({ method: 'GET', credentials: 'same-origin' }),
    );

    const putResult = await requestJson<{ id: number; name: string }>('/works/1/general-information', {
      method: 'PUT',
      ifMatch: '"rev-1"',
      body: { name: 'Obra Editada' },
    });
    expect(putResult.etag).toBe('"rev-2"');
    expect(putResult.data.name).toBe('Obra Editada');

    const secondInit = fetchMock.mock.calls[1]?.[1];
    const sentHeaders = new Headers(secondInit?.headers);
    expect(sentHeaders.get('X-CSRF-TOKEN')).toBe('tok-123');
    expect(sentHeaders.get('If-Match')).toBe('"rev-1"');
    expect(sentHeaders.get('Content-Type')).toBe('application/json');
    expect(getCsrfToken()?.token).toBe('tok-123');
  });

  it('parses ProblemDetail with diagnostics[] and invokes unauthorized callback on 401', async () => {
    const unauthorized = vi.fn();
    setUnauthorizedHandler(unauthorized);

    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 400,
            code: 'INVALID_TEMPLATE',
            title: 'Plantilla inválida',
            detail: 'Corrige los marcadores señalados.',
            suggestion: 'Revisa las llaves.',
            diagnostics: [
              {
                code: 'UNKNOWN_MARKER',
                location: 'word/document.xml:p2',
                marker: '{{NO_EXISTE}}',
                message: 'Clave no registrada: NO_EXISTE',
              },
            ],
          }),
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            status: 401,
            code: 'AUTHENTICATION_REQUIRED',
            detail: 'Inicia sesión nuevamente.',
          }),
          { status: 401, headers: { 'Content-Type': 'application/problem+json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(requestJson('/document-templates/1/versions/direct', { method: 'POST' })).rejects.toMatchObject({
      name: 'ApiProblemError',
      status: 400,
      code: 'INVALID_TEMPLATE',
      diagnostics: [
        expect.objectContaining({
          code: 'UNKNOWN_MARKER',
          marker: '{{NO_EXISTE}}',
        }),
      ],
    });
    expect(unauthorized).not.toHaveBeenCalled();

    await expect(requestJson('/clients')).rejects.toBeInstanceOf(ApiProblemError);
    expect(unauthorized).toHaveBeenCalledTimes(1);
  });
});
