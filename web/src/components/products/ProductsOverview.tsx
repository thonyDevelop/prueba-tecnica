'use client';

import { IfPermitted } from '@/components/auth/RequirePermission';
import { EmptyState } from '@/components/feedback/EmptyState';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { describeError } from '@/lib/api/errors';
import { useApiQuery } from '@/lib/api/use-api-query';
import { loadCatalogOverview, type CatalogOverview } from './catalog-overview';
import styles from './ProductsOverview.module.css';

const numberFormat = new Intl.NumberFormat('es');

/**
 * Estructura del módulo de productos (Etapa 6): encabezado con acciones según
 * el rol, resumen del catálogo con datos reales y el espacio de la tabla, que
 * se implementa en la Etapa 7 junto con el detalle y el CRUD.
 */
export function ProductsOverview() {
  const { state, retry } = useApiQuery(loadCatalogOverview);

  return (
    <>
      <PageHeader
        eyebrow="Catálogo"
        title="Productos"
        description="Productos registrados por código UPC, organizados por categoría y subcategoría."
        actions={
          <IfPermitted
            permission="products:write"
            fallback={
              <Badge tone="accent">
                <Icon name="eye" size={14} />
                Modo solo consulta
              </Badge>
            }
          >
            <ButtonLink href="/products/new" icon={<Icon name="plus" />}>
              Nuevo producto
            </ButtonLink>
          </IfPermitted>
        }
      />

      {state.status === 'loading' ? <OverviewSkeleton /> : null}

      {state.status === 'error' ? (
        <EmptyState
          tone="error"
          icon="box"
          title="No se pudo cargar el catálogo"
          description={describeError(state.error)}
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

      {state.status === 'success' ? (
        <OverviewContent data={state.data} />
      ) : null}
    </>
  );
}

function OverviewContent({ data }: { data: CatalogOverview }) {
  if (data.products.length === 0) {
    return (
      <EmptyState
        title="Todavía no hay productos"
        description="El catálogo está vacío. La carga inicial desde el CSV se ejecuta con npm run db:load en la API."
      />
    );
  }

  return (
    <div className={styles.stack}>
      <section aria-label="Resumen del catálogo" className={styles.stats}>
        <Stat label="Productos" value={data.products.length} icon="box" />
        <Stat label="Categorías" value={data.categories.length} icon="layers" />
        <Stat label="Subcategorías" value={data.subcategoryCount} icon="tag" />
      </section>

      <section aria-labelledby="clasificacion" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 id="clasificacion" className={styles.sectionTitle}>
            Clasificación
          </h2>
          <p className={styles.sectionHint}>
            Productos por categoría y subcategoría
          </p>
        </div>
        <ul className={styles.categoryGrid}>
          {data.categories.map(({ category, productCount, subcategories }) => (
            <li key={category.code} className={styles.categoryCard}>
              <div className={styles.categoryHead}>
                <div>
                  <p className={styles.categoryCode}>{category.code}</p>
                  {category.name ? (
                    <p className={styles.categoryName}>{category.name}</p>
                  ) : null}
                </div>
                <p className={styles.categoryCount}>
                  <strong>{numberFormat.format(productCount)}</strong>
                  {productCount === 1 ? ' producto' : ' productos'}
                </p>
              </div>
              <ul
                className={styles.chips}
                aria-label={`Subcategorías de ${category.code}`}
              >
                {subcategories.map((sub) => (
                  <li key={sub.code} className={styles.chip}>
                    <span className={styles.chipCode}>{sub.code}</span>
                    <span className={styles.chipCount}>{sub.productCount}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="listado" className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 id="listado" className={styles.sectionTitle}>
            Listado de productos
          </h2>
          <p className={styles.sectionHint}>
            {numberFormat.format(data.products.length)} registros disponibles
          </p>
        </div>
        <div className={styles.tablePlaceholder}>
          <div className={styles.placeholderColumns} aria-hidden="true">
            {[
              'UpcDescription',
              'UpcCode',
              'Categoría',
              'SubCategoría',
              'Fecha de alta',
              'Fecha de modificación',
            ].map((column) => (
              <span key={column}>{column}</span>
            ))}
          </div>
          <p className={styles.placeholderText}>
            La tabla con el detalle de cada producto se habilita en la siguiente
            etapa.
          </p>
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: 'box' | 'layers' | 'tag';
}) {
  return (
    <div className={styles.stat}>
      <span className={styles.statIcon}>
        <Icon name={icon} size={18} />
      </span>
      <div>
        <p className={styles.statValue}>{numberFormat.format(value)}</p>
        <p className={styles.statLabel}>{label}</p>
      </div>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className={styles.stack} role="status" aria-live="polite">
      <span className="visually-hidden">Cargando catálogo…</span>
      <div className={styles.stats} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i} className={`${styles.stat} ${styles.skeleton}`} />
        ))}
      </div>
      <div className={styles.categoryGrid} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={`${styles.categoryCard} ${styles.skeleton} ${styles.skeletonCard}`}
          />
        ))}
      </div>
    </div>
  );
}
