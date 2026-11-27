/** Métodos en los que el token viaja en el body, campo `token` (§7, HU-02 #9). */
const BODY_TOKEN_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

interface RequestLike {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

/**
 * Extrae el JWT según el contrato del enunciado (decisión D-S10):
 * - GET, HEAD y OPTIONS: header `Authorization: Bearer <token>`.
 * - POST, PUT, PATCH y DELETE: campo `token` del body JSON.
 *
 * Es estricto: en una mutación no se acepta el header ni en un GET el body.
 * Devuelve null si no hay token donde corresponde.
 */
export function extractToken(req: RequestLike): string | null {
  if (BODY_TOKEN_METHODS.has(req.method.toUpperCase())) {
    const body = req.body as { token?: unknown } | undefined;
    const token = body?.token;
    return typeof token === 'string' && token.trim() ? token.trim() : null;
  }

  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  return match ? match[1] : null;
}

/** Dónde se espera el token, para el mensaje de error. */
export function expectedTokenLocation(method: string): string {
  return BODY_TOKEN_METHODS.has(method.toUpperCase())
    ? 'el campo "token" del body'
    : 'el header "Authorization: Bearer <token>"';
}
