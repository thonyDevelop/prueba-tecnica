/**
 * Conversión entre el formulario y la API. Módulo puro (probado con node:test).
 */
import type { Product } from '../../types/api';
import {
  FIELD_ORDER,
  toIsoUtc,
  type FieldErrors,
  type ProductField,
  type ProductFormValues,
} from './validation.ts';

/** Body de POST /products y PUT /products/:id (sin `token`: lo agrega el cliente). */
export interface ProductRequestBody {
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

/**
 * Formulario de alta. Las fechas se proponen con la hora actual y los usuarios
 * son el de la sesión: la API rechaza (400) cualquier otro usuario (D-S11).
 */
export function emptyProductForm(
  username: string,
  now: Date = new Date(),
): ProductFormValues {
  const iso = toIsoUtc(now);
  return {
    upcCode: '',
    upcDescription: '',
    categoryCode: '',
    subCategoryCode: '',
    dateAdded: iso,
    updatedDate: iso,
    addedBy: username,
    modifiedBy: username,
  };
}

/**
 * Formulario de edición. `dateAdded` y `addedBy` conservan lo guardado (la API
 * no permite cambiarlos); la modificación queda a nombre de la sesión y con la
 * hora actual, que el usuario puede ajustar (HU-02 #7).
 */
export function productToForm(
  product: Product,
  username: string,
  now: Date = new Date(),
): ProductFormValues {
  return {
    upcCode: product.upcCode,
    upcDescription: product.upcDescription ?? '',
    categoryCode: product.categoryCode,
    subCategoryCode: product.subCategoryCode,
    dateAdded: product.dateAdded,
    updatedDate: toIsoUtc(now),
    addedBy: product.addedBy,
    modifiedBy: username,
  };
}

/**
 * Body para la API. El UPC viaja como texto, así que los ceros a la izquierda
 * se conservan. La descripción vacía se envía como null. Se envían las cuatro
 * columnas de auditoría tal como se ven en pantalla (HU-02 #7).
 */
export function formToRequestBody(
  values: ProductFormValues,
): ProductRequestBody {
  const description = values.upcDescription.trim();
  return {
    upcCode: values.upcCode.trim(),
    upcDescription: description === '' ? null : description,
    categoryCode: values.categoryCode.trim().toUpperCase(),
    subCategoryCode: values.subCategoryCode.trim().toUpperCase(),
    dateAdded: values.dateAdded.trim(),
    updatedDate: values.updatedDate.trim(),
    addedBy: values.addedBy.trim(),
    modifiedBy: values.modifiedBy.trim(),
  };
}

export interface MappedApiError {
  fieldErrors: FieldErrors;
  /** Mensajes que no corresponden a un campo. */
  formError: string | null;
}

const FIELD_PREFIX = new RegExp(`^(${FIELD_ORDER.join('|')})\\b`);

/** Campo al que pertenece un mensaje de error de la API, si se reconoce. */
function fieldForMessage(message: string): ProductField | null {
  const prefixed = FIELD_PREFIX.exec(message);
  if (prefixed) return prefixed[1] as ProductField;
  if (/^El UPC .* ya existe/.test(message)) return 'upcCode';
  if (/^La subcategoría /.test(message)) return 'subCategoryCode';
  if (/^La categoría /.test(message)) return 'categoryCode';
  return null;
}

/**
 * Reparte los mensajes de un error de la API entre los campos del formulario
 * (400 de validación, 409 de UPC duplicado). Lo que no corresponde a un campo
 * (403, 404, 5xx, red) queda como error general.
 */
export function mapApiErrorToForm(error: {
  status: number;
  messages: readonly string[];
}): MappedApiError {
  const fieldErrors: FieldErrors = {};
  const general: string[] = [];

  for (const message of error.messages) {
    const field =
      error.status === 400 || error.status === 409
        ? fieldForMessage(message)
        : null;
    if (field && fieldErrors[field] === undefined) {
      fieldErrors[field] = message;
    } else if (field) {
      fieldErrors[field] = `${fieldErrors[field]} ${message}`;
    } else {
      general.push(message);
    }
  }
  if (error.status === 409 && fieldErrors.upcCode === undefined) {
    fieldErrors.upcCode = general.shift() ?? 'El UPC ya existe.';
  }

  return {
    fieldErrors,
    formError: general.length > 0 ? general.join(' ') : null,
  };
}
