import { BrandMark } from '@/components/brand/BrandMark';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ButtonLink } from '@/components/ui/Button';
import styles from './not-found.module.css';

export default function NotFound() {
  return (
    <main className={styles.page}>
      <BrandMark />
      <EmptyState
        title="Página no encontrada"
        description="La dirección no existe o fue movida."
        action={<ButtonLink href="/">Ir al inicio</ButtonLink>}
      />
    </main>
  );
}
