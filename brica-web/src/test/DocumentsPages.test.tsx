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

const DOC_ADMIN: AccountAccess = {
  id: 1,
  username: 'admin',
  name: 'Gerencial',
  roleId: 1,
  roleName: 'Gerencial',
  enabled: true,
  permissions: ['DOCUMENT_CONFIG_ADMIN', 'CLIENTS_READ'],
};

const SAMPLE_PACKAGE = {
  id: 30,
  clientId: null,
  name: 'Paquete Licitación Pública',
  state: 'CONFIRMED',
  revision: 4,
  templates: [{ id: 301, name: 'Acta de Inicio', state: 'CURRENT', deleted: false }],
  workId: null,
  ready: true,
  pinned: false,
  linkedClientIds: [10],
};

const SAMPLE_VERSION = {
  templateId: 301,
  number: 1,
  status: 'REGISTERED',
  staticDocument: false,
  originalName: 'acta_inicio.docx',
  sha256: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  fields: [{ id: 1, key: 'NOMBRE_OBRA', visibleName: 'Nombre de la obra', marker: '{{NOMBRE_OBRA}}', required: true }],
  analysisJson: '{}',
  name: 'Versión Oficial 2026',
  deleted: false,
  current: true,
  registeredAt: '2026-03-20T14:30:00Z',
};

describe('PackagesPage, ReferenceCatalogPage y ReferenceFieldFormPage (Issue 06)', () => {
  beforeEach(() => {
    setCsrfToken(null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function renderAt(path: string) {
    const queryClient = createQueryClient();
    return render(
      <QueryClientProvider client={queryClient}>
        <AuthSessionProvider>
          <MemoryRouter initialEntries={[path]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthSessionProvider>
      </QueryClientProvider>,
    );
  }

  it('CA-14/CA-15/CA-16/CA-17: fija paquete, enlaza clientes M:N, sube .docx con diagnostics[], renombra versión sin archivo y borra hasta estado vacío', async () => {
    let packagesState = [SAMPLE_PACKAGE];
    let versionsState = [SAMPLE_VERSION];
    const calls: { pinIfMatch: string | null; linkedClients: number[] | null; renamedTo: string | null } = {
      pinIfMatch: null,
      linkedClients: null,
      renamedTo: null,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url === '/api/v1/auth/session') return jsonResponse(DOC_ADMIN);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-d1' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url.startsWith('/api/v1/document-packages?') && method === 'GET') {
        return jsonResponse(packagesState, { headers: { 'X-Total-Count': String(packagesState.length) } });
      }
      if (url.startsWith('/api/v1/clients?')) {
        return jsonResponse(
          [
            { id: 10, name: 'Cliente Uno', legalRepresentative: 'Rep 1', documentName: null, revision: '"1"', contacts: [], workCount: 0, linkedPackageIds: [30], linkedPackages: [] },
            { id: 20, name: 'Cliente Dos', legalRepresentative: 'Rep 2', documentName: null, revision: '"1"', contacts: [], workCount: 0, linkedPackageIds: [], linkedPackages: [] },
          ],
          { headers: { 'X-Total-Count': '2' } },
        );
      }
      if (url === '/api/v1/document-templates/301/versions' && method === 'GET') {
        return jsonResponse(versionsState);
      }
      if (url === '/api/v1/document-packages/30/pin' && method === 'PUT') {
        calls.pinIfMatch = new Headers(init?.headers).get('If-Match');
        const current = packagesState[0] ?? SAMPLE_PACKAGE;
        packagesState = [{ ...current, pinned: true, revision: 5 }];
        return jsonResponse(packagesState[0]);
      }
      if (url === '/api/v1/document-packages/30/clients' && method === 'PUT') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { clientIds: number[] };
        calls.linkedClients = body.clientIds;
        const current = packagesState[0] ?? SAMPLE_PACKAGE;
        packagesState = [{ ...current, linkedClientIds: body.clientIds, revision: 6 }];
        return jsonResponse(packagesState[0]);
      }
      if (url === '/api/v1/document-templates/301/versions/direct' && method === 'POST') {
        return jsonResponse(
          {
            status: 400,
            code: 'INVALID_TEMPLATE',
            title: 'Plantilla inválida',
            detail: 'Se detectaron marcadores desconocidos en el documento.',
            diagnostics: [
              { code: 'UNKNOWN_MARKER', location: 'Párrafo 4', marker: '{{CAMPO_INEXISTENTE}}', message: 'Marcador no registrado en el catálogo.' },
            ],
          },
          { status: 400 },
        );
      }
      if (url === '/api/v1/document-templates/301/versions/1/name' && method === 'PUT') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { name: string };
        calls.renamedTo = body.name;
        const current = versionsState[0] ?? SAMPLE_VERSION;
        versionsState = [{ ...current, name: body.name }];
        return jsonResponse(versionsState[0]);
      }
      if (url === '/api/v1/document-templates/301/versions/1' && method === 'DELETE') {
        versionsState = [];
        return new Response(null, { status: 204 });
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/paquetes');

    expect(await screen.findByText('Paquete Licitación Pública')).toBeInTheDocument();
    expect(await screen.findByText('{{NOMBRE_OBRA}}')).toBeInTheDocument();

    // Fijar paquete (push_pin)
    await user.click(screen.getByRole('button', { name: /Fijar paquete Paquete Licitación Pública/i }));
    await waitFor(() => {
      expect(calls.pinIfMatch).toBe('"4"');
    });

    // Enlazar segundo cliente M:N
    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Cliente Dos' })).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText(/^Enlazar cliente$/i), '20');
    await user.click(screen.getByRole('button', { name: /^Enlazar cliente$/i }));
    await waitFor(() => {
      expect(calls.linkedClients).toEqual([10, 20]);
    });

    // Subir .docx con error diagnostics[]
    await user.click(screen.getByRole('button', { name: /Nueva versión \(\.docx\)/i }));
    const docx = new File(['PK'], 'invalido.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    await user.type(screen.getByLabelText(/Nombre de la versión/i), 'Versión con error');
    await user.upload(screen.getByLabelText(/Archivo \.docx/i), docx);
    await user.click(screen.getByRole('button', { name: /Subir y registrar versión/i }));
    expect(await screen.findByText(/\{\{CAMPO_INEXISTENTE\}\}/)).toBeInTheDocument();

    // Renombrar versión sin subir archivo
    await user.click(screen.getByRole('button', { name: /Renombrar versión/i }));
    const renameInput = screen.getByLabelText(/Nuevo nombre de la versión/i);
    await user.clear(renameInput);
    await user.type(renameInput, 'Versión Revisada');
    await user.click(screen.getByRole('button', { name: /Guardar nombre/i }));
    await waitFor(() => {
      expect(calls.renamedTo).toBe('Versión Revisada');
    });

    // Baja lógica de última versión lleva a estado vacío guiado
    await user.click(screen.getByRole('button', { name: /Eliminar versión/i }));
    await user.click(screen.getByRole('button', { name: /Confirmar baja lógica/i }));
    expect(await screen.findByText(/Sin versiones activas/i)).toBeInTheDocument();
  });

  it('CA-18/CA-19: catálogo muestra protección sistema, alta normaliza {{CLAVE}} con 5 tipos y edición carga GET /{id} bloqueando key/type', async () => {
    const captured: { postBody: Record<string, unknown> | null; putBody: Record<string, unknown> | null } = {
      postBody: null,
      putBody: null,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url === '/api/v1/auth/session') return jsonResponse(DOC_ADMIN);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-d2' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url.startsWith('/api/v1/reference-fields?')) {
        return jsonResponse(
          [
            {
              id: 1,
              key: 'NOMBRE_OBRA',
              visibleName: 'Nombre de la obra',
              type: 'TEXT',
              origin: 'WORK',
              sourcePath: 'work.name',
              description: null,
              systemDefined: true,
            },
            {
              id: 55,
              key: 'CORREO_RESIDENTE',
              visibleName: 'Correo del residente',
              type: 'EMAIL',
              origin: 'ADDITIONAL',
              sourcePath: 'work.additional.CORREO_RESIDENTE',
              description: 'Correo institucional',
              systemDefined: false,
            },
          ],
          { headers: { 'X-Total-Count': '2' } },
        );
      }
      if (url === '/api/v1/reference-fields' && method === 'POST') {
        captured.postBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return jsonResponse(
          {
            id: 56,
            key: captured.postBody.key,
            visibleName: captured.postBody.visibleName,
            type: captured.postBody.additionalType,
            origin: 'ADDITIONAL',
            sourcePath: 'work.additional.NUM_LICENCIA',
            description: captured.postBody.description,
            systemDefined: false,
          },
          { status: 201 },
        );
      }
      if (url === '/api/v1/reference-fields/55' && method === 'GET') {
        return jsonResponse({
          id: 55,
          key: 'CORREO_RESIDENTE',
          visibleName: 'Correo del residente',
          type: 'EMAIL',
          origin: 'ADDITIONAL',
          sourcePath: 'work.additional.CORREO_RESIDENTE',
          description: 'Correo institucional',
          systemDefined: false,
        });
      }
      if (url === '/api/v1/reference-fields/55' && method === 'PUT') {
        captured.putBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return jsonResponse({
          id: 55,
          key: 'CORREO_RESIDENTE',
          visibleName: captured.putBody.visibleName,
          type: 'EMAIL',
          origin: 'ADDITIONAL',
          sourcePath: 'work.additional.CORREO_RESIDENTE',
          description: captured.putBody.description,
          systemDefined: false,
        });
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    const { unmount } = renderAt('/catalogo');

    expect(await screen.findByText('2 campos')).toBeInTheDocument();
    expect(screen.getByText('{{NOMBRE_OBRA}}')).toBeInTheDocument();
    expect(screen.getByText('Protegido')).toBeInTheDocument();

    // Ir a nuevo campo y normalizar clave
    await user.click(screen.getByRole('link', { name: /Nuevo campo/i }));
    await user.type(await screen.findByLabelText(/Clave del marcador/i), 'núm licencia');
    expect(screen.getByText(/\{\{NUM_LICENCIA\}\}/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/Tipo de dato/i), 'NUMBER');
    await user.type(screen.getByLabelText(/Etiqueta visible/i), 'Número de licencia');
    await user.click(screen.getByRole('button', { name: /Guardar campo/i }));

    await waitFor(() => {
      expect(captured.postBody?.key).toBe('NUM_LICENCIA');
      expect(captured.postBody?.additionalType).toBe('NUMBER');
    });
    unmount();

    // Recarga directa de /catalogo/55/editar bloquea key y type
    renderAt('/catalogo/55/editar');
    expect(await screen.findByDisplayValue('Correo del residente')).toBeInTheDocument();
    expect(screen.getByLabelText(/Clave del marcador/i)).toBeDisabled();
    expect(screen.getByLabelText(/Tipo de dato/i)).toBeDisabled();
  });
});
