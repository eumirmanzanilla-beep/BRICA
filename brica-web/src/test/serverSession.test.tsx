import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearCsrfToken, getCsrfToken, requestJson } from '../core/http/apiClient';
import { AuthSessionProvider, useAuthSession } from '../core/http/serverSession';

function SessionProbe() {
  const { status, account, login, logout } = useAuthSession();
  return (
    <div>
      <span data-testid="session-status">{status}</span>
      <span data-testid="session-user">{account?.username ?? 'none'}</span>
      <button type="button" onClick={() => void login('admin', 'Secret123!')}>
        DoLogin
      </button>
      <button type="button" onClick={() => void logout()}>
        DoLogout
      </button>
      <button type="button" onClick={() => void requestJson('/clients').catch(() => undefined)}>
        ProtectedCall
      </button>
    </div>
  );
}

describe('serverSession', () => {
  beforeEach(() => {
    clearCsrfToken();
    vi.restoreAllMocks();
  });

  it('hydrates CSRF token after F5 reload when session is active and rotates CSRF on login/logout', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      // F5 reload bootstrap: session active -> hydrate CSRF
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 1,
            username: 'admin',
            name: 'Admin User',
            roleId: 1,
            roleName: 'Gerencial',
            enabled: true,
            permissions: ['CLIENTS_READ', 'WORKS_READ'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'hydrated-csrf-1' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      // Logout sends CSRF header
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      // Manual login: initial CSRF -> POST login -> rotated CSRF
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'pre-login-csrf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 1,
            username: 'admin',
            name: 'Admin User',
            roleId: 1,
            roleName: 'Gerencial',
            enabled: true,
            permissions: ['CLIENTS_READ'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'rotated-csrf-2' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      // Subsequent 401 clears session
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 401, code: 'AUTHENTICATION_REQUIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/problem+json' },
        }),
      );

    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(
      <AuthSessionProvider>
        <SessionProbe />
      </AuthSessionProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('session-status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('session-user')).toHaveTextContent('admin');
    expect(getCsrfToken()?.token).toBe('hydrated-csrf-1');

    await user.click(screen.getByRole('button', { name: 'DoLogout' }));
    await waitFor(() => expect(screen.getByTestId('session-status')).toHaveTextContent('unauthenticated'));
    expect(getCsrfToken()).toBeNull();

    const logoutHeaders = new Headers(fetchMock.mock.calls[2]?.[1]?.headers);
    expect(logoutHeaders.get('X-CSRF-TOKEN')).toBe('hydrated-csrf-1');

    await user.click(screen.getByRole('button', { name: 'DoLogin' }));
    await waitFor(() => expect(screen.getByTestId('session-status')).toHaveTextContent('authenticated'));
    expect(getCsrfToken()?.token).toBe('rotated-csrf-2');

    await user.click(screen.getByRole('button', { name: 'ProtectedCall' }));
    await waitFor(() => expect(screen.getByTestId('session-status')).toHaveTextContent('unauthenticated'));
    expect(getCsrfToken()).toBeNull();
  });
});
