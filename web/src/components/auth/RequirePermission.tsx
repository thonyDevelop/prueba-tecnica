'use client';

import type { ReactNode } from 'react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ButtonLink } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { can, type Permission } from '@/lib/auth/permissions';
import { useAuthenticatedSession } from '@/lib/auth/session-context';

interface RequirePermissionProps {
  permission: Permission;
  children: ReactNode;
}

/**
 * Muestra el contenido solo si el rol de la sesión tiene el permiso; si no,
 * explica que no hay acceso (HU-04 #3). La API aplica la misma regla (403).
 */
export function RequirePermission({
  permission,
  children,
}: RequirePermissionProps) {
  const { user } = useAuthenticatedSession();
  if (can(user.role, permission)) return children;

  return (
    <EmptyState
      icon="lock"
      title="No tienes permisos para esta sección"
      description="Tu rol permite consultar el catálogo, pero no crear, editar ni eliminar productos."
      action={
        <ButtonLink
          href="/products"
          variant="secondary"
          icon={<Icon name="arrowLeft" size={16} />}
        >
          Volver a productos
        </ButtonLink>
      }
    />
  );
}

/** Renderiza `children` solo si el rol tiene el permiso (sin mensaje). */
export function IfPermitted({
  permission,
  children,
  fallback = null,
}: RequirePermissionProps & { fallback?: ReactNode }) {
  const { user } = useAuthenticatedSession();
  return can(user.role, permission) ? children : fallback;
}
