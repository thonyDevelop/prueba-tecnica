import type { Metadata } from 'next';
import { ProductDetailRoute } from '@/components/products/ProductDetailRoute';

export const metadata: Metadata = {
  title: 'Detalle de producto · Catálogo UPC',
};

/** Detalle: admin y manager (HU-02 #2, HU-04 #2). */
export default function ProductDetailPage() {
  return <ProductDetailRoute />;
}
