'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { describeError } from '@/lib/api/errors';
import { useApiQuery } from '@/lib/api/use-api-query';
import { useAuthenticatedSession } from '@/lib/auth/session-context';
import { setFlash } from '@/lib/flash';
import {
  emptyProductForm,
  productToForm,
  type ProductRequestBody,
} from '@/lib/products/form';
import { upcIndex } from '@/lib/products/list-view';
import { listCategories } from '@/services/catalog.service';
import {
  createProduct,
  getProduct,
  listProducts,
  updateProduct,
} from '@/services/products.service';
import type { Category, Product } from '@/types/api';
import { BackToProducts, ProductLoadError } from './ProductDetail';
import { ProductForm } from './ProductForm';
import styles from './products.module.css';

interface FormContext {
  categories: Category[];
  existingUpcs: ReadonlyMap<string, number>;
}

/** Categorías reales y el listado completo para el aviso de UPC duplicado. */
async function loadFormContext(
  token: string,
  signal: AbortSignal,
): Promise<FormContext> {
  const [categories, products] = await Promise.all([
    listCategories(token, signal),
    listProducts(token, signal),
  ]);
  return { categories, existingUpcs: upcIndex(products) };
}

function FormLoading() {
  return (
    <div className={styles.panel} role="status">
      <Spinner label="Cargando formulario…" /> Cargando formulario…
    </div>
  );
}

function FormLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <EmptyState
      tone="error"
      icon="refresh"
      title="No se pudo preparar el formulario"
      description={describeError(error)}
      action={
        <Button variant="secondary" onClick={onRetry}>
          Reintentar
        </Button>
      }
    />
  );
}

/** Al guardar: confirmación y vuelta al listado, que se vuelve a consultar. */
function useReturnToList() {
  const router = useRouter();
  return useCallback(
    (message: string) => {
      setFlash({ tone: 'success', message });
      router.push('/products');
    },
    [router],
  );
}

/** /products/new (solo admin; la página lo envuelve en RequirePermission). */
export function CreateProductView() {
  const { token, user } = useAuthenticatedSession();
  const { state, retry } = useApiQuery(loadFormContext);
  const returnToList = useReturnToList();

  const submit = useCallback(
    (body: ProductRequestBody) => createProduct(token, body),
    [token],
  );

  return (
    <>
      <BackToProducts />
      <PageHeader
        eyebrow="Productos"
        title="Nuevo producto"
        description="Registra un producto con su código UPC, categoría y subcategoría."
      />
      {state.status === 'loading' ? <FormLoading /> : null}
      {state.status === 'error' ? (
        <FormLoadError error={state.error} onRetry={retry} />
      ) : null}
      {state.status === 'success' ? (
        <ProductForm
          mode="create"
          initialValues={emptyProductForm(user.username)}
          categories={state.data.categories}
          existingUpcs={state.data.existingUpcs}
          submit={submit}
          onSaved={(p: Product) =>
            returnToList(`Producto con UPC ${p.upcCode} creado.`)
          }
          cancelHref="/products"
        />
      ) : null}
    </>
  );
}

/** /products/[id]/edit (solo admin; la página lo envuelve en RequirePermission). */
export function EditProductView() {
  const { id } = useParams<{ id: string }>();
  const { token, user } = useAuthenticatedSession();
  const returnToList = useReturnToList();

  const fetcher = useCallback(
    async (t: string, signal: AbortSignal) => {
      const [product, context] = await Promise.all([
        getProduct(t, id, signal),
        loadFormContext(t, signal),
      ]);
      return { product, ...context };
    },
    [id],
  );
  const { state, retry } = useApiQuery(fetcher);

  const productId = state.status === 'success' ? state.data.product.id : null;
  const submit = useCallback(
    (body: ProductRequestBody) => {
      if (productId === null) throw new Error('Producto no cargado');
      return updateProduct(token, productId, body);
    },
    [token, productId],
  );

  return (
    <>
      <BackToProducts />
      <PageHeader
        eyebrow={`Producto #${id}`}
        title="Editar producto"
        description="La fecha y el usuario de alta no se pueden modificar."
      />
      {state.status === 'loading' ? <FormLoading /> : null}
      {state.status === 'error' ? (
        <ProductLoadError error={state.error} onRetry={retry} />
      ) : null}
      {state.status === 'success' ? (
        <ProductForm
          key={state.data.product.id}
          mode="edit"
          productId={state.data.product.id}
          initialValues={productToForm(state.data.product, user.username)}
          categories={state.data.categories}
          existingUpcs={state.data.existingUpcs}
          submit={submit}
          onSaved={(p: Product) =>
            returnToList(`Producto con UPC ${p.upcCode} actualizado.`)
          }
          cancelHref={`/products/${state.data.product.id}`}
        />
      ) : null}
    </>
  );
}
