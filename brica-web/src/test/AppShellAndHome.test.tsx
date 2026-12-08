import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../core/http/queryClient';
import { AuthSessionProvider } from '../core/http/serverSession';
import type { AccountAccess, PermissionKey } from '../core/navigation/permissions';
import { ProtectedRoute } from '../core/navigation/ProtectedRoute';
import { ROUTE_PERMISSIONS } from '../core/navigation/permissions';
import { AppShell } from '../shell/presentation/AppShell';
import { HomePage } from '../shell/presentation/HomePage';

function makeAccount(roleName: string, permissions: PermissionKey[]): AccountAccess {
  return {
    id: 1,
    username: roleName.toLowerCase(),
    name: `Usuario ${roleName}`,
    roleId: 1,
    roleName,
    enabled: true,
    permissions,
  };
}

function setupSessionFetch(account: AccountAccess, healthUp = true) {
  return vi.fn<typeof fetch>().mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (url.endsWith('/auth/session')) {
      return new Response(JSON.stringify(account), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/auth/csrf')) {
      return new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'csrf-ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (url.endsWith('/health')) {
      if (!healthUp) {
        return new Response(JSON.stringify({ status: 'DOWN' }), { status: 503 });
      }
      return new Response(JSON.stringify({ status: 'UP', service: 'brica-server' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(null, { status: 204 });
  });
}

function renderAuthenticatedApp(initialPath = '/inicio') {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <AuthSessionProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
              <Route path="/inicio" element={<HomePage />} />
              <Route
                path="/paquetes"
                element={
                  <ProtectedRoute access={ROUTE_PERMISSIONS.PACKAGES}>
                    <div>Paquetes</div>
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="/obras/nueva" element={<div>Nueva Obra</div>} />
          </Routes>
        </MemoryRouter>
      </AuthSessionProvider>
    </QueryClientProvider>,
  );
}

describe('AppShell, HomePage and ProtectedRoute RBAC', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('shows all 7 modules, 4 guide cards and Registrar obra CTA for Gerencial/Administrativo in 220px sidebar', async () => {
    vi.stubGlobal(
      'fetch',
      setupSessionFetch(
        makeAccount('Gerencial', [
          'CLIENTS_READ',
          'CLIENTS_WRITE',
          'WORKS_READ',
          'WORKS_WRITE',
          'DOCUMENT_CONFIG_ADMIN',
          'GENERATION_READ',
          'GENERATION_DRAFT_WRITE',
          'GENERATION_CONFIRM',
          'GENERATED_DOCUMENT_DOWNLOAD',
        ]),
      ),
    );

    renderAuthenticatedApp('/inicio');

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument());

    const sidebar = screen.getByLabelText('Barra lateral');
    expect(sidebar).toHaveClass('w-sidebar');
    const nav = within(screen.getByRole('navigation', { name: 'Navegación principal' }));

    for (const label of ['Inicio', 'Clientes', 'Obras', 'Paquetes', 'Historial', 'Catálogo documental', 'Configuraciones']) {
      expect(nav.getByRole('link', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: 'Ir a Clientes' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Paquetes' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir a Historial' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Registrar obra' })).toHaveLength(2);
    await waitFor(() => expect(screen.getByText('Servidor conectado')).toBeInTheDocument());
  });

  it('filters sidebar and HomePage for Practicante and blocks /paquetes with 403 UI', async () => {
    vi.stubGlobal(
      'fetch',
      setupSessionFetch(
        makeAccount('Practicante', [
          'CLIENTS_READ',
          'WORKS_READ',
          'CONTRACTS_READ',
          'DOCUMENT_VALUES_READ',
          'GENERATION_READ',
          'GENERATION_DRAFT_WRITE',
        ]),
      ),
    );

    renderAuthenticatedApp('/inicio');

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Inicio' })).toBeInTheDocument());
    const nav = within(screen.getByRole('navigation', { name: 'Navegación principal' }));
    expect(nav.getByRole('link', { name: 'Clientes' })).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Obras' })).toBeInTheDocument();
    expect(nav.getByRole('link', { name: 'Historial' })).toBeInTheDocument();
    expect(nav.queryByRole('link', { name: 'Paquetes' })).not.toBeInTheDocument();
    expect(nav.queryByRole('link', { name: 'Catálogo documental' })).not.toBeInTheDocument();
    expect(nav.queryByRole('link', { name: 'Configuraciones' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Registrar obra' })).not.toBeInTheDocument();

    // Direct navigation to forbidden route renders Acceso restringido
    const secondClient = createQueryClient();
    render(
      <QueryClientProvider client={secondClient}>
        <AuthSessionProvider>
          <MemoryRouter initialEntries={['/paquetes']}>
            <Routes>
              <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
                <Route
                  path="/paquetes"
                  element={
                    <ProtectedRoute access={ROUTE_PERMISSIONS.PACKAGES}>
                      <div>Paquetes</div>
                    </ProtectedRoute>
                  }
                />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthSessionProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Acceso restringido' })).toBeInTheDocument());
    expect(screen.queryByText('Paquetes')).not.toBeInTheDocument();
  });

  it('shows Sin conexión when health probe fails without losing in-progress form state and restricts Invitado', async () => {
    vi.stubGlobal(
      'fetch',
      setupSessionFetch(makeAccount('Invitado', ['CLIENTS_READ', 'WORKS_READ']), false),
    );

    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createQueryClient()}>
        <AuthSessionProvider>
          <MemoryRouter initialEntries={['/inicio']}>
            <Routes>
              <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
                <Route
                  path="/inicio"
                  element={
                    <div>
                      <HomePage />
                      <input aria-label="Borrador local" />
                    </div>
                  }
                />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthSessionProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(screen.getByText('Sin conexión')).toBeInTheDocument());
    const nav = within(screen.getByRole('navigation', { name: 'Navegación principal' }));
    expect(nav.queryByRole('link', { name: 'Historial' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Ir a Historial' })).not.toBeInTheDocument();

    const input = screen.getByLabelText('Borrador local') as HTMLInputElement;
    await user.type(input, 'Captura en progreso');
    expect(input.value).toBe('Captura en progreso');
  });
});
