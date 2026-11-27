import { apiRequest } from '@/lib/api/client';
import type { Product } from '@/types/api';

/** GET /products (Bearer; admin y manager). Devuelve todos, ordenados por id. */
export function listProducts(
  token: string,
  signal?: AbortSignal,
): Promise<Product[]> {
  return apiRequest<Product[]>('/products', { token, signal });
}
