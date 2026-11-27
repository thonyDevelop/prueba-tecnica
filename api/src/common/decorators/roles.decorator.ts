import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../users/role';

export const ROLES_KEY = 'roles';

/**
 * Restringe una ruta a los roles indicados. Sin @Roles, basta con estar
 * autenticado. Ejemplo: `@Roles('admin')` en crear, editar y eliminar
 * productos (§7: el manager recibe 403).
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
