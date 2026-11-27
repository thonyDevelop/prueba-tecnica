'use client';

import { useParams } from 'next/navigation';
import { ProductDetail } from './ProductDetail';

/**
 * Lee el id de la URL en el cliente: las vistas autenticadas no se renderizan
 * en el servidor porque el token vive en localStorage (D-A4).
 */
export function ProductDetailRoute() {
  const { id } = useParams<{ id: string }>();
  return <ProductDetail key={id} id={id} />;
}
