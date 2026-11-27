import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { UsersService } from '../users/users.service';
import type { AuthenticatedUser, JwtPayload } from './jwt-payload';
import { expectedTokenLocation, extractToken } from './token-extractor';

export const AUTH_ERRORS = {
  INVALID_TOKEN: 'Token inválido',
  missingToken: (method: string) =>
    `Falta el token de acceso: envíelo en ${expectedTokenLocation(method)}`,
} as const;

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

/**
 * Guard global: toda ruta exige un JWT válido salvo las marcadas con @Public().
 *
 * 1. Extrae el token según el método (Bearer en GET; body.token en mutaciones).
 * 2. Verifica la firma HS256 con el JWT_SECRET del servidor. Rechaza los tokens
 *    manipulados, los firmados con otra clave y los `alg: none`.
 * 3. Carga el usuario por `sub` y exige que su username y su rol coincidan con
 *    la base de datos. La base es la autoridad: un rol alterado o un usuario que
 *    ya no existe invalidan el token. Como el token no expira (D-S5), esta
 *    comprobación es la única forma de revocarlo.
 *
 * Cualquier fallo responde 401 con un mensaje genérico, sin detalles internos.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractToken(request);
    if (!token) {
      throw new UnauthorizedException(AUTH_ERRORS.missingToken(request.method));
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException(AUTH_ERRORS.INVALID_TOKEN);
    }
    if (!Number.isInteger(payload.sub)) {
      throw new UnauthorizedException(AUTH_ERRORS.INVALID_TOKEN);
    }

    const user = await this.users.findById(payload.sub);
    if (
      !user ||
      user.username !== payload.username ||
      user.role !== payload.role
    ) {
      throw new UnauthorizedException(AUTH_ERRORS.INVALID_TOKEN);
    }

    request.user = { id: user.id, username: user.username, role: user.role };
    return true;
  }
}
