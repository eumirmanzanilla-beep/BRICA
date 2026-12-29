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
import { clearWorkWizardDraftStorage } from '../works/application/useWorkWizardDraft';

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return new Response(JSON.stringify(body), { ...init, headers });
}

const PRACTICANTE_WORKS: AccountAccess = {
  id: 3,
  username: 'practicante',
  name: 'Practicante',
  roleId: 3,
  roleName: 'Practicante',
  enabled: true,
  permissions: ['WORKS_READ', 'CLIENTS_READ', 'GENERATION_READ'],
};

const ADMIN_WORKS: AccountAccess = {
  id: 1,
  username: 'admin',
  name: 'Gerencial',
  roleId: 1,
  roleName: 'Gerencial',
  enabled: true,
  permissions: [
    'WORKS_READ',
    'WORKS_WRITE',
    'CLIENTS_READ',
    'DOCUMENT_CONFIG_ADMIN',
    'GENERATION_READ',
  ],
};

const SAMPLE_WORK_PENDING = {
  id: 42,
  clientId: 10,
  name: 'Puente Norte',
  location: 'CDMX',
  description: 'Ampliación vial',
  startDate: '2026-01-10',
  endDate: '2026-06-30',
  documentName: 'PUENTE NORTE TRAMO 1',
  deleted: false,
  clientName: 'Constructora del Valle S.A. de C.V.',
  clientDeleted: false,
  status: 'IN_PROGRESS',
  updatedAt: '2026-03-15T12:00:00Z',
  hasPendingDocs: true,
};

const SAMPLE_WORK_CLIENT_DELETED = {
  id: 43,
  clientId: 11,
  name: 'Bodega Sur',
  location: 'Puebla',
  description: null,
  startDate: null,
  endDate: null,
  documentName: null,
  deleted: false,
  clientName: 'Cliente Histórico S.A.',
  clientDeleted: true,
  status: 'CANCELLED',
  updatedAt: '2026-02-20T12:00:00Z',
  hasPendingDocs: false,
};

describe('WorksPage y WorkWizardPage (Issue 05)', () => {
  beforeEach(() => {
    setCsrfToken(null);
    clearWorkWizardDraftStorage();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearWorkWizardDraftStorage();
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

  it('CA-09/CA-10: muestra Doc. pendiente, Cancelada, clientDeleted con Exportar deshabilitado y acordeón lazy-fetch sin 403 sin admin', async () => {
    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url === '/api/v1/auth/session') return jsonResponse(PRACTICANTE_WORKS);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-w1' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url.startsWith('/api/v1/works?')) {
        return jsonResponse([SAMPLE_WORK_PENDING, SAMPLE_WORK_CLIENT_DELETED], {
          headers: { 'X-Total-Count': '22' },
        });
      }
      if (url.startsWith('/api/v1/clients?')) {
        return jsonResponse([], { headers: { 'X-Total-Count': '0' } });
      }
      if (url === '/api/v1/works/42/information') {
        return jsonResponse(
          {
            work: SAMPLE_WORK_PENDING,
            documentInformation: {
              contractNumber: 'OP-2026-042',
              contractor: 'Ingeniería Delta',
              contractedAmount: 485000,
              amountBeforeTax: 418103.45,
              taxAmount: 77600,
              startDate: '2026-01-10',
              endDate: '2026-06-30',
              actualEndDate: null,
              status: 'IN_PROGRESS',
              additionalValues: { RESIDENTE_OBRA: 'Ing. Mario López' },
            },
          },
          { headers: { ETag: '"w-42-v1"' } },
        );
      }
      return jsonResponse({}, { status: 403 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/obras');

    expect(await screen.findByText('22 obras')).toBeInTheDocument();
    expect(screen.getByText('Doc. pendiente')).toBeInTheDocument();
    expect(screen.getByText('Cancelada')).toBeInTheDocument();
    expect(screen.getByText('Cliente dado de baja')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeDisabled();

    // Expandir acordeón de la obra #42
    await user.click(screen.getByRole('button', { name: /Expandir detalle de Puente Norte/i }));
    expect(await screen.findByText('OP-2026-042')).toBeInTheDocument();
    expect(screen.getByText('16% ($77,600.00)')).toBeInTheDocument();
    expect(screen.getByText('10/01/2026')).toBeInTheDocument();
    expect(screen.getByText('Residente Obra')).toBeInTheDocument();
    expect(screen.getByText('Ing. Mario López')).toBeInTheDocument();
    expect(calledUrls.some((u) => u.includes('/reference-fields'))).toBe(false);
  });

  it('CA-11/CA-12/CA-13: asistente 5 pasos sugiere IVA 16%, permite 0 paquetes listos, guarda con ETag de POST /works y sin obras fantasma al cancelar', async () => {
    const captured: {
      postWorkCalls: number;
      putInfoIfMatch: string | null;
      putInfoBody: Record<string, unknown> | null;
      attachmentUploads: number;
    } = {
      postWorkCalls: 0,
      putInfoIfMatch: null,
      putInfoBody: null,
      attachmentUploads: 0,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url === '/api/v1/auth/session') return jsonResponse(ADMIN_WORKS);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-w2' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url.startsWith('/api/v1/clients?')) {
        return jsonResponse(
          [
            {
              id: 10,
              name: 'Constructora del Valle S.A. de C.V.',
              legalRepresentative: 'Ing. Laura',
              documentName: null,
              revision: '"c-10"',
              contacts: [],
              workCount: 1,
              linkedPackageIds: [],
              linkedPackages: [],
            },
          ],
          { headers: { 'X-Total-Count': '1' } },
        );
      }
      if (url === '/api/v1/clients/10') {
        return jsonResponse({
          id: 10,
          name: 'Constructora del Valle S.A. de C.V.',
          legalRepresentative: 'Ing. Laura',
          documentName: null,
          revision: '"c-10"',
          contacts: [],
          workCount: 1,
          linkedPackageIds: [],
          linkedPackages: [],
        });
      }
      if (url.startsWith('/api/v1/reference-fields?')) {
        return jsonResponse(
          [
            {
              id: 50,
              key: 'CLAVE_LICITACION',
              visibleName: 'Clave de licitación',
              type: 'TEXT',
              origin: 'ADDITIONAL',
              sourcePath: 'work.additional.CLAVE_LICITACION',
              description: null,
              systemDefined: false,
            },
          ],
          { headers: { 'X-Total-Count': '1' } },
        );
      }
      if (url === '/api/v1/works' && method === 'POST') {
        captured.postWorkCalls += 1;
        return jsonResponse({ ...SAMPLE_WORK_PENDING, id: 99, name: 'Planta Tratamiento' }, {
          status: 201,
          headers: { ETag: '"work-99-v1"' },
        });
      }
      if (url === '/api/v1/works/99/information' && method === 'PUT') {
        captured.putInfoIfMatch = new Headers(init?.headers).get('If-Match');
        captured.putInfoBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return jsonResponse(
          {
            work: { ...SAMPLE_WORK_PENDING, id: 99, name: 'Planta Tratamiento' },
            documentInformation: (captured.putInfoBody as { documentInformation: unknown }).documentInformation,
          },
          { headers: { ETag: '"work-99-v2"' } },
        );
      }
      if (url === '/api/v1/works/99/attachments' && method === 'POST') {
        captured.attachmentUploads += 1;
        return jsonResponse({
          id: 500,
          kind: 'CONTRACT',
          originalName: 'contrato.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          sha256: 'abc',
        });
      }
      if (url.startsWith('/api/v1/works?')) {
        return jsonResponse([], { headers: { 'X-Total-Count': '0' } });
      }
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/obras/nueva');

    // Paso 1
    await user.type(await screen.findByLabelText(/Nombre de la obra/i), 'Planta Tratamiento');
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Constructora del Valle/i })).toBeInTheDocument();
    });
    await user.selectOptions(screen.getByLabelText(/^Cliente/i), '10');
    await user.click(screen.getByRole('button', { name: /Continuar al Paso 2/i }));
    expect(captured.postWorkCalls).toBe(0); // No crea obra en Paso 1

    // Paso 2: adjuntar contrato válido .pdf
    const pdf = new File(['%PDF-1.4'], 'contrato.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText(/Contrato/i), pdf);
    await user.click(screen.getByRole('button', { name: /Continuar al Paso 3/i }));

    // Paso 3: monto contratado sugiere IVA 16% + campo adicional
    await user.type(screen.getByLabelText(/Monto contratado/i), '100000');
    expect(screen.getByLabelText(/IVA \(16% MXN\)/i)).toHaveValue('16000.00');
    await user.type(await screen.findByLabelText(/Clave de licitación/i), 'LIC-2026-01');
    await user.click(screen.getByRole('button', { name: /Continuar al Paso 4/i }));

    // Paso 4: cliente con 0 paquetes listos muestra aviso sin bloquear
    expect(await screen.findByText(/no tiene paquetes listos todavía/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Continuar al Paso 5/i }));

    // Paso 5: guarda en secuencia POST /works -> PUT /information (ETag) -> POST /attachments
    await user.click(screen.getByRole('button', { name: /^Guardar obra$/i }));
    await waitFor(() => {
      expect(captured.postWorkCalls).toBe(1);
      expect(captured.putInfoIfMatch).toBe('"work-99-v1"');
      expect(captured.attachmentUploads).toBe(1);
    });
    const docInfo = captured.putInfoBody?.documentInformation as Record<string, unknown>;
    expect(docInfo.taxAmount).toBe(16000);
    expect((docInfo.additionalValues as Record<string, string>).CLAVE_LICITACION).toBe('LIC-2026-01');
  });

  it('CA-11/CA-12: en edición Cliente* es solo lectura y preserva amountBeforeTax y actualEndDate sin abrir bloque opcional', async () => {
    const captured: { putBody: Record<string, unknown> | null; ifMatch: string | null } = {
      putBody: null,
      ifMatch: null,
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method ?? 'GET').toUpperCase();
      if (url === '/api/v1/auth/session') return jsonResponse(ADMIN_WORKS);
      if (url === '/api/v1/auth/csrf') return jsonResponse({ headerName: 'X-XSRF-TOKEN', token: 'tok-w3' });
      if (url === '/api/v1/health') return jsonResponse({ status: 'UP' });
      if (url === '/api/v1/works/42/information' && method === 'GET') {
        return jsonResponse(
          {
            work: SAMPLE_WORK_PENDING,
            documentInformation: {
              contractNumber: 'OP-2026-042',
              contractor: 'Delta',
              contractedAmount: 500000,
              amountBeforeTax: 431034.48,
              taxAmount: 80000,
              startDate: '2026-01-10',
              endDate: '2026-06-30',
              actualEndDate: '2026-07-05',
              status: 'CANCELLED',
              additionalValues: {},
            },
          },
          { headers: { ETag: '"edit-42-etag"' } },
        );
      }
      if (url.startsWith('/api/v1/works/42/attachments')) return jsonResponse([]);
      if (url === '/api/v1/clients/10') {
        return jsonResponse({
          id: 10,
          name: 'Constructora del Valle S.A. de C.V.',
          legalRepresentative: 'Ing. Laura',
          documentName: null,
          revision: '"c-10"',
          contacts: [],
          workCount: 1,
          linkedPackageIds: [],
          linkedPackages: [],
        });
      }
      if (url.startsWith('/api/v1/reference-fields?')) return jsonResponse([], { headers: { 'X-Total-Count': '0' } });
      if (url === '/api/v1/works/42/information' && method === 'PUT') {
        captured.ifMatch = new Headers(init?.headers).get('If-Match');
        captured.putBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
        return jsonResponse(
          {
            work: SAMPLE_WORK_PENDING,
            documentInformation: (captured.putBody as { documentInformation: unknown }).documentInformation,
          },
          { headers: { ETag: '"edit-42-etag-2"' } },
        );
      }
      if (url.startsWith('/api/v1/works?')) return jsonResponse([], { headers: { 'X-Total-Count': '0' } });
      return jsonResponse({}, { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderAt('/obras/42/editar');

    const clientField = await screen.findByLabelText(/^Cliente/i);
    expect(clientField).toBeDisabled();

    // Ir directo al Paso 5 y guardar sin abrir "Campos documentales opcionales"
    await user.click(screen.getByRole('button', { name: /5\. Confirmar y guardar/i }));
    await user.click(screen.getByRole('button', { name: /Guardar cambios/i }));

    await waitFor(() => {
      expect(captured.ifMatch).toBe('"edit-42-etag"');
    });
    const docInfo = captured.putBody?.documentInformation as Record<string, unknown>;
    expect(docInfo.amountBeforeTax).toBe(431034.48);
    expect(docInfo.actualEndDate).toBe('2026-07-05');
    expect(docInfo.status).toBe('CANCELLED');
  });
});
