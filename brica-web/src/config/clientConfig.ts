export const clientConfig = {
  API_BASE_PATH: '/api/v1',
  MAX_UPLOAD_BYTES: 10 * 1024 * 1024, // 10 MiB
  DEFAULT_VAT_RATE: 0.16,
  DEFAULT_PAGE_SIZE: 20,
  SELECTOR_PAGE_SIZE: 50,
  HEALTH_POLL_INTERVAL_MS: 30_000,
} as const;

export const ROUTES = {
  LOGIN: '/login',
  HOME: '/inicio',
  CLIENTS: '/clientes',
  CLIENT_NEW: '/clientes/nuevo',
  CLIENT_DETAIL: '/clientes/:id',
  WORKS: '/obras',
  WORK_NEW: '/obras/nueva',
  WORK_EDIT: '/obras/:id/editar',
  WORK_GENERATION: '/obras/:id/generacion',
  WORK_PREVIEW: '/obras/:id/previsualizacion',
  PACKAGES: '/paquetes',
  HISTORY: '/historial',
  CATALOG: '/catalogo',
  CATALOG_NEW: '/catalogo/nuevo',
  CATALOG_EDIT: '/catalogo/:id/editar',
  SETTINGS: '/configuraciones',
} as const;
