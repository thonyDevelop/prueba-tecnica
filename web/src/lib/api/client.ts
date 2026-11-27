import { API_URL } from '@/lib/config';
import { networkError, toApiError } from './errors';
import { buildRequestInit, buildUrl, type HttpMethod } from './request';

export interface ApiRequestOptions {
  method?: HttpMethod;
  /** JWT de la sesión. Va en el header o en el body según el método. */
  token?: string | null;
  body?: Record<string, unknown>;
  query?: Record<string, string>;
  signal?: AbortSignal;
}

type UnauthorizedHandler = () => void;
let unauthorizedHandler: UnauthorizedHandler | null = null;

/**
 * El proveedor de sesión registra aquí qué hacer cuando la API rechaza el
 * token (401): descartar la sesión y volver al login. Así ese manejo no se
 * repite en cada pantalla.
 */
export function setUnauthorizedHandler(
  handler: UnauthorizedHandler | null,
): void {
  unauthorizedHandler = handler;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

/**
 * Único punto de salida hacia la API. Lanza ApiError ante cualquier fallo y
 * nunca escribe en consola el token, el body ni la URL (la del login lleva la
 * contraseña).
 */
export async function apiRequest<T>(
  path: string,
  { method = 'GET', token, body, query, signal }: ApiRequestOptions = {},
): Promise<T> {
  const url = buildUrl(API_URL, path, query);
  const init = buildRequestInit({ method, token, body });

  let response: Response;
  try {
    response = await fetch(url, { ...init, signal, cache: 'no-store' });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw networkError();
  }

  const data = await readBody(response);
  if (!response.ok) {
    const apiError = toApiError(response.status, data);
    // Solo una petición autenticada invalida la sesión; el 401 del login es
    // un error de credenciales y lo muestra el formulario.
    if (apiError.status === 401 && token) unauthorizedHandler?.();
    throw apiError;
  }
  return data as T;
}
