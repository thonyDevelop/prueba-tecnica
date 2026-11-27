import type { ReactNode } from 'react';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { AppShell } from '@/components/layout/AppShell';

/**
 * Layout de todas las vistas que requieren sesión. El grupo (app) no aparece
 * en la URL: /products vive en app/(app)/products.
 */
export default function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <RequireAuth>
      <AppShell>{children}</AppShell>
    </RequireAuth>
  );
}
