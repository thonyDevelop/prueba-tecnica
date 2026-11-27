'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuthenticatedSession } from '@/lib/auth/session-context';

export type QueryState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'success'; data: T };

/** Función de carga. Debe ser estable (definida fuera del componente). */
export type AuthenticatedFetcher<T> = (
  token: string,
  signal: AbortSignal,
) => Promise<T>;

/**
 * Carga datos de la API con el token de la sesión. Cancela la petición si el
 * componente se desmonta y permite reintentar. Un 401 lo resuelve el cliente
 * (cierra la sesión), así que aquí no se repite esa lógica.
 */
export function useApiQuery<T>(fetcher: AuthenticatedFetcher<T>): {
  state: QueryState<T>;
  retry: () => void;
  /** Actualiza los datos ya cargados (p. ej. quitar un producto eliminado). */
  setData: (update: (data: T) => T) => void;
} {
  const { token } = useAuthenticatedSession();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<QueryState<T>>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetcher(token, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ status: 'success', data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setState({ status: 'error', error });
      },
    );
    return () => controller.abort();
  }, [fetcher, token, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  const setData = useCallback((update: (data: T) => T) => {
    setState((current) =>
      current.status === 'success'
        ? { status: 'success', data: update(current.data) }
        : current,
    );
  }, []);

  return { state, retry, setData };
}
