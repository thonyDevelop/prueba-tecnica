'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { setUnauthorizedHandler } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { login } from '@/services/auth.service';
import { readSessionUser, type SessionUser } from './token';
import {
  clearToken,
  readToken,
  subscribeToken,
  writeToken,
} from './token-storage';

export type SessionState =
  /** Todavía no se leyó localStorage (render del servidor e hidratación). */
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; token: string; user: SessionUser };

/** Por qué terminó la sesión: decide el mensaje de la pantalla de login. */
export type SignOutReason = 'manual' | 'expired';

interface SessionContextValue {
  session: SessionState;
  signOutReason: SignOutReason | null;
  signIn: (username: string, password: string) => Promise<SessionUser>;
  signOut: (reason?: SignOutReason) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

/** En el servidor no hay localStorage: el estado es "cargando". */
const getServerSnapshot = (): undefined => undefined;

/**
 * Fuente única del estado de sesión. El token vive solo en localStorage y se
 * lee con useSyncExternalStore, así que todas las pestañas y componentes ven
 * el mismo valor sin duplicar estado.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const token = useSyncExternalStore<string | null | undefined>(
    subscribeToken,
    readToken,
    getServerSnapshot,
  );
  const [signOutReason, setSignOutReason] = useState<SignOutReason | null>(
    null,
  );

  const session = useMemo<SessionState>(() => {
    if (token === undefined) return { status: 'loading' };
    const user = token ? readSessionUser(token) : null;
    return token && user
      ? { status: 'authenticated', token, user }
      : { status: 'anonymous' };
  }, [token]);

  // Un token guardado que no tiene la forma esperada se descarta.
  const malformedToken = Boolean(token) && session.status === 'anonymous';
  useEffect(() => {
    if (malformedToken) clearToken();
  }, [malformedToken]);

  const signIn = useCallback(async (username: string, password: string) => {
    const accessToken = await login(username, password);
    const user = readSessionUser(accessToken);
    if (!user) {
      throw new ApiError(502, [
        'La API devolvió un token con un formato inesperado.',
      ]);
    }
    setSignOutReason(null);
    writeToken(accessToken);
    return user;
  }, []);

  const signOut = useCallback((reason: SignOutReason = 'manual') => {
    setSignOutReason(reason);
    clearToken();
  }, []);

  // Cualquier 401 de una petición autenticada cierra la sesión.
  useEffect(() => {
    setUnauthorizedHandler(() => signOut('expired'));
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const value = useMemo(
    () => ({ session, signOutReason, signIn, signOut }),
    [session, signOutReason, signIn, signOut],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSession debe usarse dentro de <SessionProvider>');
  }
  return context;
}

/**
 * Para componentes que solo se renderizan dentro de <RequireAuth>, donde la
 * sesión ya está garantizada.
 */
export function useAuthenticatedSession(): {
  token: string;
  user: SessionUser;
} {
  const { session } = useSession();
  if (session.status !== 'authenticated') {
    throw new Error('useAuthenticatedSession requiere una sesión iniciada');
  }
  return { token: session.token, user: session.user };
}
