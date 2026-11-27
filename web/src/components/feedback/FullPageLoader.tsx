import { Spinner } from '@/components/ui/Spinner';
import styles from './FullPageLoader.module.css';

/** Pantalla de espera mientras se resuelve la sesión o una redirección. */
export function FullPageLoader({ label = 'Cargando…' }: { label?: string }) {
  return (
    <div className={styles.wrapper}>
      <Spinner size="lg" label={label} />
      <p className={styles.text} aria-hidden="true">
        {label}
      </p>
    </div>
  );
}
