import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';
import { BrandMark } from '@/components/brand/BrandMark';
import { FullPageLoader } from '@/components/feedback/FullPageLoader';
import styles from './login.module.css';

export const metadata: Metadata = {
  title: 'Iniciar sesión · Catálogo UPC',
};

const HIGHLIGHTS = [
  'Códigos UPC de 12 dígitos, sin perder los ceros a la izquierda',
  'Productos organizados por categoría y subcategoría',
  'Permisos por rol: administración completa o solo consulta',
];

export default function LoginPage() {
  return (
    <div className={styles.page}>
      <aside className={styles.brandPanel} aria-label="Catálogo UPC">
        <BrandMark tone="light" />
        <div className={styles.pitch}>
          <h2 className={styles.pitchTitle}>
            El catálogo de productos de la empresa, en un solo lugar.
          </h2>
          <ul className={styles.highlights}>
            {HIGHLIGHTS.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
        <p className={styles.legal}>
          Uso interno · Acceso solo con cuenta autorizada
        </p>
      </aside>

      <main className={styles.formPanel}>
        <div className={styles.mobileBrand}>
          <BrandMark />
        </div>
        <Suspense fallback={<FullPageLoader />}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
