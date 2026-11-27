import { apiRequest } from '@/lib/api/client';
import type { Category, Subcategory } from '@/types/api';

/** GET /categories (Bearer; admin y manager). */
export function listCategories(
  token: string,
  signal?: AbortSignal,
): Promise<Category[]> {
  return apiRequest<Category[]>('/categories', { token, signal });
}

/** GET /categories/:categoryCode/subcategories (Bearer; admin y manager). */
export function listSubcategories(
  token: string,
  categoryCode: string,
  signal?: AbortSignal,
): Promise<Subcategory[]> {
  return apiRequest<Subcategory[]>(
    `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
    { token, signal },
  );
}
