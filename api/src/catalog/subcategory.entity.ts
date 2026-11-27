import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  Unique,
} from 'typeorm';
import { Product } from '../products/product.entity';
import { Category } from './category.entity';

/**
 * Subcategoría. Pertenece a una sola categoría.
 *
 * La restricción única (category_code, code) existe para que `products` pueda
 * referenciar el par completo con una FK compuesta. Así PostgreSQL garantiza que
 * la subcategoría de un producto pertenece a su categoría (decisión D-U3).
 */
@Entity({ name: 'subcategories' })
@Unique('uq_subcategories_category_code', ['categoryCode', 'code'])
export class Subcategory {
  @PrimaryColumn({
    type: 'varchar',
    length: 30,
    primaryKeyConstraintName: 'pk_subcategories',
  })
  code!: string;

  @Column({ name: 'category_code', type: 'varchar', length: 20 })
  categoryCode!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  name!: string | null;

  @ManyToOne(() => Category, (category) => category.subcategories, {
    nullable: false,
    onDelete: 'RESTRICT',
    onUpdate: 'NO ACTION',
  })
  @JoinColumn({
    name: 'category_code',
    referencedColumnName: 'code',
    foreignKeyConstraintName: 'fk_subcategories_category',
  })
  category!: Category;

  @OneToMany(() => Product, (product) => product.subcategory)
  products!: Product[];
}
