import { Controller, Get, Param } from '@nestjs/common';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { ProductResponse, toProductResponse } from './product-response';
import { ProductsService } from './products.service';

const PRODUCT_ID = new ParseIdPipe('Producto');

/**
 * Endpoints de productos (§9). Todos exigen JWT (guard global):
 * - GET: `Authorization: Bearer`; roles admin y manager.
 */
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  async list(): Promise<ProductResponse[]> {
    return (await this.products.findAll()).map(toProductResponse);
  }

  @Get(':id')
  async detail(@Param('id', PRODUCT_ID) id: number): Promise<ProductResponse> {
    return toProductResponse(await this.products.findOne(id));
  }
}
