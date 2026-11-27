import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcryptjs';
import { UsersService } from '../users/users.service';
import type { JwtPayload } from './jwt-payload';

export const LOGIN_ERRORS = {
  USER_NOT_FOUND: 'El usuario no existe',
  WRONG_PASSWORD: 'Contraseña incorrecta',
} as const;

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  /**
   * Valida las credenciales con bcrypt y emite un JWT HS256 con el rol.
   *
   * - Los mensajes distinguen "usuario inexistente" de "contraseña incorrecta"
   *   porque el enunciado lo exige (HU-03 #2, decisión D-S7). Esto permite
   *   enumerar usuarios; el riesgo está documentado.
   * - El token no lleva `exp` (§7: "el token no expira", decisión D-S5).
   * - El secreto es siempre el JWT_SECRET del servidor; nunca el header
   *   X-Jwt-Secret que envíe el cliente (decisión D-S1).
   */
  async login(
    username: string,
    password: string,
  ): Promise<{ accessToken: string }> {
    const user = await this.users.findByUsername(username);
    if (!user) throw new UnauthorizedException(LOGIN_ERRORS.USER_NOT_FOUND);

    const passwordOk = await compare(password, user.passwordHash);
    if (!passwordOk) {
      throw new UnauthorizedException(LOGIN_ERRORS.WRONG_PASSWORD);
    }

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };
    return { accessToken: await this.jwt.signAsync(payload) };
  }
}
