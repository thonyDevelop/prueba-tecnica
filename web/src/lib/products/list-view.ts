/**
 * Qué muestra el listado según el estado de la consulta. Módulo puro.
 */
import type { Product } from '../../types/api';

export type ListQueryState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | { status: 'success'; data: readonly Product[] };

export type ListView =
  | { kind: 'loading' }
  | { kind: 'error'; error: unknown }
  | { kind: 'empty' }
  | { kind: 'table'; products: readonly Product[] };

export function resolveListView(state: ListQueryState): ListView {
  switch (state.status) {
    case 'loading':
      return { kind: 'loading' };
    case 'error':
      return { kind: 'error', error: state.error };
    case 'success':
      return state.data.length === 0
        ? { kind: 'empty' }
        : { kind: 'table', products: state.data };
  }
}

/** Quita un producto del listado ya cargado, sin volver a pedirlo. */
export function withoutProduct(
  products: readonly Product[],
  id: number,
): Product[] {
  return products.filter((p) => p.id !== id);
}

/** UPC → id, para el aviso de UPC duplicado antes de enviar (HU-02 #5). */
export function upcIndex(
  products: readonly Product[],
): ReadonlyMap<string, number> {
  return new Map(products.map((p) => [p.upcCode, p.id]));
}
