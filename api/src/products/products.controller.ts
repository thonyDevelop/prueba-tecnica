import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/jwt-payload';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { CreateProductDto } from './dto/create-product.dto';
import { PatchProductDto } from './dto/patch-product.dto';
import { ProductResponse, toProductResponse } from './product-response';
import { ProductsService } from './products.service';

const PRODUCT_ID = new ParseIdPipe('Producto');

export interface DeleteProductResponse {
  deleted: true;
  id: number;
}

/**
 * Endpoints de productos (§9). Todos exigen JWT (guard global):
 * - GET: `Authorization: Bearer`; roles admin y manager.
 * - Mutaciones: campo `token` del body; solo admin (el manager recibe 403).
 * - GET /products/:id/delete (§9, "desde un enlace de la tabla"): como es un
 *   GET, el token va en `Authorization: Bearer` (decisión D-E1).
 */
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  async list(): Promise<ProductResponse[]> {
    return (await this.products.findAll()).map(toProductResponse);
  }

  /**
   * Eliminación por GET exigida por el enunciado (§9). Solo admin. Se declara
   * antes que GET :id; las rutas no chocan porque esta tiene un segmento más.
   */
  @Roles('admin')
  @Get(':id/delete')
  async deleteViaGet(
    @Param('id', PRODUCT_ID) id: number,
  ): Promise<DeleteProductResponse> {
    await this.products.remove(id);
    return { deleted: true, id };
  }

  @Get(':id')
  async detail(@Param('id', PRODUCT_ID) id: number): Promise<ProductResponse> {
    return toProductResponse(await this.products.findOne(id));
  }

  @Roles('admin')
  @Post()
  async create(
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return toProductResponse(await this.products.create(dto, user));
  }

  /** Reemplazo completo: mismas validaciones que la creación. */
  @Roles('admin')
  @Put(':id')
  async replace(
    @Param('id', PRODUCT_ID) id: number,
    @Body() dto: CreateProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return toProductResponse(
      await this.products.update(id, dto, user, 'replace'),
    );
  }

  /** Actualización parcial. */
  @Roles('admin')
  @Patch(':id')
  async patch(
    @Param('id', PRODUCT_ID) id: number,
    @Body() dto: PatchProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ProductResponse> {
    return toProductResponse(
      await this.products.update(id, dto, user, 'merge'),
    );
  }

  /** Alternativa REST (D-E1): DELETE con el token en el body. Solo admin. */
  @Roles('admin')
  @Delete(':id')
  async delete(
    @Param('id', PRODUCT_ID) id: number,
  ): Promise<DeleteProductResponse> {
    await this.products.remove(id);
    return { deleted: true, id };
  }
}
