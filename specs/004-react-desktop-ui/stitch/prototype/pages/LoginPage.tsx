import React, { useState } from 'react';
import { Icon } from '../components/Icon';
import { useBrica } from '../context/BricaContext';

export function LoginPage() {
  const { login } = useBrica();
  const [username, setUsername] = useState('m.sanchez');
  const [password, setPassword] = useState('••••••••••••');
  const [showPassword, setShowPassword] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [errorVisible, setErrorVisible] = useState(false);
  const [recoveryInfo, setRecoveryInfo] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorVisible(true);
      return;
    }
    setErrorVisible(false);
    login(username.trim());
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
            <h1 className="font-headline text-headline-lg text-on-surface leading-tight">
              Iniciar sesión
            </h1>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {errorVisible && (
            <div
              role="alert"
              className="bg-danger-tint border border-danger/30 rounded px-3 py-2.5 flex items-start gap-2"
            >
              <Icon name="error" className="text-title-md text-danger shrink-0" />
              <span className="font-label text-label-sm text-on-danger-tint">
                Introduzca su usuario y contraseña para continuar.
              </span>
            </div>
          )}

          {recoveryInfo && (
            <div
              role="status"
              className="bg-accent-soft border border-border-strong rounded px-3 py-2.5 flex items-start gap-2"
            >
              <Icon name="info" className="text-title-md text-on-accent-soft shrink-0" />
              <span className="font-label text-label-sm text-on-accent-soft">
                Contacte con el administrador del archivo técnico para restablecer su clave de acceso.
              </span>
            </div>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Usuario</span>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nombre de usuario"
              autoComplete="username"
              required
              className="w-full px-3 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-surface">Contraseña</span>
              <button
                type="button"
                onClick={() => setRecoveryInfo((v) => !v)}
                className="font-label text-label-sm text-engineering-blue hover:underline"
              >
                Recordar contraseña
              </button>
            </div>
            <div className="relative flex items-center">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
                className="w-full pl-3 pr-36 py-2 rounded bg-surface-card border border-border-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-engineering-blue focus:ring-1 focus:ring-engineering-blue focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2 px-2 py-1 rounded text-on-surface-variant hover:bg-surface-hover font-label text-label-sm whitespace-nowrap"
              >
                {showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              </button>
            </div>
          </label>

          <div className="pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={keepSignedIn}
                onChange={(e) => setKeepSignedIn(e.target.checked)}
                className="w-4 h-4 rounded-sm border-border-strong text-engineering-blue focus:ring-engineering-blue"
              />
              <span className="font-body text-body-md text-on-surface">
                Mantener sesión iniciada
              </span>
            </label>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-engineering-blue hover:bg-engineering-blue-hover text-on-primary font-label text-label-md border border-engineering-blue transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-engineering-blue focus-visible:ring-offset-1"
            >
              <span>Iniciar sesión</span>
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
