import { IsOptional, ValidateIf } from 'class-validator';
import {
  AuditDateField,
  AuditUserField,
  CategoryCodeField,
  SubCategoryCodeField,
  UpcCodeField,
  UpcDescriptionField,
} from './product-fields';

/** Valida el campo solo si viene en el body (undefined = no se modifica). */
const IfPresent = (field: string) =>
  ValidateIf((o: Record<string, unknown>) => o[field] !== undefined);

/**
 * Body de PATCH /products/:id: actualización parcial (decisión D-E2).
 *
 * Un campo ausente no se modifica. Los obligatorios (upcCode, categoryCode y
 * subCategoryCode) se validan si vienen en el body, y un null o un texto vacío se
 * rechaza con 400: un PATCH no puede dejar al producto sin ellos. La
 * descripción admite null o '' para borrarla.
 */
export class PatchProductDto {
  @IfPresent('upcCode')
  @UpcCodeField()
  upcCode?: string;

  @IsOptional()
  @UpcDescriptionField()
  upcDescription?: string | null;

  @IfPresent('categoryCode')
  @CategoryCodeField()
  categoryCode?: string;

  @IfPresent('subCategoryCode')
  @SubCategoryCodeField()
  subCategoryCode?: string;

  @IsOptional()
  @AuditDateField()
  dateAdded?: string;

  @IsOptional()
  @AuditDateField()
  updatedDate?: string;

  @IsOptional()
  @AuditUserField('addedBy')
  addedBy?: string;

  @IsOptional()
  @AuditUserField('modifiedBy')
  modifiedBy?: string;
}
