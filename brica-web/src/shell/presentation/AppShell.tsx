import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../config/clientConfig';
import { useServerHealth } from '../../core/http/serverHealthClient';
import { useAuthSession } from '../../core/http/serverSession';
import { ROUTE_PERMISSIONS, satisfiesAccessRule, type RouteAccessRule } from '../../core/navigation/permissions';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  access: RouteAccessRule;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: ROUTES.HOME, label: 'Inicio', icon: 'home', access: ROUTE_PERMISSIONS.HOME },
  { to: ROUTES.CLIENTS, label: 'Clientes', icon: 'business', access: ROUTE_PERMISSIONS.CLIENTS },
  { to: ROUTES.WORKS, label: 'Obras', icon: 'folder_open', access: ROUTE_PERMISSIONS.WORKS },
  { to: ROUTES.PACKAGES, label: 'Paquetes', icon: 'inventory_2', access: ROUTE_PERMISSIONS.PACKAGES },
  { to: ROUTES.HISTORY, label: 'Historial', icon: 'history', access: ROUTE_PERMISSIONS.HISTORY },
  { to: ROUTES.CATALOG, label: 'Catálogo documental', icon: 'description', access: ROUTE_PERMISSIONS.CATALOG },
  { to: ROUTES.SETTINGS, label: 'Configuraciones', icon: 'settings', access: ROUTE_PERMISSIONS.SETTINGS },
];

export function AppShell() {
  const { account, logout } = useAuthSession();
  const health = useServerHealth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) => satisfiesAccessRule(account, item.access));

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      navigate(ROUTES.LOGIN, { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const healthLabel =
    health === 'connected' ? 'Servidor conectado' : health === 'disconnected' ? 'Sin conexión' : 'Verificando conexión…';
  const healthDotClass =
    health === 'connected' ? 'bg-success' : health === 'disconnected' ? 'bg-danger' : 'bg-on-sidebar-muted';

  return (
    <div className="min-h-screen flex bg-surface">
      <aside
        aria-label="Barra lateral"
        className="w-sidebar shrink-0 bg-sidebar-bg text-on-sidebar min-h-screen flex flex-col justify-between"
      >
        <div className="flex flex-col">
          <div className="px-5 py-4 border-b border-sidebar-hover flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-on-sidebar text-sidebar-bg flex items-center justify-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="16" height="16" stroke="currentColor" strokeWidth="1.6" />
                <line x1="2" y1="9" x2="18" y2="9" stroke="currentColor" strokeWidth="1.6" />
                <line x1="9" y1="9" x2="9" y2="18" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-on-sidebar leading-tight">BRICA</span>
              <span className="font-label text-label-sm text-on-sidebar-muted">Archivo técnico</span>
            </div>
          </div>

          <nav aria-label="Navegación principal" className="p-3 flex flex-col gap-1">
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? 'flex items-center gap-2.5 px-3 py-2 rounded bg-sidebar-hover text-on-sidebar font-label text-label-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft'
                    : 'flex items-center gap-2.5 px-3 py-2 rounded text-on-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar font-body text-body-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft'
                }
              >
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-3 border-t border-sidebar-hover flex flex-col gap-2">
          {account && (
            <div className="px-3 py-1 flex flex-col">
              <span className="font-label text-label-sm text-on-sidebar truncate">{account.name}</span>
              <span className="font-label text-label-sm text-on-sidebar-muted truncate">{account.roleName}</span>
            </div>
          )}

          <div className="px-3 py-1.5 flex items-center gap-2" role="status" aria-live="polite">
            <span className={`w-2 h-2 rounded-full shrink-0 ${healthDotClass}`} aria-hidden="true" />
            <span className="font-label text-label-sm text-on-sidebar-muted">{healthLabel}</span>
          </div>

          <button
            type="button"
            disabled={signingOut}
            onClick={() => void handleLogout()}
            className="flex items-center gap-2.5 px-3 py-2 rounded text-on-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar font-body text-body-md transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-soft disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
              logout
            </span>
            <span>{signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <Outlet />
      </div>
    </div>
  );
}
