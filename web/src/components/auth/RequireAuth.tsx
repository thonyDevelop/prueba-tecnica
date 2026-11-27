'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { FullPageLoader } from '@/components/feedback/FullPageLoader';
import { useSession } from '@/lib/auth/session-context';

/**
 * Protege la navegación de las vistas autenticadas: sin token (o con uno que
 * no tiene la forma esperada) se va al login, recordando la ruta pedida.
 *
 * Es una medida de navegación, no de seguridad: los datos solo llegan si la
 * API acepta el token, y la API responde 401/403 con sus propios guards.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { session, signOutReason } = useSession();

  useEffect(() => {
    if (session.status !== 'anonymous') return;
    if (signOutReason === 'manual') {
      router.replace('/login');
      return;
    }
    const params = new URLSearchParams({
      next: `${window.location.pathname}${window.location.search}`,
    });
    if (signOutReason === 'expired') params.set('motivo', 'sesion-expirada');
    router.replace(`/login?${params.toString()}`);
  }, [session.status, signOutReason, router]);

  if (session.status !== 'authenticated') {
    return (
      <FullPageLoader
        label={
          session.status === 'loading' ? 'Verificando sesión…' : 'Redirigiendo…'
        }
      />
    );
  }
  return children;
}
