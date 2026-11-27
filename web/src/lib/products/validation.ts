/**
 * Reglas del formulario de producto. Módulo puro (probado con node:test).
 *
 * Son las mismas que aplica la API (api/src/products/dto/product-fields.ts y
 * common/utils/iso-date.ts); el Front las repite para avisar antes de enviar
 * (HU-02 #4), pero la API sigue validando y es la que decide.
 */

/** UPC: exactamente 12 dígitos ASCII, como texto (D-U1: conserva los ceros). */
export const UPC_PATTERN = /^[0-9]{12}$/;

/** Longitudes de las columnas (FIELD_LIMITS de la API). */
export const FIELD_LIMITS = {
  upcDescription: 255,
  categoryCode: 20,
  subCategoryCode: 30,
  auditUser: 100,
} as const;

const ISO_UTC_SECONDS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/** Formatea como YYYY-MM-DDTHH:mm:ssZ (UTC, sin milisegundos). */
export function toIsoUtc(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/**
 * true si el texto tiene el formato YYYY-MM-DDTHH:mm:ssZ y la fecha existe.
 * La ida y vuelta rechaza fechas que JavaScript "desborda" (2026-02-30).
 */
export function isIsoUtcDate(value: string): boolean {
  if (!ISO_UTC_SECONDS.test(value)) return false;
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && toIsoUtc(date) === value;
}

/** Largo en puntos de código, como lo cuenta PostgreSQL (un emoji = 1). */
export function textLength(value: string): number {
  return [...value].length;
}

export interface ProductFormValues {
  upcCode: string;
  upcDescription: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export type ProductField = keyof ProductFormValues;
export type FieldErrors = Partial<Record<ProductField, string>>;

export interface ValidationContext {
  /** UPC existentes → id del producto (HU-02 #5: se revisa el listado completo). */
  existingUpcs: ReadonlyMap<string, number>;
  /** Id del producto que se edita; su propio UPC no cuenta como duplicado. */
  currentId?: number;
  /** Subcategorías válidas de la categoría elegida, si ya se cargaron. */
  subcategoryCodes?: readonly string[];
}

/** Orden de los campos en pantalla: el primero con error recibe el foco. */
export const FIELD_ORDER: readonly ProductField[] = [
  'upcCode',
  'upcDescription',
  'categoryCode',
  'subCategoryCode',
  'dateAdded',
  'updatedDate',
  'addedBy',
  'modifiedBy',
];

function validateUpc(raw: string, ctx: ValidationContext): string | undefined {
  const upc = raw.trim();
  if (!upc) return 'El UPC es obligatorio.';
  if (!UPC_PATTERN.test(upc)) {
    return 'El UPC debe tener exactamente 12 dígitos numéricos.';
  }
  const owner = ctx.existingUpcs.get(upc);
  if (owner !== undefined && owner !== ctx.currentId) {
    return `El UPC ${upc} ya existe en el catálogo.`;
  }
  return undefined;
}

function validateDate(value: string, label: string): string | undefined {
  if (!value.trim()) return `La ${label} es obligatoria.`;
  if (!isIsoUtcDate(value.trim())) {
    return `La ${label} debe tener el formato YYYY-MM-DDTHH:mm:ssZ (UTC) y ser una fecha válida.`;
  }
  return undefined;
}

function validateUser(value: string, label: string): string | undefined {
  if (!value.trim()) return `${label} es obligatorio.`;
  if (textLength(value.trim()) > FIELD_LIMITS.auditUser) {
    return `${label} no puede superar ${FIELD_LIMITS.auditUser} caracteres.`;
  }
  return undefined;
}

/** Devuelve un mensaje por campo inválido; un objeto vacío si todo es válido. */
export function validateProductForm(
  values: ProductFormValues,
  ctx: ValidationContext,
): FieldErrors {
  const errors: FieldErrors = {};

  errors.upcCode = validateUpc(values.upcCode, ctx);

  if (textLength(values.upcDescription.trim()) > FIELD_LIMITS.upcDescription) {
    errors.upcDescription = `La descripción no puede superar ${FIELD_LIMITS.upcDescription} caracteres.`;
  }

  if (!values.categoryCode.trim()) {
    errors.categoryCode = 'La categoría es obligatoria.';
  } else if (textLength(values.categoryCode) > FIELD_LIMITS.categoryCode) {
    errors.categoryCode = `La categoría no puede superar ${FIELD_LIMITS.categoryCode} caracteres.`;
  }

  const sub = values.subCategoryCode.trim();
  if (!sub) {
    errors.subCategoryCode = 'La subcategoría es obligatoria.';
  } else if (textLength(sub) > FIELD_LIMITS.subCategoryCode) {
    errors.subCategoryCode = `La subcategoría no puede superar ${FIELD_LIMITS.subCategoryCode} caracteres.`;
  } else if (ctx.subcategoryCodes && !ctx.subcategoryCodes.includes(sub)) {
    errors.subCategoryCode = `La subcategoría ${sub} no pertenece a la categoría ${values.categoryCode}.`;
  }

  errors.dateAdded = validateDate(values.dateAdded, 'fecha de alta');
  errors.updatedDate = validateDate(
    values.updatedDate,
    'fecha de modificación',
  );
  errors.addedBy = validateUser(values.addedBy, 'El usuario que dio de alta');
  errors.modifiedBy = validateUser(
    values.modifiedBy,
    'El usuario que modifica',
  );

  for (const field of FIELD_ORDER) {
    if (errors[field] === undefined) delete errors[field];
  }
  return errors;
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function firstInvalidField(errors: FieldErrors): ProductField | null {
  return FIELD_ORDER.find((field) => errors[field] !== undefined) ?? null;
}
