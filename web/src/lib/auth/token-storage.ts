/**
 * Persistencia del token en localStorage (§7, HU-03 #4, D-S9).
 *
 * Solo se guarda el accessToken: nunca la contraseña ni otros datos. Los
 * accesos van dentro de try/catch porque localStorage puede estar bloqueado
 * (modo privado, políticas del navegador).
 *
 * Limitación conocida: cualquier script de la página puede leer localStorage,
 * así que un XSS podría robar el token. Mitigación: React escapa todo el
 * contenido y no se usa dangerouslySetInnerHTML (ver ia/planes/10-frontend.md).
 */

const TOKEN_KEY = 'upc-catalog.accessToken';
/** Evento propio: localStorage no avisa a la misma pestaña que lo modifica. */
const CHANGE_EVENT = 'upc-catalog:session-change';

export function readToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function writeToken(token: string): void {
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } finally {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

export function clearToken(): void {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Sin acceso a localStorage no hay nada que borrar.
  } finally {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

/**
 * Avisa de los cambios del token en esta pestaña y en las demás (evento
 * `storage`): cerrar sesión en una pestaña la cierra en todas.
 */
export function subscribeToken(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === TOKEN_KEY) onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}
