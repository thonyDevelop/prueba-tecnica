import { toIsoUtc } from '../common/utils/iso-date';
import type { Product } from './product.entity';

/**
 * Representación pública de un producto. Los nombres de campo son los del
 * enunciado en camelCase (§4, `upcDescription`). Las fechas van en UTC ISO 8601
 * sin milisegundos y el UPC como texto, con sus ceros a la izquierda.
 */
export interface ProductResponse {
  id: number;
  sourceId: number | null;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export function toProductResponse(p: Product): ProductResponse {
  return {
    id: p.id,
    sourceId: p.sourceId,
    upcCode: p.upcCode,
    upcDescription: p.upcDescription,
    categoryCode: p.categoryCode,
    subCategoryCode: p.subCategoryCode,
    dateAdded: toIsoUtc(p.dateAdded),
    updatedDate: toIsoUtc(p.updatedDate),
    addedBy: p.addedBy,
    modifiedBy: p.modifiedBy,
  };
}
