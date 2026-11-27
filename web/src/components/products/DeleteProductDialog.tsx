'use client';

import { ConfirmDialog } from '@/components/feedback/ConfirmDialog';
import type { DeleteState } from '@/lib/products/delete-reducer';
import styles from './products.module.css';

interface DeleteProductDialogProps {
  state: DeleteState;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Confirmación antes de eliminar (HU-02 #8). */
export function DeleteProductDialog({
  state,
  onConfirm,
  onCancel,
}: DeleteProductDialogProps) {
  const product = state.target;
  return (
    <ConfirmDialog
      open={state.status !== 'idle'}
      title="¿Eliminar este producto?"
      confirmLabel="Eliminar"
      busy={state.status === 'deleting'}
      error={state.error}
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      {product ? (
        <>
          <p>
            Se eliminará{' '}
            <strong>
              {product.upcDescription ?? 'el producto sin descripción'}
            </strong>{' '}
            con UPC <span className={styles.mono}>{product.upcCode}</span>.
          </p>
          <p className={styles.dialogNote}>Esta acción no se puede deshacer.</p>
        </>
      ) : null}
    </ConfirmDialog>
  );
}
