import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { setCsrfToken } from '../core/http/apiClient';
import { createQueryClient } from '../core/http/queryClient';
import { AuthSessionProvider } from '../core/http/serverSession';
import type { AccountAccess } from '../core/navigation/permissions';

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return new Response(JSON.stringify(body), { ...init, headers });
}

const ADMIN_ACCOUNT: AccountAccess = {
  id: 1,
  username: 'admin',
  name: 'Dirección',
  roleId: 1,
  roleName: 'Gerencial',
  enabled: true,
  permissions: [
    'CLIENTS_READ',
    'CLIENTS_WRITE',
    'WORKS_READ',
    'WORKS_WRITE',
    'DOCUMENT_CONFIG_ADMIN',
    'GENERATION_READ',
  ],
};

const READONLY_CLIENT_ACCOUNT: AccountAccess = {
  id: 2,
  username: 'practicante',
  name: 'Practicante',
  roleId: 3,
  roleName: 'Practicante',
  enabled: true,
  permissions: ['CLIENTS_READ', 'WORKS_READ'],
};

const SAMPLE_CLIENT = {
  id: 10,
  name: 'Constructora del Valle S.A. de C.V.',
  legalRepresentative: 'Ing. Laura Méndez',
  documentName: 'CONSTRUCTORA DEL VALLE SOCIEDAD ANONIMA',
  revision: '"rev-client-10"',
  contacts: [{ id: 101, name: 'Arq. Carlos Ruiz', phone: '55 1234 5678', email: 'carlos@valle.mx' }],
  workCount: 1,
  linkedPackageIds: [5],
  linkedPackages: [{ id: 5, name: 'Paquete Obra Pública', ready: true, activeTemplateCount: 2 }],
};

describe('ClientsPage y ClientDetailPage (Issue 04)', () => {
  beforeEach(() => {
    setCsrfToken(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function renderAt(path: string, queryClient = createQueryClient()) {
    return {
      queryClient,
      ...render(
        <QueryClientProvider client={queryClient}>
          <AuthSessionProvider>
            <MemoryRouter initialEntries={[path]}>
              <AppRoutes />
            </MemoryRouter>
          </AuthSessionProvider>
        </QueryClientProvider>,
      ),
    };
  }

  it('CA-05/CA-06: pagina con X-Total-Count, expande acordeón sin navegar y abre Ficha en visualización o edición', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/v1/auth/session') return jsonResponse(ADMIN_ACCOUNT);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-1' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url.startsWith('/api/v1/clients?')) {
        return jsonResponse([SAMPLE_CLIENT], { headers: { 'X-Total-Count': '25' } });
      }
      if (url.startsWith('/api/v1/works?') && url.includes('clientId=10')) {
        return jsonResponse(
          [
            {
              id: 77,
              clientId: 10,
              name: 'Puente Norte',
              location: 'CDMX',
              description: null,
              startDate: '2026-01-01',
              endDate: '2026-06-01',
              documentName: null,
              deleted: false,
              clientName: SAMPLE_CLIENT.name,
              clientDeleted: false,
              status: 'IN_PROGRESS',
              updatedAt: '2026-03-01T10:00:00Z',
              hasPendingDocs: false,
            },
          ],
          { headers: { 'X-Total-Count': '1' } },
        );
      }
      if (url === '/api/v1/clients/10') {
        return jsonResponse(SAMPLE_CLIENT, { headers: { ETag: '"rev-client-10"' } });
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/clientes');

    expect(await screen.findByText('25 clientes')).toBeInTheDocument();
    expect(screen.getByText('Mostrando página 1 de 2 (25 registros)')).toBeInTheDocument();

    // Expandir acordeón con chevron
    await user.click(screen.getByRole('button', { name: /Expandir detalle de Constructora del Valle/i }));
    expect(await screen.findByText('Puente Norte')).toBeInTheDocument();
    expect(screen.getByText('Arq. Carlos Ruiz')).toBeInTheDocument();

    // Clic en nombre abre Ficha en Modo visualización
    await user.click(screen.getByRole('link', { name: 'Constructora del Valle S.A. de C.V.' }));
    expect(await screen.findByText('Modo visualización')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Editar/i })).toBeInTheDocument();
  });

  it('CA-07/CA-08: valida correos, preserva documentName, persiste linkedPackageIds atómicamente, invalida caché y maneja 412', async () => {
    let putCalls = 0;
    const captured: { lastPutBody: Record<string, unknown> | null; lastIfMatch: string | null } = {
      lastPutBody: null,
      lastIfMatch: null,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url === '/api/v1/auth/session') return jsonResponse(ADMIN_ACCOUNT);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-2' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url === '/api/v1/clients/10' && method === 'GET') {
        return jsonResponse(SAMPLE_CLIENT, { headers: { ETag: '"rev-client-10"' } });
      }
      if (url.startsWith('/api/v1/works?') && url.includes('clientId=10')) {
        return jsonResponse([], { headers: { 'X-Total-Count': '0' } });
      }
      if (url.startsWith('/api/v1/document-packages?')) {
        return jsonResponse(
          [
            {
              id: 5,
              clientId: null,
              name: 'Paquete Obra Pública',
              state: 'CONFIRMED',
              revision: 1,
              templates: [],
              workId: null,
              ready: true,
              pinned: false,
              linkedClientIds: [10],
            },
            {
              id: 9,
              clientId: null,
              name: 'Paquete Licitación',
              state: 'CONFIRMED',
              revision: 2,
              templates: [{ id: 1, name: 'Acta', state: 'CURRENT', deleted: false }],
              workId: null,
              ready: true,
              pinned: false,
              linkedClientIds: [],
            },
          ],
          { headers: { 'X-Total-Count': '2' } },
        );
      }
      if (url === '/api/v1/clients/10' && method === 'PUT') {
        putCalls += 1;
        captured.lastPutBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        captured.lastIfMatch = new Headers(init?.headers).get('If-Match');
        if (putCalls === 1) {
          return jsonResponse(
            {
              status: 412,
              code: 'STALE_CLIENT',
              title: 'Conflicto de versión',
              detail: 'El cliente fue actualizado por otro usuario (contactos modificados).',
            },
            { status: 412 },
          );
        }
        return jsonResponse(
          {
            ...SAMPLE_CLIENT,
            revision: '"rev-client-11"',
            linkedPackageIds: [5, 9],
            linkedPackages: [
              ...SAMPLE_CLIENT.linkedPackages,
              { id: 9, name: 'Paquete Licitación', ready: true, activeTemplateCount: 1 },
            ],
          },
          { headers: { ETag: '"rev-client-11"' } },
        );
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderAt('/clientes/10?modo=editar', queryClient);

    expect(await screen.findByText('Modo edición activo')).toBeInTheDocument();

    // Añadir contacto con correo inválido -> debe señalar error sin enviar PUT
    await user.click(screen.getByRole('button', { name: /Agregar contacto/i }));
    await user.type(screen.getByLabelText(/Nombre de contacto 2/i), 'Ing. Sofía');
    await user.type(screen.getByLabelText(/Teléfono 2/i), '55 9999 0000');
    await user.type(screen.getByLabelText(/Correo electrónico 2/i), 'correo-invalido');
    await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));
    expect(await screen.findByText(/Ingresa un correo electrónico válido/i)).toBeInTheDocument();
    expect(putCalls).toBe(0);

    // Corregir correo y enlazar segundo paquete
    const email2 = screen.getByLabelText(/Correo electrónico 2/i);
    await user.clear(email2);
    await user.type(email2, 'sofia@valle.mx');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Paquete Licitación/i })).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText(/Enlazar paquete existente/i), '9');
    await user.click(screen.getByRole('button', { name: /^Enlazar paquete$/i }));

    // Primer guardado dispara 412 y conserva el formulario capturado
    await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));
    expect(await screen.findByText(/Registro actualizado en otra sesión/i)).toBeInTheDocument();
    expect(captured.lastIfMatch).toBe('"rev-client-10"');
    expect(screen.getByDisplayValue('sofia@valle.mx')).toBeInTheDocument();

    // Segundo intento exitoso: verifica preservación de documentName y linkedPackageIds
    await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));
    expect(await screen.findByText(/Cambios guardados/i)).toBeInTheDocument();
    expect(captured.lastPutBody?.documentName).toBe('CONSTRUCTORA DEL VALLE SOCIEDAD ANONIMA');
    expect(captured.lastPutBody?.linkedPackageIds).toEqual([5, 9]);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['packages'] });
  });

  it('CA-08: rol sin DOCUMENT_CONFIG_ADMIN ve linkedPackages en ficha sin provocar llamadas a /document-packages', async () => {
    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url === '/api/v1/auth/session') return jsonResponse(READONLY_CLIENT_ACCOUNT);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-3' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url === '/api/v1/clients/10') return jsonResponse(SAMPLE_CLIENT);
      if (url.startsWith('/api/v1/works?clientId=10')) return jsonResponse([], { headers: { 'X-Total-Count': '0' } });
      return jsonResponse({}, { status: 403 });
    });
    vi.stubGlobal('fetch', fetchMock);

    renderAt('/clientes/10');
    expect(await screen.findByText('Paquete Obra Pública')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Editar/i })).not.toBeInTheDocument();
    expect(calledUrls.some((u) => u.includes('/document-packages'))).toBe(false);
  });
});
