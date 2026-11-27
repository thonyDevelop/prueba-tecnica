import type { Metadata } from 'next';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { CreateProductView } from '@/components/products/ProductFormViews';

export const metadata: Metadata = {
  title: 'Nuevo producto · Catálogo UPC',
};

/** Alta de productos: solo admin. La API responde 403 al manager igualmente. */
export default function NewProductPage() {
  return (
    <RequirePermission permission="products:write">
      <CreateProductView />
    </RequirePermission>
  );
}
