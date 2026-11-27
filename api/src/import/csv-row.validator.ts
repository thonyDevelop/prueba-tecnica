import { parseIsoUtc } from '../common/utils/iso-date';
import { hasValidUpcCheckDigit, isValidUpcFormat } from '../common/utils/upc';
import { EXPECTED_HEADER } from './csv-reader';

/** Motivos de rechazo (decisión D-I6). Una fila puede tener varios. */
export const REJECTION_REASONS = {
  INVALID_COLUMN_COUNT: 'INVALID_COLUMN_COUNT',
  INVALID_UPC: 'INVALID_UPC',
  MISSING_CATEGORY: 'MISSING_CATEGORY',
  MISSING_SUBCATEGORY: 'MISSING_SUBCATEGORY',
  SUBCATEGORY_CATEGORY_MISMATCH: 'SUBCATEGORY_CATEGORY_MISMATCH',
  INVALID_DATE_ADDED: 'INVALID_DATE_ADDED',
  INVALID_UPDATED_DATE: 'INVALID_UPDATED_DATE',
  MISSING_AUDIT_USER: 'MISSING_AUDIT_USER',
  DESCRIPTION_TOO_LONG: 'DESCRIPTION_TOO_LONG',
  CATEGORY_TOO_LONG: 'CATEGORY_TOO_LONG',
  SUBCATEGORY_TOO_LONG: 'SUBCATEGORY_TOO_LONG',
  AUDIT_USER_TOO_LONG: 'AUDIT_USER_TOO_LONG',
} as const;

/**
 * Límites reales de las columnas (migración InitialSchema). Superarlos haría
 * fallar el INSERT y revertiría la carga entera; por eso se rechaza la fila.
 * Una prueba de integración compara estos valores con information_schema.
 */
export const FIELD_LIMITS = {
  upcDescription: 255, // products.upc_description VARCHAR(255)
  categoryCode: 20, // categories.code / products.category_code VARCHAR(20)
  subCategoryCode: 30, // subcategories.code / products.subcategory_code VARCHAR(30)
  auditUser: 100, // products.added_by / modified_by VARCHAR(100)
} as const;

/** Máximo de products.source_id (INTEGER de PostgreSQL). */
const PG_INTEGER_MAX = 2_147_483_647;

/** Largo en caracteres, como lo mide PostgreSQL (puntos de código, no UTF-16). */
function charLength(value: string): number {
  return [...value].length;
}

/** Advertencias que no impiden aceptar la fila (decisión D-I9). */
export const WARNINGS = {
  EMPTY_DESCRIPTION: 'EMPTY_DESCRIPTION',
  UPDATED_BEFORE_ADDED: 'UPDATED_BEFORE_ADDED',
  UPC_CHECK_DIGIT: 'UPC_CHECK_DIGIT',
} as const;

export type RejectionReason =
  (typeof REJECTION_REASONS)[keyof typeof REJECTION_REASONS];
export type ImportWarning = (typeof WARNINGS)[keyof typeof WARNINGS];

/** Datos de una fila ya normalizados y válidos, listos para el modelo. */
export interface ValidRowData {
  sourceId: number | null;
  upcDescription: string | null;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
}

export type RowValidation =
  | { valid: true; data: ValidRowData; warnings: ImportWarning[] }
  | { valid: false; reasons: RejectionReason[]; warnings: ImportWarning[] };

/**
 * Valida y normaliza **una** fila de forma aislada; no conoce las demás filas
 * ni la base de datos. La pertenencia de la subcategoría a su categoría y los
 * duplicados se resuelven en import-planner.ts.
 *
 * Normalización aprobada (D-I3): `trim` en todos los campos y mayúsculas en los
 * códigos de categoría y subcategoría. No se infiere ni se corrige ningún otro
 * dato (D-I8).
 */
export function validateCsvRow(fields: string[]): RowValidation {
  if (fields.length !== EXPECTED_HEADER.length) {
    return {
      valid: false,
      reasons: [REJECTION_REASONS.INVALID_COLUMN_COUNT],
      warnings: [],
    };
  }

  const [
    rawId,
    rawDescription,
    rawUpc,
    rawCategory,
    rawSubcategory,
    rawDateAdded,
    rawUpdatedDate,
    rawAddedBy,
    rawModifiedBy,
  ] = fields.map((f) => f.trim());

  const categoryCode = rawCategory.toUpperCase();
  const subCategoryCode = rawSubcategory.toUpperCase();
  const dateAdded = parseIsoUtc(rawDateAdded);
  const updatedDate = parseIsoUtc(rawUpdatedDate);

  const reasons: RejectionReason[] = [];
  if (!isValidUpcFormat(rawUpc)) reasons.push(REJECTION_REASONS.INVALID_UPC);
  if (!categoryCode) reasons.push(REJECTION_REASONS.MISSING_CATEGORY);
  if (!subCategoryCode) reasons.push(REJECTION_REASONS.MISSING_SUBCATEGORY);
  if (!dateAdded) reasons.push(REJECTION_REASONS.INVALID_DATE_ADDED);
  if (!updatedDate) reasons.push(REJECTION_REASONS.INVALID_UPDATED_DATE);
  if (!rawAddedBy || !rawModifiedBy) {
    reasons.push(REJECTION_REASONS.MISSING_AUDIT_USER);
  }
  if (charLength(rawDescription) > FIELD_LIMITS.upcDescription) {
    reasons.push(REJECTION_REASONS.DESCRIPTION_TOO_LONG);
  }
  if (charLength(categoryCode) > FIELD_LIMITS.categoryCode) {
    reasons.push(REJECTION_REASONS.CATEGORY_TOO_LONG);
  }
  if (charLength(subCategoryCode) > FIELD_LIMITS.subCategoryCode) {
    reasons.push(REJECTION_REASONS.SUBCATEGORY_TOO_LONG);
  }
  if (
    charLength(rawAddedBy) > FIELD_LIMITS.auditUser ||
    charLength(rawModifiedBy) > FIELD_LIMITS.auditUser
  ) {
    reasons.push(REJECTION_REASONS.AUDIT_USER_TOO_LONG);
  }

  const warnings: ImportWarning[] = [];
  if (!rawDescription) warnings.push(WARNINGS.EMPTY_DESCRIPTION);
  if (dateAdded && updatedDate && updatedDate < dateAdded) {
    warnings.push(WARNINGS.UPDATED_BEFORE_ADDED);
  }
  if (isValidUpcFormat(rawUpc) && !hasValidUpcCheckDigit(rawUpc)) {
    warnings.push(WARNINGS.UPC_CHECK_DIGIT);
  }

  if (reasons.length > 0 || !dateAdded || !updatedDate) {
    return { valid: false, reasons, warnings };
  }

  return {
    valid: true,
    warnings,
    data: {
      // El Id del CSV es solo informativo (no es obligatorio ni único). Si no
      // es un entero que quepa en INTEGER, se guarda NULL en lugar de rechazar la fila.
      sourceId:
        /^\d+$/.test(rawId) && Number(rawId) <= PG_INTEGER_MAX
          ? Number(rawId)
          : null,
      upcDescription: rawDescription || null,
      upcCode: rawUpc,
      categoryCode,
      subCategoryCode,
      dateAdded,
      updatedDate,
      addedBy: rawAddedBy,
      modifiedBy: rawModifiedBy,
    },
  };
}
