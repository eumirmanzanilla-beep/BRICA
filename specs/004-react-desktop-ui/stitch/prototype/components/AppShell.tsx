import React, { useState } from 'react';
import { useBrica } from '../context/BricaContext';
import type { RoutePath } from '../types/brica';
import { Icon } from './Icon';

interface NavItem {
  label: string;
  icon: string;
  path: RoutePath;
  matchPaths: RoutePath[];
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'Inicio',
    icon: 'home',
    path: '/inicio',
    matchPaths: ['/inicio'],
  },
  {
    label: 'Clientes',
    icon: 'business',
    path: '/clientes',
    matchPaths: ['/clientes', '/cliente-ficha'],
  },
  {
    label: 'Obras',
    icon: 'folder_open',
    path: '/obras',
    matchPaths: ['/obras', '/obra-registro', '/obra-generacion', '/obra-previsualizacion'],
  },
  {
    label: 'Paquetes',
    icon: 'inventory_2',
    path: '/paquetes',
    matchPaths: ['/paquetes'],
  },
  {
    label: 'Historial',
    icon: 'history',
    path: '/historial',
    matchPaths: ['/historial'],
  },
  {
    label: 'Catálogo documental',
    icon: 'description',
    path: '/catalogo',
    matchPaths: ['/catalogo', '/campo-referencial'],
  },
  {
    label: 'Configuraciones',
    icon: 'settings',
    path: '/configuraciones',
    matchPaths: ['/configuraciones'],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { route, navigate, logout } = useBrica();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (path: RoutePath) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-surface text-on-surface font-body">
      {/* Mobile top bar */}
      <div className="lg:hidden bg-sidebar-bg text-on-sidebar px-4 py-3 flex items-center justify-between border-b border-sidebar-hover sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded bg-on-sidebar text-sidebar-bg flex items-center justify-center shrink-0">
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="16" height="16" stroke="currentColor" strokeWidth="1.6" />
              <line x1="2" y1="9" x2="18" y2="9" stroke="currentColor" strokeWidth="1.6" />
              <line x1="9" y1="9" x2="9" y2="18" stroke="currentColor" strokeWidth="1.6" />
            </svg>
          </div>
          <span className="font-headline text-title-md text-on-sidebar leading-tight">BRICA</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
          className="p-1.5 rounded text-on-sidebar hover:bg-sidebar-hover transition-colors"
        >
          <Icon name={mobileOpen ? 'close' : 'menu'} />
        </button>
      </div>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Barra lateral fija de 220px */}
      <aside
        className={`w-sidebar shrink-0 bg-sidebar-bg text-on-sidebar flex flex-col justify-between z-40 fixed inset-y-0 left-0 transform transition-transform duration-150 lg:static lg:translate-x-0 lg:min-h-screen ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col">
          {/* Marca BRICA */}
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

          {/* Navegación principal */}
          <nav aria-label="Navegación principal" className="p-3 flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = item.matchPaths.includes(route.path);
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNav(item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full text-left flex items-center gap-2.5 px-3 py-2 rounded transition-colors duration-state-change whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-sidebar-hover text-on-sidebar font-label text-label-md'
                      : 'text-on-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar font-body text-body-md'
                  }`}
                >
                  <Icon name={item.icon} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Pie de barra lateral */}
        <div className="p-3 border-t border-sidebar-hover flex flex-col gap-2">
          <div className="px-3 py-1.5 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-success shrink-0" aria-hidden="true" />
            <span className="font-label text-label-sm text-on-sidebar-muted">Servidor conectado</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              logout();
            }}
            className="w-full text-left flex items-center gap-2.5 px-3 py-2 rounded text-on-sidebar-muted hover:bg-sidebar-hover hover:text-on-sidebar font-body text-body-md transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <Icon name="logout" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Área principal */}
      <div className="flex-1 min-w-0 flex flex-col">{children}</div>
    </div>
  );
}
