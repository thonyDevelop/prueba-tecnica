'use client';

import { useCallback, useEffect, useState } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { describeError } from '@/lib/api/errors';
import { useApiQuery } from '@/lib/api/use-api-query';
import { productActions } from '@/lib/auth/permissions';
import { useAuthenticatedSession } from '@/lib/auth/session-context';
import { clearFlash, peekFlash, type FlashMessage } from '@/lib/flash';
import { resolveListView, withoutProduct } from '@/lib/products/list-view';
import { listProducts } from '@/services/products.service';
import type { Product } from '@/types/api';
import { DeleteProductDialog } from './DeleteProductDialog';
import { ProductTable, ProductTableSkeleton } from './ProductTable';
import { useProductDeletion } from './useProductDeletion';
import styles from './products.module.css';

const numberFormat = new Intl.NumberFormat('es');

/**
 * Listado del catálogo (HU-02 #1, HU-04 #1). Todos los productos de
 * GET /products, sin paginación ni filtros (el PDF no los define, D-E7).
 */
export function ProductsList() {
  const { user } = useAuthenticatedSession();
  const actions = productActions(user.role);
  const { state, retry, setData } = useApiQuery(listProducts);
  const view = resolveListView(state);

  // Confirmación que dejó el alta, la edición o la eliminación desde el detalle.
  const [notice, setNotice] = useState<FlashMessage | null>(() => peekFlash());
  useEffect(() => clearFlash(), []);

  const removeFromList = useCallback(
    (product: Product) =>
      setData((products) => withoutProduct(products, product.id)),
    [setData],
  );
  const deletion = useProductDeletion({
    onDeleted: useCallback(
      (product: Product) => {
        removeFromList(product);
        setNotice({
          tone: 'success',
          message: `Producto con UPC ${product.upcCode} eliminado.`,
        });
      },
      [removeFromList],
    ),
    onMissing: useCallback(
      (product: Product) => {
        removeFromList(product);
        setNotice({
          tone: 'warning',
          message: `El producto con UPC ${product.upcCode} ya no existía; se quitó del listado.`,
        });
      },
      [removeFromList],
    ),
  });

  return (
    <>
      <PageHeader
        eyebrow="Catálogo"
        title="Productos"
        description="Productos registrados por código UPC. Las fechas están en UTC."
        actions={
          actions.create ? (
            <ButtonLink href="/products/new" icon={<Icon name="plus" />}>
              Nuevo producto
            </ButtonLink>
          ) : (
            <Badge tone="accent">
              <Icon name="eye" size={14} />
              Modo solo consulta
            </Badge>
          )
        }
      />

      <div className={styles.stack}>
        {notice ? (
          <Alert
            tone={notice.tone}
            action={
              <Button
                variant="ghost"
                size="sm"
                aria-label="Cerrar mensaje"
                icon={<Icon name="close" size={16} />}
                onClick={() => setNotice(null)}
              >
                <span className="visually-hidden">Cerrar</span>
              </Button>
            }
          >
            {notice.message}
          </Alert>
        ) : null}

        {view.kind === 'loading' ? <ProductTableSkeleton /> : null}

        {view.kind === 'error' ? (
          <EmptyState
            tone="error"
            title="No se pudo cargar el listado"
            description={describeError(view.error)}
            action={
              <Button
                variant="secondary"
                icon={<Icon name="refresh" size={16} />}
                onClick={retry}
              >
                Reintentar
              </Button>
            }
          />
        ) : null}

        {view.kind === 'empty' ? (
          <EmptyState
            title="Todavía no hay productos"
            description={
              actions.create
                ? 'Registra el primer producto o ejecuta la carga inicial (npm run db:load en la API).'
                : 'El catálogo está vacío.'
            }
            action={
              actions.create ? (
                <ButtonLink href="/products/new" icon={<Icon name="plus" />}>
                  Nuevo producto
                </ButtonLink>
              ) : null
            }
          />
        ) : null}

        {view.kind === 'table' ? (
          <>
            <ProductTable
              products={view.products}
              actions={actions}
              onDelete={deletion.request}
              deleteDisabled={deletion.state.status !== 'idle'}
            />
            <p className={styles.tableFooter}>
              {numberFormat.format(view.products.length)}{' '}
              {view.products.length === 1 ? 'producto' : 'productos'}
            </p>
          </>
        ) : null}
      </div>

      {actions.delete ? (
        <DeleteProductDialog
          state={deletion.state}
          onConfirm={deletion.confirm}
          onCancel={deletion.cancel}
        />
      ) : null}
    </>
  );
}
