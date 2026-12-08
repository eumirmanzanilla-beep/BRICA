import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES } from '../../config/clientConfig';
import { useAuthSession } from '../http/serverSession';
import { satisfiesAccessRule, type RouteAccessRule } from './permissions';

interface ProtectedRouteProps {
  access?: RouteAccessRule;
  children: ReactNode;
}

export function ProtectedRoute({ access, children }: ProtectedRouteProps) {
  const { status, account } = useAuthSession();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-6">
        <div className="bg-surface-card border border-border-subtle rounded-md px-6 py-4 font-body text-body-md text-on-surface-variant">
          Verificando sesión activa…
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated' || !account) {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (access && !satisfiesAccessRule(account, access)) {
    return (
      <section aria-labelledby="access-denied-title" className="p-8 max-w-2xl">
        <div className="bg-surface-card border border-danger/30 rounded-lg p-6 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-danger">
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">lock</span>
            <h1 id="access-denied-title" className="font-headline text-headline-md text-on-surface">
              Acceso restringido
            </h1>
          </div>
          <p className="font-body text-body-md text-on-surface-variant">
            Tu perfil actual ({account.roleName}) no tiene permisos asignados para acceder a esta sección.
          </p>
        </div>
      </section>
    );
  }

  return <>{children}</>;
}
