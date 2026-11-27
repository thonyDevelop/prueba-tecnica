'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { FullPageLoader } from '@/components/feedback/FullPageLoader';
import { DEFAULT_AUTHENTICATED_PATH } from '@/lib/auth/redirect';
import { useSession } from '@/lib/auth/session-context';

/**
 * "/" no tiene contenido propio: envía al catálogo o al login según la sesión.
 * Se resuelve en el cliente porque el token vive en localStorage (D-A4).
 */
export default function HomePage() {
  const router = useRouter();
  const { session } = useSession();

  useEffect(() => {
    if (session.status === 'authenticated') {
      router.replace(DEFAULT_AUTHENTICATED_PATH);
    } else if (session.status === 'anonymous') {
      router.replace('/login');
    }
  }, [session.status, router]);

  return <FullPageLoader />;
}
