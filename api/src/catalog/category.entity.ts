import { Column, Entity, OneToMany, PrimaryColumn } from 'typeorm';
import { Subcategory } from './subcategory.entity';

/**
 * Categoría del catálogo. La llave natural es el código del CSV (p. ej. "BEB").
 * `name` es opcional porque el CSV no trae nombres (ambigüedad A1, decisión D-U2).
 */
@Entity({ name: 'categories' })
export class Category {
  @PrimaryColumn({
    type: 'varchar',
    length: 20,
    primaryKeyConstraintName: 'pk_categories',
  })
  code!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  name!: string | null;

  @OneToMany(() => Subcategory, (subcategory) => subcategory.category)
  subcategories!: Subcategory[];
}
