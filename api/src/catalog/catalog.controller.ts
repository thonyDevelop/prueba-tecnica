import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { CatalogService } from './catalog.service';

export interface CategoryResponse {
  code: string;
  name: string | null;
}

export interface SubcategoryResponse {
  code: string;
  categoryCode: string;
  name: string | null;
}

/**
 * GET /categories y GET /categories/:categoryCode/subcategories (§9).
 * Requieren JWT por `Authorization: Bearer` (guard global). Los roles admin y
 * manager tienen acceso, así que no se usa @Roles.
 */
@Controller('categories')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  async list(): Promise<CategoryResponse[]> {
    const categories = await this.catalog.listCategories();
    return categories.map(({ code, name }) => ({ code, name }));
  }

  /** El código se normaliza igual que en la carga: espacios recortados y mayúsculas. */
  @Get(':categoryCode/subcategories')
  async subcategories(
    @Param('categoryCode') rawCode: string,
  ): Promise<SubcategoryResponse[]> {
    const code = rawCode.trim().toUpperCase();
    if (!(await this.catalog.findCategory(code))) {
      throw new NotFoundException(`La categoría ${code} no existe`);
    }
    const subcategories = await this.catalog.listSubcategories(code);
    return subcategories.map(({ code, categoryCode, name }) => ({
      code,
      categoryCode,
      name,
    }));
  }
}
