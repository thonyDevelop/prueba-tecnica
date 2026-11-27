import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product } from './product.entity';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly products: Repository<Product>,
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
}
