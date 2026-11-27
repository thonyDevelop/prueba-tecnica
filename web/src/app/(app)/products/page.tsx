import type { Metadata } from 'next';
import { ProductsList } from '@/components/products/ProductsList';

export const metadata: Metadata = {
  title: 'Productos · Catálogo UPC',
};

export default function ProductsPage() {
  return <ProductsList />;
}
