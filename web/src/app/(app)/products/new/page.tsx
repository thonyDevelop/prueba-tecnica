import type { Metadata } from 'next';
import { RequirePermission } from '@/components/auth/RequirePermission';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';

export const metadata: Metadata = {
  title: 'Nuevo producto · Catálogo UPC',
};

/**
 * Ruta reservada para el alta de productos, solo para el rol admin. El
 * formulario (validaciones, selects dependientes y token en el body) es de la
 * Etapa 7; aquí solo queda la estructura y la restricción por rol.
 */
export default function NewProductPage() {
  return (
    <RequirePermission permission="products:write">
      <PageHeader
        eyebrow="Productos"
        title="Nuevo producto"
        description="Registra un producto con su código UPC, categoría y subcategoría."
      />
      <EmptyState
        icon="plus"
        title="Formulario en preparación"
        description="El formulario de alta se habilita en la siguiente etapa."
        action={
          <ButtonLink
            href="/products"
            variant="secondary"
            icon={<Icon name="arrowLeft" size={16} />}
          >
            Volver a productos
          </ButtonLink>
        }
      />
    </RequirePermission>
  );
}
