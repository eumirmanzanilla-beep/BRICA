import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../config/clientConfig';
import { ApiProblemError, NetworkUnavailableError } from '../../core/http/apiProblem';
import { useAuthSession } from '../../core/http/serverSession';
import { Button } from '../../core/ui/Button';

interface LocationState {
  from?: string;
}

export function LoginPage() {
  const { status, login } = useAuthSession();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LocationState | null;
  const targetPath = state?.from && state.from !== ROUTES.LOGIN ? state.from : ROUTES.HOME;

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') {
    return <Navigate to={targetPath} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!username.trim() || !password) {
      setErrorMessage('Introduzca su usuario y contraseña para continuar.');
      return;
    }

    setErrorMessage(null);
    setSubmitting(true);
    try {
      await login(username, password);
      navigate(targetPath, { replace: true });
    } catch (error) {
      if (error instanceof ApiProblemError || error instanceof NetworkUnavailableError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('No se pudo iniciar sesión. Intente nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-surface flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-surface-card border border-border-subtle rounded-md p-8 flex flex-col gap-6">
        <header className="flex items-center gap-3 border-b border-border-subtle pb-4">
          <div className="w-8 h-8 rounded bg-engineering-blue text-on-primary flex items-center justify-center shrink-0">
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="16" height="16" stroke="currentColor" strokeWidth="1.6" />
              <line x1="2" y1="9" x2="18" y2="9" stroke="currentColor" strokeWidth="1.6" />
              <line x1="9" y1="9" x2="9" y2="18" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </div>
          <div className="flex flex-col">
            <span className="font-label text-label-sm text-on-surface-variant">BRICA</span>
            <h1 className="font-headline text-headline-lg text-on-surface leading-tight">Iniciar sesión</h1>
          </div>
        </header>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4" noValidate>
          {errorMessage && (
            <div
              role="alert"
              className="bg-danger-tint border border-danger/30 rounded px-3 py-2.5 flex items-start gap-2"
            >
              <span className="material-symbols-outlined text-title-md text-danger shrink-0" aria-hidden="true">
                error
              </span>
              <span className="font-label text-label-sm text-on-danger-tint">{errorMessage}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-user" className="font-label text-label-md text-on-surface">
              Usuario
            </label>
            <input
              id="login-user"
              name="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nombre de usuario"
              autoComplete="username"
              required
              disabled={submitting}
              className="w-full px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none disabled:bg-surface"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className="font-label text-label-md text-on-surface">
              Contraseña
            </label>
            <div className="relative flex items-center">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña"
                autoComplete="current-password"
                required
                disabled={submitting}
                className="w-full pl-3 pr-36 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none disabled:bg-surface"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 px-2 py-1 rounded text-on-surface-variant hover:bg-surface-hover font-label text-label-sm whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue"
              >
                {showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" loading={submitting} className="w-full py-2.5">
              {submitting ? 'Validando acceso…' : 'Iniciar sesión'}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}
