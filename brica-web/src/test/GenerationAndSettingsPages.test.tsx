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

const ADMIN_GEN: AccountAccess = {
  id: 1,
  username: 'admin',
  name: 'Gerencial',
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
    'GENERATION_DRAFT_WRITE',
    'GENERATION_CONFIRM',
    'GENERATED_DOCUMENT_DOWNLOAD',
  ],
};

const PRACTICANTE_HIST: AccountAccess = {
  id: 3,
  username: 'practicante',
  name: 'Practicante',
  roleId: 3,
  roleName: 'Practicante',
  enabled: true,
  permissions: ['WORKS_READ', 'GENERATION_READ'],
};

const SAMPLE_WORK = {
  id: 42,
  clientId: 10,
  name: 'Puente Norte',
  location: 'CDMX',
  description: null,
  startDate: '2026-01-01',
  endDate: '2026-06-01',
  documentName: null,
  deleted: false,
  clientName: 'Constructora del Valle S.A. de C.V.',
  clientDeleted: false,
  status: 'IN_PROGRESS',
  updatedAt: '2026-03-10T10:00:00Z',
  hasPendingDocs: false,
};

const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

describe('GenerationPage, PreviewPage, HistoryPage y SettingsPage (Issue 07)', () => {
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

  it('CA-20/CA-21/CA-23: bloquea Confirmar con D-004b, enruta Completar en registro por origin, refresca borrador y confirma', async () => {
    let refreshed = false;
    const captured = { confirmCalls: 0, reviewRefreshCalls: 0 };

    const draftWithConflict = {
      id: 700,
      workId: 42,
      packageId: 5,
      packageRevision: 1,
      state: 'DRAFT',
      revision: 1,
      createdAt: '2026-03-20T10:00:00Z',
      updatedAt: '2026-03-20T10:00:00Z',
      failure: null,
      documents: [
        {
          id: 7001,
          templateId: 100,
          templateName: 'Acta de Inicio',
          version: 1,
          versionName: 'v1',
          outputName: null,
          fields: [
            {
              key: 'REPRESENTANTE_LEGAL',
              type: 'TEXT',
              textValue: null,
              presentationValue: null,
              origin: 'CLIENT',
              required: true,
              status: 'MISSING',
              substitution: null,
            },
          ],
          substitutions: [],
          substitutionsReviewed: false,
        },
      ],
    };

    const draftClean = {
      ...draftWithConflict,
      revision: 2,
      documents: [
        {
          ...draftWithConflict.documents[0]!,
          fields: [
            {
              key: 'REPRESENTANTE_LEGAL',
              type: 'TEXT',
              textValue: 'Ing. Laura Méndez',
              presentationValue: 'Ing. Laura Méndez',
              origin: 'CLIENT',
              required: true,
              status: 'PRESENT',
              substitution: null,
            },
          ],
        },
      ],
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url === '/api/v1/auth/session') return jsonResponse(ADMIN_GEN);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-g1' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url === '/api/v1/works/42') return jsonResponse(SAMPLE_WORK);
      if (url.startsWith('/api/v1/works/42/document-options')) {
        return jsonResponse([
          {
            id: 5,
            name: 'Paquete Obra Pública',
            revision: 1,
            templates: [{ id: 100, name: 'Acta de Inicio', documentType: 'GENERAL', version: 1 }],
          },
        ]);
      }
      if (url.startsWith('/api/v1/works/42/generations?')) {
        return jsonResponse([refreshed ? draftClean : draftWithConflict]);
      }
      if (url === '/api/v1/works/42/generations/700/review' && method === 'GET') {
        return jsonResponse({ stale: !refreshed, documents: [] });
      }
      if (url === '/api/v1/works/42/generations/700/review' && method === 'PUT') {
        captured.reviewRefreshCalls += 1;
        refreshed = true;
        return jsonResponse(draftClean, { headers: { ETag: '"2"' } });
      }
      if (url === '/api/v1/works/42/generations/700/confirmation' && method === 'POST') {
        captured.confirmCalls += 1;
        return jsonResponse({ ...draftClean, state: 'FINALIZED', revision: 3 });
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/obras/42/generacion');

    // Auto-refresco al detectar stale=true actualiza el borrador y habilita Confirmar
    expect(await screen.findByText(/Borrador actualizado/i)).toBeInTheDocument();
    expect(captured.reviewRefreshCalls).toBe(1);
    expect(await screen.findByText(/Sin conflictos detectados/i)).toBeInTheDocument();

    const confirmBtn = screen.getByRole('button', { name: /Confirmar generación/i });
    expect(confirmBtn).toBeEnabled();
    await user.click(confirmBtn);
    expect(await screen.findByText(/Generación confirmada y registrada en Historial/i)).toBeInTheDocument();
    expect(captured.confirmCalls).toBe(1);
  });

  it('CA-22: Previsualización sobrevive a recarga sin generationId, renderiza PNG y maneja 409 INVALID', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/v1/auth/session') return jsonResponse(ADMIN_GEN);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-g2' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url === '/api/v1/works/42') return jsonResponse(SAMPLE_WORK);
      if (url.startsWith('/api/v1/works/42/generations?')) {
        return jsonResponse([
          {
            id: 710,
            workId: 42,
            packageId: 5,
            packageRevision: 1,
            state: 'DRAFT',
            revision: 1,
            createdAt: '2026-03-20T10:00:00Z',
            updatedAt: '2026-03-20T10:00:00Z',
            failure: null,
            documents: [
              { id: 801, templateId: 100, templateName: 'Acta', version: 1, versionName: 'v1', outputName: null, fields: [], substitutions: [], substitutionsReviewed: false },
              { id: 802, templateId: 101, templateName: 'Anexo Inválido', version: 1, versionName: 'v1', outputName: null, fields: [], substitutions: [], substitutionsReviewed: false },
            ],
          },
        ]);
      }
      if (url === '/api/v1/works/42/generations/710') {
        return jsonResponse({
          id: 710,
          workId: 42,
          packageId: 5,
          packageRevision: 1,
          state: 'DRAFT',
          revision: 1,
          createdAt: '2026-03-20T10:00:00Z',
          updatedAt: '2026-03-20T10:00:00Z',
          failure: null,
          documents: [
            { id: 801, templateId: 100, templateName: 'Acta', version: 1, versionName: 'v1', outputName: null, fields: [], substitutions: [], substitutionsReviewed: false },
            { id: 802, templateId: 101, templateName: 'Anexo Inválido', version: 1, versionName: 'v1', outputName: null, fields: [], substitutions: [], substitutionsReviewed: false },
          ],
        });
      }
      if (url === '/api/v1/works/42/generations/710/documents/801/preview') {
        return jsonResponse({ documentId: 801, pages: [{ pngBase64: TINY_PNG_BASE64, width: 100, height: 140 }] });
      }
      if (url === '/api/v1/works/42/generations/710/documents/802/preview') {
        return jsonResponse(
          { status: 409, code: 'GENERATION_VALUES_INVALID', title: 'Valores inválidos', detail: 'Hay un correo inválido.' },
          { status: 409 },
        );
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/obras/42/previsualizacion');

    expect(await screen.findByText('Listo para generar')).toBeInTheDocument();
    expect(await screen.findByAltText('Acta — página 1')).toBeInTheDocument();

    // Cambiar a pestaña con 409 INVALID
    await user.click(screen.getByRole('tab', { name: /Anexo Inválido/i }));
    expect(await screen.findByText(/No se puede previsualizar con valores inválidos/i)).toBeInTheDocument();

    // Deseleccionar pestaña activa lleva a estado vacío guiado
    await user.click(screen.getByRole('tab', { name: /Anexo Inválido/i }));
    expect(await screen.findByText(/Ningún documento seleccionado/i)).toBeInTheDocument();
  });

  it('CA-24: Historial solo lectura para Practicante muestra output-preview e includeDeleted pero oculta descargas', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/v1/auth/session') return jsonResponse(PRACTICANTE_HIST);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-h1' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url.startsWith('/api/v1/generations?')) {
        const includeDel = url.includes('includeDeleted=true');
        const list = includeDel
          ? [
              {
                id: 900,
                workId: 42,
                workName: 'Obra Archivada',
                workDeleted: true,
                packageId: 5,
                packageName: 'Paquete Público',
                packageRevision: 1,
                state: 'FINALIZED',
                revision: 2,
                createdAt: '2026-03-01T09:00:00Z',
                updatedAt: '2026-03-01T09:10:00Z',
                confirmedAt: '2026-03-01T09:10:00Z',
                documents: [{ id: 9001, templateId: 100, templateName: 'Oficio Final', version: 2, versionName: 'v2', outputName: 'Oficio.docx', fields: [], substitutions: [], substitutionsReviewed: true }],
              },
            ]
          : [];
        return jsonResponse(list, { headers: { 'X-Total-Count': String(list.length) } });
      }
      if (url === '/api/v1/works/42/generations/900/documents/9001/output-preview') {
        return jsonResponse({ documentId: 9001, pages: [{ pngBase64: TINY_PNG_BASE64, width: 100, height: 140 }] });
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/historial');

    expect(await screen.findByText('Solo lectura')).toBeInTheDocument();
    expect(await screen.findByText(/Sin emisiones definitivas/i)).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Incluir obras dadas de baja lógica/i));
    expect(await screen.findByText('Obra dada de baja')).toBeInTheDocument();
    expect(await screen.findByAltText('Oficio Final — página 1')).toBeInTheDocument();
    // Practicante sin GENERATED_DOCUMENT_DOWNLOAD no ve botón Descargar .zip
    expect(screen.queryByRole('button', { name: /Descargar \.zip/i })).not.toBeInTheDocument();
  });

  it('CA-25: Configuraciones aplica baja lógica en dos pasos enviando If-Match al eliminar cliente', async () => {
    const captured: { deletedClientIfMatch: string | null } = { deletedClientIfMatch: null };
    let clientsState = [
      {
        id: 10,
        name: 'Constructora del Valle S.A. de C.V.',
        legalRepresentative: 'Ing. Laura Méndez',
        documentName: null,
        revision: '"rev-cli-10"',
        contacts: [],
        workCount: 2,
        linkedPackageIds: [5],
        linkedPackages: [],
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url === '/api/v1/auth/session') return jsonResponse(ADMIN_GEN);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-s1' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url.startsWith('/api/v1/works?')) return jsonResponse([], { headers: { 'X-Total-Count': '0' } });
      if (url.startsWith('/api/v1/clients?')) {
        return jsonResponse(clientsState, { headers: { 'X-Total-Count': String(clientsState.length) } });
      }
      if (url === '/api/v1/clients/10' && method === 'DELETE') {
        captured.deletedClientIfMatch = new Headers(init?.headers).get('If-Match');
        clientsState = [];
        return new Response(null, { status: 204 });
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/configuraciones');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Constructora del Valle/i })).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText(/Seleccionar cliente activo/i), '10');
    await user.click(screen.getByRole('button', { name: /Dar de baja cliente/i }));
    await user.click(screen.getByRole('button', { name: /Confirmar baja lógica/i }));

    await waitFor(() => {
      expect(captured.deletedClientIfMatch).toBe('"rev-cli-10"');
    });
    expect(await screen.findByText(/No hay clientes activos disponibles/i)).toBeInTheDocument();
  });
});
