import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import type { ProductActions } from '@/lib/auth/permissions';
import type { Product } from '@/types/api';
import styles from './products.module.css';

interface ProductTableProps {
  products: readonly Product[];
  actions: ProductActions;
  onDelete: (product: Product) => void;
  /** Deshabilita los botones de eliminar mientras hay una eliminación abierta. */
  deleteDisabled?: boolean;
}

/**
 * Tabla del catálogo (HU-02 #1, HU-04 #1): UpcDescription, UpcCode, Categoría,
 * SubCategoría, fecha de alta y fecha de modificación, además del Id. Las
 * fechas se muestran tal como las entrega la API (UTC ISO 8601). Las acciones
 * dependen del rol; la API aplica los mismos permisos.
 */
export function ProductTable({
  products,
  actions,
  onDelete,
  deleteDisabled = false,
}: ProductTableProps) {
  return (
    <div
      className={styles.tableWrap}
      tabIndex={0}
      role="region"
      aria-label="Tabla de productos (desplazable)"
    >
      <table className={styles.table}>
        <caption className="visually-hidden">
          Productos del catálogo. Las fechas están en UTC.
        </caption>
        <thead>
          <tr>
            <th scope="col" className={styles.colId}>
              Id
            </th>
            <th scope="col" className={styles.colDescription}>
              UpcDescription
            </th>
            <th scope="col">UpcCode</th>
            <th scope="col">Categoría</th>
            <th scope="col">SubCategoría</th>
            <th scope="col">Fecha de alta</th>
            <th scope="col">Fecha de modificación</th>
            <th scope="col" className={styles.colActions}>
              <span className="visually-hidden">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const name = product.upcDescription ?? `UPC ${product.upcCode}`;
            return (
              <tr key={product.id}>
                <td className={`${styles.colId} ${styles.muted}`}>
                  {product.id}
                </td>
                <td className={styles.colDescription}>
                  <Link
                    href={`/products/${product.id}`}
                    className={styles.descriptionLink}
                    title={product.upcDescription ?? undefined}
                  >
                    {product.upcDescription ?? (
                      <span className={styles.muted}>Sin descripción</span>
                    )}
                  </Link>
                </td>
                <td className={styles.mono}>{product.upcCode}</td>
                <td className={styles.code}>{product.categoryCode}</td>
                <td className={styles.code}>{product.subCategoryCode}</td>
                <td className={styles.date}>{product.dateAdded}</td>
                <td className={styles.date}>{product.updatedDate}</td>
                <td className={styles.colActions}>
                  <div className={styles.rowActions}>
                    <Link
                      href={`/products/${product.id}`}
                      className={styles.iconAction}
                      aria-label={`Ver detalle de ${name}`}
                      title="Ver detalle"
                    >
                      <Icon name="eye" size={17} />
                    </Link>
                    {actions.edit ? (
                      <Link
                        href={`/products/${product.id}/edit`}
                        className={styles.iconAction}
                        aria-label={`Editar ${name}`}
                        title="Editar"
                      >
                        <Icon name="edit" size={17} />
                      </Link>
                    ) : null}
                    {actions.delete ? (
                      <button
                        type="button"
                        className={`${styles.iconAction} ${styles.iconDanger}`}
                        aria-label={`Eliminar ${name}`}
                        title="Eliminar"
                        disabled={deleteDisabled}
                        onClick={() => onDelete(product)}
                      >
                        <Icon name="trash" size={17} />
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Filas de relleno mientras carga el listado. */
export function ProductTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className={styles.tableWrap} role="status" aria-live="polite">
      <span className="visually-hidden">Cargando productos…</span>
      <table className={styles.table} aria-hidden="true">
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: 7 }, (_, j) => (
                <td key={j}>
                  <span
                    className={styles.skeletonBar}
                    style={{ width: j === 1 ? '80%' : '60%' }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
