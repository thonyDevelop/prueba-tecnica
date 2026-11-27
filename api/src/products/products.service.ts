import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthenticatedUser } from '../auth/jwt-payload';
import { CatalogService } from '../catalog/catalog.service';
import type { CreateProductDto } from './dto/create-product.dto';
import { auditForCreate } from './product-audit';
import { Product } from './product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly catalog: CatalogService,
  ) {}

  /**
   * Todos los productos (HU-02 #1: "todos los productos del catálogo"; HU-02 #5:
   * el Front revisa los UPC contra el listado completo). El enunciado no define
   * paginación, filtros ni orden; se ordena por id para que la respuesta sea
   * estable.
   */
  findAll(): Promise<Product[]> {
    return this.products.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number): Promise<Product> {
    const product = await this.products.findOneBy({ id });
    if (!product) throw new NotFoundException(`Producto ${id} no existe`);
    return product;
  }

  /** POST /products: solo admin (lo controla @Roles en el controlador). */
  async create(
    dto: CreateProductDto,
    user: AuthenticatedUser,
  ): Promise<Product> {
    await this.assertClassification(dto.categoryCode, dto.subCategoryCode);
    await this.assertUpcAvailable(dto.upcCode);
    const product = this.products.create({
      sourceId: null,
      upcCode: dto.upcCode,
      upcDescription: dto.upcDescription ?? null,
      categoryCode: dto.categoryCode,
      subCategoryCode: dto.subCategoryCode,
      ...auditForCreate(dto, user),
    });
    // Un solo INSERT. Si dos peticiones compiten por el mismo UPC, la restricción
    // UNIQUE lo impide y el filtro global responde 409.
    return this.products.save(product);
  }

  /**
   * La categoría y la subcategoría deben existir, y la subcategoría debe
   * pertenecer a esa categoría (§6). La FK compuesta lo garantiza igual en la
   * base de datos; esta comprobación existe para dar un mensaje claro (400).
   */
  protected async assertClassification(
    categoryCode: string,
    subCategoryCode: string,
  ): Promise<void> {
    const [category, subcategory] = await Promise.all([
      this.catalog.findCategory(categoryCode),
      this.catalog.findSubcategory(subCategoryCode),
    ]);
    if (!category) {
      throw new BadRequestException(`La categoría ${categoryCode} no existe`);
    }
    if (!subcategory) {
      throw new BadRequestException(
        `La subcategoría ${subCategoryCode} no existe`,
      );
    }
    if (subcategory.categoryCode !== categoryCode) {
      throw new BadRequestException(
        `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode}`,
      );
    }
  }

  /** UPC único en todo el catálogo (§6). Responde 409 (decisión D-E4). */
  protected async assertUpcAvailable(
    upcCode: string,
    exceptId?: number,
  ): Promise<void> {
    const existing = await this.products.findOneBy({ upcCode });
    if (existing && existing.id !== exceptId) {
      throw new ConflictException(`El UPC ${upcCode} ya existe`);
    }
  }
}
