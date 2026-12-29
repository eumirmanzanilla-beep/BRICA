export interface TemplateDiagnostic {
  code: string;
  location: string;
  marker: string;
  message: string;
}

export interface ApiProblemPayload {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  code?: string;
  suggestion?: string;
  errors?: Record<string, string>;
  diagnostics?: TemplateDiagnostic[];
  updatedAnalysis?: unknown;
}

export class ApiProblemError extends Error {
  readonly status: number;
  readonly code: string;
  readonly title: string;
  readonly detail: string;
  readonly suggestion: string | undefined;
  readonly errors: Record<string, string>;
  readonly diagnostics: TemplateDiagnostic[];
  readonly updatedAnalysis: unknown;

  constructor(status: number, payload: ApiProblemPayload = {}) {
    const title = payload.title?.trim() || defaultTitleForStatus(status);
    const detail = payload.detail?.trim() || defaultDetailForStatus(status);
    super(detail);
    this.name = 'ApiProblemError';
    this.status = payload.status ?? status;
    this.code = payload.code?.trim() || defaultCodeForStatus(status);
    this.title = title;
    this.detail = detail;
    this.suggestion = payload.suggestion?.trim() || undefined;
    this.errors = payload.errors ?? {};
    this.diagnostics = Array.isArray(payload.diagnostics) ? payload.diagnostics : [];
    this.updatedAnalysis = payload.updatedAnalysis;
  }
}

export class NetworkUnavailableError extends Error {
  constructor(message = 'No se pudo establecer comunicación con el servidor BRICA.') {
    super(message);
    this.name = 'NetworkUnavailableError';
  }
}

export async function parseProblemResponse(response: Response): Promise<ApiProblemError> {
  let payload: ApiProblemPayload = {};
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    try {
      const parsed = (await response.json()) as unknown;
      if (parsed && typeof parsed === 'object') {
        payload = parsed as ApiProblemPayload;
      }
    } catch {
      payload = {};
    }
  }
  return new ApiProblemError(response.status, payload);
}

function defaultCodeForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'VALIDATION_ERROR';
    case 401:
      return 'AUTHENTICATION_REQUIRED';
    case 403:
      return 'ACCESS_DENIED';
    case 404:
      return 'NOT_FOUND';
    case 409:
      return 'CONFLICT';
    case 412:
      return 'PRECONDITION_FAILED';
    case 413:
      return 'UPLOAD_TOO_LARGE';
    case 428:
      return 'PRECONDITION_REQUIRED';
    case 503:
      return 'SERVICE_UNAVAILABLE';
    default:
      return 'INTERNAL_ERROR';
  }
}

function defaultTitleForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Datos inválidos';
    case 401:
      return 'Sesión requerida';
    case 403:
      return 'Acceso denegado';
    case 404:
      return 'Recurso no encontrado';
    case 409:
      return 'Conflicto de operación';
    case 412:
      return 'Registro actualizado por otro usuario';
    case 413:
      return 'Archivo demasiado grande';
    case 428:
      return 'Falta condición de concurrencia';
    default:
      return 'Error del servidor';
  }
}

function defaultDetailForStatus(status: number): string {
  switch (status) {
    case 401:
      return 'Su sesión ha expirado o requiere iniciar sesión nuevamente.';
    case 403:
      return 'No cuenta con permisos para realizar esta acción.';
    case 412:
      return 'El registro fue modificado en otra sesión. Recargue para conservar sus cambios con la versión vigente.';
    case 413:
      return 'El archivo supera el límite permitido de 10 MiB.';
    default:
      return 'Ocurrió un error al procesar la solicitud.';
  }
}
