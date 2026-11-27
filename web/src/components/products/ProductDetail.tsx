'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, type ReactNode } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Spinner } from '@/components/ui/Spinner';
import { ApiError, describeError } from '@/lib/api/errors';
import { useApiQuery } from '@/lib/api/use-api-query';
import { productActions } from '@/lib/auth/permissions';
import { useAuthenticatedSession } from '@/lib/auth/session-context';
import { setFlash } from '@/lib/flash';
import { getProduct } from '@/services/products.service';
import type { Product } from '@/types/api';
import { DeleteProductDialog } from './DeleteProductDialog';
import { useProductDeletion } from './useProductDeletion';
import styles from './products.module.css';

export function BackToProducts() {
  return (
    <Link href="/products" className={styles.backLink}>
      <Icon name="arrowLeft" size={16} />
      Volver a productos
    </Link>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.fact}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Mensaje para un producto que no se pudo cargar (404, id inválido, red…). */
export function ProductLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const notFound =
    error instanceof ApiError && (error.status === 404 || error.status === 400);
  return (
    <EmptyState
      tone={notFound ? 'neutral' : 'error'}
      title={
        notFound ? 'Producto no encontrado' : 'No se pudo cargar el producto'
      }
      description={
        notFound
          ? `${describeError(error)}. Puede que se haya eliminado o que el enlace sea incorrecto.`
          : describeError(error)
      }
      action={
        notFound ? (
          <ButtonLink href="/products" variant="secondary">
            Ir al listado
          </ButtonLink>
        ) : (
          <Button variant="secondary" onClick={onRetry}>
            Reintentar
          </Button>
        )
      }
      icon={notFound ? 'box' : 'refresh'}
    />
  );
}

/** Detalle de un producto (HU-02 #2, HU-04 #2). */
export function ProductDetail({ id }: { id: string }) {
  const router = useRouter();
  const { user } = useAuthenticatedSession();
  const actions = productActions(user.role);
  const fetcher = useCallback(
    (token: string, signal: AbortSignal) => getProduct(token, id, signal),
    [id],
  );
  const { state, retry } = useApiQuery(fetcher);

  const goToList = useCallback(
    (tone: 'success' | 'warning', message: string) => {
      setFlash({ tone, message });
      router.push('/products');
    },
    [router],
  );
  const deletion = useProductDeletion({
    onDeleted: useCallback(
      (p: Product) =>
        goToList('success', `Producto con UPC ${p.upcCode} eliminado.`),
      [goToList],
    ),
    onMissing: useCallback(
      (p: Product) =>
        goToList('warning', `El producto con UPC ${p.upcCode} ya no existía.`),
      [goToList],
    ),
  });

  if (state.status === 'loading') {
    return (
      <>
        <BackToProducts />
        <div className={styles.panel} role="status">
          <Spinner label="Cargando producto…" /> Cargando producto…
        </div>
      </>
    );
  }

  if (state.status === 'error') {
    return (
      <>
        <BackToProducts />
        <ProductLoadError error={state.error} onRetry={retry} />
      </>
    );
  }

  const product = state.data;
  return (
    <>
      <BackToProducts />
      <PageHeader
        eyebrow={`Producto #${product.id}`}
        title={product.upcDescription ?? `UPC ${product.upcCode}`}
        description={
          <>
            UPC <span className={styles.mono}>{product.upcCode}</span>
          </>
        }
        actions={
          actions.edit || actions.delete ? (
            <>
              {actions.edit ? (
                <ButtonLink
                  href={`/products/${product.id}/edit`}
                  variant="secondary"
                  icon={<Icon name="edit" size={16} />}
                >
                  Editar
                </ButtonLink>
              ) : null}
              {actions.delete ? (
                <Button
                  variant="danger"
                  icon={<Icon name="trash" size={16} />}
                  onClick={() => deletion.request(product)}
                  disabled={deletion.state.status !== 'idle'}
                >
                  Eliminar
                </Button>
              ) : null}
            </>
          ) : null
        }
      />

      <div className={styles.detailGrid}>
        <section className={`${styles.panel} ${styles.panelWide}`}>
          <h2 className={styles.panelTitle}>UpcDescription</h2>
          {product.upcDescription ? (
            <p className={styles.description}>{product.upcDescription}</p>
          ) : (
            <p className={styles.muted}>Sin descripción</p>
          )}
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Identificación</h2>
          <dl className={styles.facts}>
            <Fact label="Id">{product.id}</Fact>
            <Fact label="UpcCode">
              <span className={styles.mono}>{product.upcCode}</span>
            </Fact>
            <Fact label="Id en el CSV de origen">
              {product.sourceId ?? (
                <span className={styles.muted}>
                  No aplica (creado en la app)
                </span>
              )}
            </Fact>
          </dl>
        </section>

        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Clasificación</h2>
          <dl className={styles.facts}>
            <Fact label="Categoría">
              <span className={styles.code}>{product.categoryCode}</span>
            </Fact>
            <Fact label="SubCategoría">
              <span className={styles.code}>{product.subCategoryCode}</span>
            </Fact>
          </dl>
        </section>

        <section className={`${styles.panel} ${styles.panelWide}`}>
          <h2 className={styles.panelTitle}>Auditoría (UTC)</h2>
          <dl className={styles.facts}>
            <Fact label="Fecha de alta">
              <span className={styles.mono}>{product.dateAdded}</span>
            </Fact>
            <Fact label="Dado de alta por">{product.addedBy}</Fact>
            <Fact label="Fecha de modificación">
              <span className={styles.mono}>{product.updatedDate}</span>
            </Fact>
            <Fact label="Modificado por">{product.modifiedBy}</Fact>
          </dl>
        </section>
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
