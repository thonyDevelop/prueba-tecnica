import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../common/decorators/roles.decorator';
import type { Role } from '../users/role';
import type { AuthenticatedRequest } from './jwt-auth.guard';

export const FORBIDDEN_MESSAGE =
  'No tiene permisos para realizar esta operación';

/**
 * Guard global de autorización. Se ejecuta después de JwtAuthGuard.
 * Compara el rol del usuario (leído de la base de datos por JwtAuthGuard, no
 * enviado por el cliente) con los roles de @Roles(). Si no coincide, responde 403.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!required || required.length === 0) return true;

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user || !required.includes(user.role)) {
      throw new ForbiddenException(FORBIDDEN_MESSAGE);
    }
    return true;
  }
}
