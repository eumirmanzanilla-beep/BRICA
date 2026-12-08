import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginPage } from '../auth/presentation/LoginPage';
import { AuthSessionProvider } from '../core/http/serverSession';

describe('LoginPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates empty fields, toggles password visibility, omits remember/recover links, and redirects on login', async () => {
    const fetchMock = vi.fn<typeof fetch>()
      // Initial session check -> unauthenticated
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 401, code: 'AUTHENTICATION_REQUIRED' }), {
          status: 401,
          headers: { 'Content-Type': 'application/problem+json' },
        }),
      )
      // Login CSRF + failed attempt (401 bad credentials)
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'csrf-a' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 401, detail: 'Credenciales no válidas.' }), {
          status: 401,
          headers: { 'Content-Type': 'application/problem+json' },
        }),
      )
      // Second login CSRF + success + rotation CSRF
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'csrf-b' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 2,
            username: 'm.sanchez',
            name: 'María Sánchez',
            roleId: 1,
            roleName: 'Administrativo',
            enabled: true,
            permissions: ['WORKS_READ'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'csrf-c' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();

    render(
      <AuthSessionProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/inicio" element={<div data-testid="home-landed">Inicio BRICA</div>} />
          </Routes>
        </MemoryRouter>
      </AuthSessionProvider>,
    );

    await waitFor(() => expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument());

    expect(screen.queryByText(/Recordar contraseña/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Mantener sesión iniciada/i)).not.toBeInTheDocument();

    const userInput = screen.getByLabelText('Usuario') as HTMLInputElement;
    const passInput = screen.getByLabelText('Contraseña') as HTMLInputElement;
    expect(userInput.value).toBe('');
    expect(passInput.value).toBe('');
    expect(passInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(passInput.type).toBe('text');
    await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(passInput.type).toBe('password');

    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Introduzca su usuario y contraseña para continuar.');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await user.type(userInput, 'm.sanchez');
    await user.type(passInput, 'wrong');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Credenciales no válidas.'));

    await user.clear(passInput);
    await user.type(passInput, 'Secret123!');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await waitFor(() => expect(screen.getByTestId('home-landed')).toBeInTheDocument());
  });
});
