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
import type { PatchProductDto } from './dto/patch-product.dto';
import { auditForCreate, auditForUpdate } from './product-audit';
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
   * PUT (`mode = replace`) o PATCH (`mode = merge`) de /products/:id; solo admin.
   *
   * - PUT reemplaza todos los campos editables: una descripción ausente queda NULL.
   * - PATCH solo cambia los campos presentes en el body.
   * Las reglas de clasificación y de UPC único se aplican sobre el resultado
   * final. Es un solo UPDATE, así que no hace falta una transacción explícita.
   */
  async update(
    id: number,
    dto: CreateProductDto | PatchProductDto,
    user: AuthenticatedUser,
    mode: 'replace' | 'merge',
  ): Promise<Product> {
    const existing = await this.findOne(id);

    const upcCode = dto.upcCode ?? existing.upcCode;
    const categoryCode = dto.categoryCode ?? existing.categoryCode;
    const subCategoryCode = dto.subCategoryCode ?? existing.subCategoryCode;
    const upcDescription =
      mode === 'replace' || dto.upcDescription !== undefined
        ? (dto.upcDescription ?? null)
        : existing.upcDescription;

    await this.assertClassification(categoryCode, subCategoryCode);
    if (upcCode !== existing.upcCode) {
      await this.assertUpcAvailable(upcCode, id);
    }

    Object.assign(existing, {
      upcCode,
      upcDescription,
      categoryCode,
      subCategoryCode,
      ...auditForUpdate(dto, existing, user),
    });
    return this.products.save(existing);
  }

  /**
   * Elimina el producto; solo admin. Si su UPC vino del CSV, sigue en
   * import_ledger, así que una recarga no lo vuelve a crear (D-I11).
   * 404 si no existe, también si otra petición lo borró en paralelo.
   */
  async remove(id: number): Promise<void> {
    const result = await this.products.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Producto ${id} no existe`);
    }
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
