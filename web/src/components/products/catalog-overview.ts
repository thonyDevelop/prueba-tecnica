import { listCategories, listSubcategories } from '@/services/catalog.service';
import { listProducts } from '@/services/products.service';
import type { Category, Product } from '@/types/api';

export interface SubcategorySummary {
  code: string;
  productCount: number;
}

export interface CategorySummary {
  category: Category;
  productCount: number;
  subcategories: SubcategorySummary[];
}

export interface CatalogOverview {
  products: Product[];
  categories: CategorySummary[];
  subcategoryCount: number;
}

/**
 * Datos del módulo de productos, todos de la API real (GET /products,
 * GET /categories y GET /categories/:code/subcategories). Es estable (está
 * fuera de un componente), como exige useApiQuery.
 */
export async function loadCatalogOverview(
  token: string,
  signal: AbortSignal,
): Promise<CatalogOverview> {
  const [products, categories] = await Promise.all([
    listProducts(token, signal),
    listCategories(token, signal),
  ]);
  const subcategoriesByCategory = await Promise.all(
    categories.map((c) => listSubcategories(token, c.code, signal)),
  );

  const countBySubcategory = new Map<string, number>();
  const countByCategory = new Map<string, number>();
  for (const p of products) {
    countBySubcategory.set(
      p.subCategoryCode,
      (countBySubcategory.get(p.subCategoryCode) ?? 0) + 1,
    );
    countByCategory.set(
      p.categoryCode,
      (countByCategory.get(p.categoryCode) ?? 0) + 1,
    );
  }

  const summaries = categories.map((category, i) => ({
    category,
    productCount: countByCategory.get(category.code) ?? 0,
    subcategories: subcategoriesByCategory[i].map((s) => ({
      code: s.code,
      productCount: countBySubcategory.get(s.code) ?? 0,
    })),
  }));

  return {
    products,
    categories: summaries,
    subcategoryCount: subcategoriesByCategory.reduce(
      (total, list) => total + list.length,
      0,
    ),
  };
}
