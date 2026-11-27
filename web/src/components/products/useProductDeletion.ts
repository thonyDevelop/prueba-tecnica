'use client';

import { useCallback, useReducer, useRef } from 'react';
import { ApiError, describeError } from '@/lib/api/errors';
import { useAuthenticatedSession } from '@/lib/auth/session-context';
import {
  deleteReducer,
  initialDeleteState,
} from '@/lib/products/delete-reducer';
import { deleteProduct } from '@/services/products.service';
import type { Product } from '@/types/api';

interface Options {
  /** El producto se eliminó. */
  onDeleted: (product: Product) => void;
  /** La API respondió 404: otro usuario ya lo había eliminado. */
  onMissing: (product: Product) => void;
}

/**
 * Eliminación con confirmación mediante GET /products/:id/delete (§9).
 * - El reducer solo permite una eliminación a la vez.
 * - Además, una referencia bloquea un segundo clic antes de que React vuelva
 *   a renderizar.
 * - 401: el cliente ya cierra la sesión. 403: se muestra el mensaje de la API
 *   en el diálogo. 404: se trata como "ya no existe".
 */
export function useProductDeletion({ onDeleted, onMissing }: Options) {
  const { token } = useAuthenticatedSession();
  const [state, dispatch] = useReducer(deleteReducer, initialDeleteState);
  const inFlight = useRef(false);

  const request = useCallback(
    (product: Product) => dispatch({ type: 'requested', product }),
    [],
  );
  const cancel = useCallback(() => dispatch({ type: 'cancelled' }), []);

  const confirm = useCallback(async () => {
    const target = state.target;
    if (inFlight.current || state.status !== 'confirming' || !target) return;
    inFlight.current = true;
    dispatch({ type: 'started' });
    try {
      await deleteProduct(token, target.id);
      dispatch({ type: 'finished' });
      onDeleted(target);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        dispatch({ type: 'finished' });
        onMissing(target);
      } else if (error instanceof ApiError && error.status === 401) {
        dispatch({ type: 'finished' });
      } else {
        dispatch({ type: 'failed', message: describeError(error) });
      }
    } finally {
      inFlight.current = false;
    }
  }, [state.status, state.target, token, onDeleted, onMissing]);

  return { state, request, cancel, confirm };
}
