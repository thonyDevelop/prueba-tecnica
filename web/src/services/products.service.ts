import { apiRequest } from '@/lib/api/client';
import type { ProductRequestBody } from '@/lib/products/form';
import type { Product } from '@/types/api';

/** GET /products (Bearer; admin y manager). Devuelve todos, ordenados por id. */
export function listProducts(
  token: string,
  signal?: AbortSignal,
): Promise<Product[]> {
  return apiRequest<Product[]>('/products', { token, signal });
}

/** GET /products/:id (Bearer; admin y manager). 404 si no existe. */
export function getProduct(
  token: string,
  id: string | number,
  signal?: AbortSignal,
): Promise<Product> {
  return apiRequest<Product>(`/products/${encodeURIComponent(String(id))}`, {
    token,
    signal,
  });
}

/** POST /products (token en el body; solo admin). */
export function createProduct(
  token: string,
  body: ProductRequestBody,
): Promise<Product> {
  return apiRequest<Product>('/products', {
    method: 'POST',
    token,
    body: { ...body },
  });
}

/**
 * PUT /products/:id (token en el body; solo admin). El formulario envía el
 * producto completo, así que se usa el reemplazo y no PATCH (D-E2).
 */
export function updateProduct(
  token: string,
  id: number,
  body: ProductRequestBody,
): Promise<Product> {
  return apiRequest<Product>(`/products/${id}`, {
    method: 'PUT',
    token,
    body: { ...body },
  });
}

export interface DeleteProductResponse {
  deleted: true;
  id: number;
}

/**
 * GET /products/:id/delete (§9; solo admin). Es el endpoint que exige el PDF.
 * Como es un GET, el token va en `Authorization: Bearer` (D-E1) y se llama con
 * fetch después de pedir confirmación, nunca como un enlace.
 */
export function deleteProduct(
  token: string,
  id: number,
): Promise<DeleteProductResponse> {
  return apiRequest<DeleteProductResponse>(`/products/${id}/delete`, {
    token,
  });
}
