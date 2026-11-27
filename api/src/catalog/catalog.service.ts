import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from './category.entity';
import { Subcategory } from './subcategory.entity';

/**
 * Consulta de solo lectura de categorías y subcategorías (§6: el CRUD de ambas
 * está fuera de alcance; solo se usan para llenar las listas del formulario).
 */
@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(Category)
    private readonly categories: Repository<Category>,
    @InjectRepository(Subcategory)
    private readonly subcategories: Repository<Subcategory>,
  ) {}

  listCategories(): Promise<Category[]> {
    return this.categories.find({ order: { code: 'ASC' } });
  }

  findCategory(code: string): Promise<Category | null> {
    return this.categories.findOneBy({ code });
  }

  findSubcategory(code: string): Promise<Subcategory | null> {
    return this.subcategories.findOneBy({ code });
  }

  listSubcategories(categoryCode: string): Promise<Subcategory[]> {
    return this.subcategories.find({
      where: { categoryCode },
      order: { code: 'ASC' },
    });
  }
}
