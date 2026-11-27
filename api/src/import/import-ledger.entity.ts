import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Registro de los UPC que alguna vez se importaron desde el CSV (decisión D-I11).
 *
 * La carga solo inserta un producto si su UPC no está en esta tabla. Por eso una
 * recarga no vuelve a crear un producto que se eliminó desde el CRUD ni pisa uno
 * que se editó. Intencionalmente no tiene FK a `products`: el registro debe
 * sobrevivir al borrado del producto.
 */
@Entity({ name: 'import_ledger' })
export class ImportLedger {
  @PrimaryColumn({
    name: 'upc_code',
    type: 'varchar',
    length: 12,
    primaryKeyConstraintName: 'pk_import_ledger',
  })
  upcCode!: string;

  @Column({ name: 'first_imported_at', type: 'timestamptz' })
  firstImportedAt!: Date;
}
