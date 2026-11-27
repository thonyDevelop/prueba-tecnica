/** Ruta a la que se entra después del login si no hay otra indicada. */
export const DEFAULT_AUTHENTICATED_PATH = '/products';

/**
 * Valida el parámetro `next` del login para evitar redirecciones abiertas:
 * solo se aceptan rutas internas (empiezan con una sola "/") y nunca el propio
 * login.
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//')) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  if (next.includes('\\') || /[\u0000-\u001f]/.test(next)) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  if (
    next === '/login' ||
    next.startsWith('/login?') ||
    next.startsWith('/login/')
  ) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  return next;
}
