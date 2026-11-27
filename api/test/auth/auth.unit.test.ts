/**
 * Pruebas unitarias de autenticación y autorización (sin base de datos).
 *   npm run test:auth
 */
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'bcryptjs';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AuthService, LOGIN_ERRORS } from '../../src/auth/auth.service';
import { buildJwtOptions } from '../../src/auth/jwt.config';
import { RolesGuard } from '../../src/auth/roles.guard';
import { extractToken } from '../../src/auth/token-extractor';
import { ROLES_KEY } from '../../src/common/decorators/roles.decorator';
import type { Role } from '../../src/users/role';
import type { User } from '../../src/users/user.entity';
import type { UsersService } from '../../src/users/users.service';

const SECRET = 'secreto-de-prueba-unitaria';

function decode(token: string): {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
} {
  const [h, p] = token.split('.');
  return {
    header: JSON.parse(Buffer.from(h, 'base64url').toString()) as Record<
      string,
      unknown
    >,
    payload: JSON.parse(Buffer.from(p, 'base64url').toString()) as Record<
      string,
      unknown
    >,
  };
}

describe('extractToken (contrato §7: Bearer en GET, body.token en mutaciones)', () => {
  const get = (authorization?: string) => ({
    method: 'GET',
    headers: { authorization },
  });
  const mutation = (method: string, body: unknown, authorization?: string) => ({
    method,
    headers: { authorization },
    body,
  });

  it('GET: lee Authorization: Bearer (el esquema no distingue mayúsculas)', () => {
    assert.equal(extractToken(get('Bearer abc.def.ghi')), 'abc.def.ghi');
    assert.equal(extractToken(get('bearer abc.def.ghi')), 'abc.def.ghi');
  });
  it('GET: sin header, con otro esquema o mal formado devuelve null', () => {
    assert.equal(extractToken(get()), null);
    assert.equal(extractToken(get('Basic abc')), null);
    assert.equal(extractToken(get('Bearer')), null);
    assert.equal(extractToken(get('Bearer a b')), null);
  });
  it('POST, PUT, PATCH y DELETE: leen el campo token del body', () => {
    for (const m of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      assert.equal(extractToken(mutation(m, { token: 'abc' })), 'abc', m);
    }
  });
  it('mutaciones: no aceptan el header Authorization (contrato estricto)', () => {
    assert.equal(extractToken(mutation('POST', {}, 'Bearer abc')), null);
    assert.equal(
      extractToken(mutation('DELETE', undefined, 'Bearer abc')),
      null,
    );
  });
  it('mutaciones: un token vacío o que no es texto devuelve null', () => {
    assert.equal(extractToken(mutation('POST', { token: '' })), null);
    assert.equal(extractToken(mutation('POST', { token: '   ' })), null);
    assert.equal(extractToken(mutation('POST', { token: 123 })), null);
  });
});

describe('RolesGuard', () => {
  function context(roles: Role[] | undefined, user?: { role: Role }) {
    const reflector = {
      getAllAndOverride: (key: string) =>
        key === ROLES_KEY ? roles : undefined,
    } as unknown as Reflector;
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    } as unknown as ExecutionContext;
    return { guard: new RolesGuard(reflector), ctx };
  }

  it('sin @Roles deja pasar a cualquier usuario autenticado', () => {
    const { guard, ctx } = context(undefined, { role: 'manager' });
    assert.equal(guard.canActivate(ctx), true);
  });
  it('@Roles(admin): admin pasa', () => {
    const { guard, ctx } = context(['admin'], { role: 'admin' });
    assert.equal(guard.canActivate(ctx), true);
  });
  it('@Roles(admin): manager recibe 403', () => {
    const { guard, ctx } = context(['admin'], { role: 'manager' });
    assert.throws(() => guard.canActivate(ctx), ForbiddenException);
  });
  it('@Roles sin usuario en la petición responde 403', () => {
    const { guard, ctx } = context(['admin'], undefined);
    assert.throws(() => guard.canActivate(ctx), ForbiddenException);
  });
});

describe('AuthService.login', () => {
  const jwt = new JwtService(
    buildJwtOptions({
      get: () => SECRET,
    } as unknown as ConfigService),
  );

  async function service(): Promise<AuthService> {
    const user = {
      id: 7,
      username: 'admin@prueba.local',
      passwordHash: await hash('Admin123!', 4),
      role: 'admin',
    } as User;
    const users = {
      findByUsername: (u: string) =>
        Promise.resolve(u === user.username ? user : null),
    } as unknown as UsersService;
    return new AuthService(users, jwt);
  }

  it('emite un JWT HS256 con sub, username y rol, sin exp ni datos sensibles', async () => {
    const { accessToken } = await (
      await service()
    ).login('admin@prueba.local', 'Admin123!');
    const { header, payload } = decode(accessToken);
    assert.equal(header.alg, 'HS256');
    assert.equal(payload.sub, 7);
    assert.equal(payload.username, 'admin@prueba.local');
    assert.equal(payload.role, 'admin');
    assert.equal(payload.exp, undefined);
    assert.deepEqual(Object.keys(payload).sort(), [
      'iat',
      'role',
      'sub',
      'username',
    ]);
    await jwt.verifyAsync(accessToken);
  });
  it('contraseña incorrecta: 401 "Contraseña incorrecta"', async () => {
    await assert.rejects((await service()).login('admin@prueba.local', 'x'), {
      status: 401,
      message: LOGIN_ERRORS.WRONG_PASSWORD,
    });
  });
  it('usuario inexistente: 401 "El usuario no existe"', async () => {
    await assert.rejects((await service()).login('nadie@prueba.local', 'x'), {
      status: 401,
      message: LOGIN_ERRORS.USER_NOT_FOUND,
    });
  });
});

describe('buildJwtOptions', () => {
  it('exige JWT_SECRET', () => {
    assert.throws(
      () =>
        buildJwtOptions({ get: () => undefined } as unknown as ConfigService),
      /JWT_SECRET no está definida/,
    );
  });
  it('fija HS256 y no configura expiración', () => {
    const options = buildJwtOptions({
      get: () => SECRET,
    } as unknown as ConfigService);
    assert.deepEqual(options.signOptions, { algorithm: 'HS256' });
    assert.deepEqual(options.verifyOptions, { algorithms: ['HS256'] });
  });
});
