/**
 * Flujo de eliminación con confirmación (HU-02 #8) como reducer puro:
 * solo hay un producto a la vez en confirmación, y mientras la petición está
 * en curso no se puede pedir otra eliminación ni cerrar el diálogo.
 */
import type { Product } from '../../types/api';

export interface DeleteState {
  target: Product | null;
  status: 'idle' | 'confirming' | 'deleting';
  error: string | null;
}

export type DeleteAction =
  | { type: 'requested'; product: Product }
  | { type: 'cancelled' }
  | { type: 'started' }
  | { type: 'failed'; message: string }
  | { type: 'finished' };

export const initialDeleteState: DeleteState = {
  target: null,
  status: 'idle',
  error: null,
};

export function deleteReducer(
  state: DeleteState,
  action: DeleteAction,
): DeleteState {
  switch (action.type) {
    case 'requested':
      return state.status === 'idle'
        ? { target: action.product, status: 'confirming', error: null }
        : state;
    case 'cancelled':
      return state.status === 'confirming' ? initialDeleteState : state;
    case 'started':
      return state.status === 'confirming'
        ? { ...state, status: 'deleting', error: null }
        : state;
    case 'failed':
      return state.status === 'deleting'
        ? { ...state, status: 'confirming', error: action.message }
        : state;
    case 'finished':
      return state.status === 'deleting' ? initialDeleteState : state;
    default:
      return state;
  }
}
