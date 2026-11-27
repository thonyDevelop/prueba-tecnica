/**
 * Contratos de la API NestJS (api/src). Se copian a mano porque los proyectos
 * están separados a propósito (D-A1); un cambio en el backend debe reflejarse
 * aquí. Referencia: ia/planes/08-autenticacion.md y 09-api-productos.md.
 */

/** Roles del enunciado (§7). Valores literales que emite la API en el JWT. */
export type Role = 'admin' | 'manager';

/** GET /auth/login?username=&password= → 200. */
export interface LoginResponse {
  accessToken: string;
}

/** GET /products y GET /products/:id → 200 (api/src/products/product-response.ts). */
export interface Product {
  id: number;
  sourceId: number | null;
  /** Texto de 12 dígitos; conserva los ceros a la izquierda (D-U1). */
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  /** UTC ISO 8601 sin milisegundos: YYYY-MM-DDTHH:mm:ssZ. */
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

/** GET /categories → 200. */
export interface Category {
  code: string;
  name: string | null;
}

/** GET /categories/:categoryCode/subcategories → 200. */
export interface Subcategory {
  code: string;
  categoryCode: string;
  name: string | null;
}
