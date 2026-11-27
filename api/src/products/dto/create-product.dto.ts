import { IsOptional } from 'class-validator';
import {
  AuditDateField,
  AuditUserField,
  CategoryCodeField,
  SubCategoryCodeField,
  UpcCodeField,
  UpcDescriptionField,
} from './product-fields';

/**
 * Body de POST /products y PUT /products/:id.
 *
 * - upcCode, categoryCode y subCategoryCode son obligatorios (§6, HU-02 #4).
 * - El campo `token` del body lo consume el guard JWT; el ValidationPipe
 *   (whitelist) lo descarta junto con cualquier otro campo no declarado (id,
 *   sourceId, role…), así que el cliente no puede fijarlos.
 * - Auditoría (HU-02 #7): el formulario puede enviar las fechas y los usuarios.
 *   El servicio exige que los usuarios coincidan con el usuario autenticado
 *   (ver product-audit.ts).
 */
export class CreateProductDto {
  @UpcCodeField()
  upcCode!: string;

  @IsOptional()
  @UpcDescriptionField()
  upcDescription?: string | null;

  @CategoryCodeField()
  categoryCode!: string;

  @SubCategoryCodeField()
  subCategoryCode!: string;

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
