import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Subcategory } from '../catalog/subcategory.entity';

/**
 * Producto del catálogo.
 *
 * - `id`: identificador interno (surrogado). El Id del CSV se repite (Ids 2 y 50),
 *   por eso se guarda aparte en `sourceId` sin unicidad (decisión D-E3).
 * - `upcCode`: VARCHAR(12) con exactamente 12 dígitos, único. Conserva los
 *   ceros a la izquierda (decisión D-U1).
 * - (categoryCode, subCategoryCode): FK compuesta hacia subcategories; garantiza
 *   que la subcategoría pertenece a la categoría (regla de §6, decisión D-U3).
 * - dateAdded / updatedDate / addedBy / modifiedBy: auditoría del negocio. Vienen
 *   del CSV en la carga y del formulario en el CRUD (decisión D-S11).
 */
@Entity({ name: 'products' })
@Unique('uq_products_upc_code', ['upcCode'])
@Check('ck_products_upc_code_format', `"upc_code" ~ '^[0-9]{12}$'`)
@Index('ix_products_category_subcategory', ['categoryCode', 'subCategoryCode'])
export class Product {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'pk_products' })
  id!: number;

  @Column({ name: 'source_id', type: 'integer', nullable: true })
  sourceId!: number | null;

  @Column({ name: 'upc_code', type: 'varchar', length: 12 })
  upcCode!: string;

  @Column({
    name: 'upc_description',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  upcDescription!: string | null;

  @Column({ name: 'category_code', type: 'varchar', length: 20 })
  categoryCode!: string;

  @Column({ name: 'subcategory_code', type: 'varchar', length: 30 })
  subCategoryCode!: string;

  @Column({ name: 'date_added', type: 'timestamptz' })
  dateAdded!: Date;

  @Column({ name: 'updated_date', type: 'timestamptz' })
  updatedDate!: Date;

  @Column({ name: 'added_by', type: 'varchar', length: 100 })
  addedBy!: string;

  @Column({ name: 'modified_by', type: 'varchar', length: 100 })
  modifiedBy!: string;

  @ManyToOne(() => Subcategory, (subcategory) => subcategory.products, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn([
    {
      name: 'category_code',
      referencedColumnName: 'categoryCode',
      foreignKeyConstraintName: 'fk_products_subcategory',
    },
    {
      name: 'subcategory_code',
      referencedColumnName: 'code',
      foreignKeyConstraintName: 'fk_products_subcategory',
    },
  ])
  subcategory!: Subcategory;
}
