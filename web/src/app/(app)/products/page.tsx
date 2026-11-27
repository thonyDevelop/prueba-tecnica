import type { Metadata } from 'next';
import { ProductsOverview } from '@/components/products/ProductsOverview';

export const metadata: Metadata = {
  title: 'Productos · Catálogo UPC',
};

export default function ProductsPage() {
  return <ProductsOverview />;
}
