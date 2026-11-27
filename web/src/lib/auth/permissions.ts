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
