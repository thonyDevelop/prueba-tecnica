import type { Metadata } from 'next';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { EditProductView } from '@/components/products/ProductFormViews';

export const metadata: Metadata = {
  title: 'Editar producto · Catálogo UPC',
};

/** Edición de productos: solo admin. La API responde 403 al manager igualmente. */
export default function EditProductPage() {
  return (
    <RequirePermission permission="products:write">
      <EditProductView />
    </RequirePermission>
  );
}
