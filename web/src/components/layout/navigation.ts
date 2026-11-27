import type { IconName } from '@/components/ui/Icon';
import type { Permission } from '@/lib/auth/permissions';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Permiso necesario para ver la opción (la API exige el mismo). */
  permission: Permission;
}

/**
 * Navegación principal. Cada opción declara su permiso; el menú solo muestra
 * las que el rol de la sesión puede usar.
 */
export const NAV_ITEMS: readonly NavItem[] = [
  {
    href: '/products',
    label: 'Productos',
    icon: 'box',
    permission: 'products:read',
  },
  {
    href: '/products/new',
    label: 'Nuevo producto',
    icon: 'plus',
    permission: 'products:write',
  },
];

/**
 * La opción activa es la de ruta más larga que coincide con la actual, así
 * /products/new marca "Nuevo producto" y /products/15 marca "Productos".
 */
export function activeHref(
  pathname: string,
  items: readonly NavItem[],
): string | null {
  const matches = items.filter(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  matches.sort((a, b) => b.href.length - a.href.length);
  return matches[0]?.href ?? null;
}
