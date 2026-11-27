/**
 * Validaciones de cada campo del producto, compartidas por los DTOs de POST,
 * PUT y PATCH. Los límites salen de FIELD_LIMITS, la misma fuente que usa la
 * carga del CSV, que a su vez está verificada contra el esquema real.
 */
import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';
import { UPC_PATTERN } from '../../common/utils/upc';
import { IsIsoUtcDate } from '../../common/validators/is-iso-utc-date';
import { FIELD_LIMITS } from '../../import/csv-row.validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;
const trimUpper = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;
const trimOrNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

/** Obligatorio (HU-02 #4): 400 indicando el campo. */
const required = (field: string) =>
  IsNotEmpty({ message: `${field} es obligatorio` });
const text = (field: string) =>
  IsString({ message: `${field} debe ser texto` });
const maxLength = (field: string, max: number) =>
  MaxLength(max, { message: `${field} no puede superar ${max} caracteres` });

/** UPC: texto de exactamente 12 dígitos; conserva los ceros a la izquierda (D-U1). */
export const UpcCodeField = () =>
  applyDecorators(
    Transform(trim),
    required('upcCode'),
    text('upcCode'),
    Matches(UPC_PATTERN, {
      message: 'upcCode debe tener exactamente 12 dígitos numéricos',
    }),
  );

/** Descripción opcional; vacía se guarda como NULL (igual que en la carga). */
export const UpcDescriptionField = () =>
  applyDecorators(
    Transform(trimOrNull),
    text('upcDescription'),
    maxLength('upcDescription', FIELD_LIMITS.upcDescription),
  );

/** Códigos de catálogo: recortados y en mayúsculas, como en la carga (D-I3). */
export const CategoryCodeField = () =>
  applyDecorators(
    Transform(trimUpper),
    required('categoryCode'),
    text('categoryCode'),
    maxLength('categoryCode', FIELD_LIMITS.categoryCode),
  );

export const SubCategoryCodeField = () =>
  applyDecorators(
    Transform(trimUpper),
    required('subCategoryCode'),
    text('subCategoryCode'),
    maxLength('subCategoryCode', FIELD_LIMITS.subCategoryCode),
  );

export const AuditDateField = () => applyDecorators(IsIsoUtcDate());

export const AuditUserField = (field: string) =>
  applyDecorators(
    Transform(trim),
    text(field),
    maxLength(field, FIELD_LIMITS.auditUser),
  );
