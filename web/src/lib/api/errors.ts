/**
 * Normalización de errores HTTP. Módulo puro (sin React ni Next) para poder
 * probarlo con node:test.
 */

/** status 0 = la petición no llegó a la API (red, CORS, API apagada). */
export const NETWORK_ERROR_STATUS = 0;

const FALLBACK_MESSAGES: Record<number, string> = {
  [NETWORK_ERROR_STATUS]:
    'No se pudo conectar con la API. Verifica que esté en ejecución e inténtalo de nuevo.',
  400: 'La solicitud no es válida.',
  401: 'Tu sesión no es válida. Inicia sesión de nuevo.',
  403: 'No tienes permisos para realizar esta acción.',
  404: 'El recurso solicitado no existe.',
  409: 'El registro ya existe.',
};
const SERVER_ERROR_MESSAGE = 'Error interno del servidor.';
const UNKNOWN_ERROR_MESSAGE = 'Ocurrió un error inesperado.';

export class ApiError extends Error {
  /** Código HTTP, o 0 si no hubo respuesta. */
  readonly status: number;
  /** Todos los mensajes de la API (un error de validación puede traer varios). */
  readonly messages: string[];
  /** Identificador que el backend registra en su log (D-S4). */
  readonly errorId: string | undefined;

  constructor(status: number, messages: string[], errorId?: string) {
    super(messages.join(' · '));
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
    this.errorId = errorId;
  }

  get isNetworkError(): boolean {
    return this.status === NETWORK_ERROR_STATUS;
  }
}

function fallbackMessage(status: number): string {
  if (status >= 500) return SERVER_ERROR_MESSAGE;
  return FALLBACK_MESSAGES[status] ?? UNKNOWN_ERROR_MESSAGE;
}

/**
 * Convierte una respuesta no exitosa en ApiError. Usa el `message` del formato
 * de error del backend (string o string[]); si el cuerpo no lo trae (proxy,
 * HTML, vacío), usa un mensaje genérico según el código. Nunca incluye el
 * cuerpo crudo.
 */
export function toApiError(status: number, body: unknown): ApiError {
  const record =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>)
      : {};

  const raw = record.message;
  const messages = (Array.isArray(raw) ? raw : [raw]).filter(
    (m): m is string => typeof m === 'string' && m.trim() !== '',
  );
  const errorId =
    typeof record.errorId === 'string' ? record.errorId : undefined;

  return new ApiError(
    status,
    messages.length > 0 ? messages : [fallbackMessage(status)],
    errorId,
  );
}

export function networkError(): ApiError {
  return new ApiError(NETWORK_ERROR_STATUS, [
    fallbackMessage(NETWORK_ERROR_STATUS),
  ]);
}

/**
 * Texto para mostrar al usuario. En los errores 5xx agrega el errorId, que es
 * lo que soporte necesita para encontrar el detalle en el log del servidor.
 */
export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) return UNKNOWN_ERROR_MESSAGE;
  if (error.status >= 500 && error.errorId) {
    return `${error.message} Código de referencia: ${error.errorId}.`;
  }
  return error.message;
}
