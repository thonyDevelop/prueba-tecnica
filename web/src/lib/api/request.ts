/**
 * Construye la petición según el contrato de transporte del JWT (§7, D-S10).
 * Módulo puro para poder probarlo con node:test.
 *
 * - GET: header `Authorization: Bearer <token>`.
 * - POST, PUT, PATCH y DELETE: campo `token` dentro del body JSON.
 *
 * El backend es estricto (no acepta el token en el otro lugar), así que esta
 * regla vive en un solo sitio.
 */

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

const BODY_TOKEN_METHODS: ReadonlySet<HttpMethod> = new Set([
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
]);

export interface RequestParts {
  method: HttpMethod;
  token?: string | null;
  body?: Record<string, unknown>;
}

export function buildRequestInit({
  method,
  token,
  body,
}: RequestParts): RequestInit {
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (!BODY_TOKEN_METHODS.has(method)) {
    if (body !== undefined) {
      throw new Error(`Una petición ${method} no puede llevar body`);
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    return { method, headers };
  }

  headers['Content-Type'] = 'application/json';
  const payload = token ? { ...body, token } : { ...body };
  return { method, headers, body: JSON.stringify(payload) };
}

/** Une la URL base con la ruta y la query, codificando cada valor. */
export function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string>,
): string {
  const url = new URL(
    `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`,
  );
  for (const [key, value] of Object.entries(query ?? {})) {
    url.searchParams.set(key, value);
  }
  return url.toString();
}
