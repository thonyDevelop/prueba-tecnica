import type { Role } from '../../types/api';

/**
 * Permisos de la interfaz por rol (§7, HU-04). Solo deciden qué se muestra y a
 * dónde se puede navegar: la API aplica los mismos permisos con sus guards
 * (401/403) y es la autoridad (D-S14).
 */
const PERMISSIONS = {
  'products:read': ['admin', 'manager'],
  'products:write': ['admin'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission): boolean {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  manager: 'Manager',
};

export interface ProductActions {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
}

/** Acciones sobre productos que la interfaz ofrece a cada rol (§7, HU-04 #3). */
export function productActions(role: Role): ProductActions {
  const write = can(role, 'products:write');
  return {
    view: can(role, 'products:read'),
    create: write,
    edit: write,
    delete: write,
  };
}
