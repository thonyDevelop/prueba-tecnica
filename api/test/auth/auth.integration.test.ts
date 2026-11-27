/**
 * Pruebas de integración de autenticación y autorización sobre HTTP.
 *
 * Levanta el AppModule real (guards globales, filtro de errores, ValidationPipe)
 * contra la base de pruebas, más un controlador "sonda" definido SOLO en este
 * archivo para ejercitar los guards. Los endpoints de productos son de la Etapa 5.
 * Los usuarios se crean con la carga real del CSV, así que se prueban los mismos
 * usuarios iniciales y hashes que en desarrollo.
 *
 *   npm run test:auth   (requiere PostgreSQL levantado)
 */
// Debe ir primero: fija DATABASE_URL, JWT_SECRET y LOAD_ENDPOINT_ENABLED de pruebas.
import { TEST_JWT_SECRET as JWT_SECRET } from '../support/auth-test-env';
import {
  Controller,
  Delete,
  Get,
  INestApplication,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { resolve } from 'node:path';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import type { AuthenticatedUser } from '../../src/auth/jwt-payload';
import { CurrentUser } from '../../src/common/decorators/current-user.decorator';
import { Roles } from '../../src/common/decorators/roles.decorator';
import { ImportService } from '../../src/import/import.service';
import { openTestDatabase, truncateAll } from '../support/test-database';

const CSV_PATH = resolve(__dirname, '../../../data/productos.csv');
const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };

@Controller('probe')
class ProbeController {
  @Get('authenticated')
  authenticated(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Post('authenticated')
  authenticatedPost(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Roles('admin')
  @Get('admin')
  adminGet() {
    return { ok: true };
  }

  @Roles('admin')
  @Post('admin')
  adminPost() {
    return { ok: true };
  }

  @Roles('admin')
  @Delete('admin')
  adminDelete() {
    return { ok: true };
  }
}

let app: INestApplication<App>;
let dataSource: DataSource;
let adminToken: string;
let managerToken: string;

const http = () => request(app.getHttpServer());

function b64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** Firma un JWT HS256 a mano, para fabricar tokens maliciosos. */
function signHs256(payload: object, secret: string): string {
  const unsigned = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}`;
  const signature = createHmac('sha256', secret)
    .update(unsigned)
    .digest('base64url');
  return `${unsigned}.${signature}`;
}

function payloadOf(token: string): Record<string, unknown> {
  return JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString(),
  ) as Record<string, unknown>;
}

function login(credentials: { username: string; password: string }) {
  return http().get('/auth/login').query(credentials);
}

/** Cuerpo de respuesta tipado (supertest lo expone como any). */
function bodyOf(res: request.Response): Record<string, unknown> {
  return res.body as Record<string, unknown>;
}

function messageOf(res: request.Response): string {
  return String(bodyOf(res).message);
}

function tokenOf(res: request.Response): string {
  return String(bodyOf(res).accessToken);
}

before(async () => {
  const db = await openTestDatabase();
  dataSource = db.dataSource;
  await truncateAll(dataSource);
  // Usuarios iniciales creados por la carga real (mismos usuarios y hashes que en desarrollo).
  await new ImportService(dataSource).importFile(CSV_PATH);

  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
    controllers: [ProbeController],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  await app.init();

  adminToken = tokenOf(await login(ADMIN).expect(200));
  managerToken = tokenOf(await login(MANAGER).expect(200));
});

after(async () => {
  await app?.close();
  await dataSource?.destroy();
});

describe('GET /auth/login', () => {
  it('login correcto del admin inicial: 200 { accessToken } y nada más', async () => {
    const res = await login(ADMIN).expect(200);
    assert.deepEqual(Object.keys(bodyOf(res)), ['accessToken']);
    const payload = payloadOf(tokenOf(res));
    assert.equal(payload.role, 'admin');
    assert.equal(payload.username, ADMIN.username);
    assert.equal(payload.exp, undefined);
  });

  it('login correcto del manager inicial', () => {
    assert.equal(payloadOf(managerToken).role, 'manager');
  });

  it('contraseña incorrecta: 401 "Contraseña incorrecta"', async () => {
    const res = await login({ ...ADMIN, password: 'incorrecta' }).expect(401);
    assert.equal(messageOf(res), 'Contraseña incorrecta');
  });

  it('usuario inexistente: 401 "El usuario no existe"', async () => {
    const res = await login({
      username: 'nadie@prueba.local',
      password: 'x',
    }).expect(401);
    assert.equal(messageOf(res), 'El usuario no existe');
  });

  it('faltan parámetros: 400', async () => {
    await http()
      .get('/auth/login')
      .query({ username: ADMIN.username })
      .expect(400);
  });

  it('los errores no exponen contraseña, hash, secreto ni la query string', async () => {
    const res = await login({ ...ADMIN, password: 'Secreta-999' }).expect(401);
    const text = JSON.stringify(bodyOf(res));
    assert.deepEqual(Object.keys(bodyOf(res)).sort(), [
      'error',
      'errorId',
      'message',
      'path',
      'statusCode',
      'timestamp',
    ]);
    assert.equal(bodyOf(res).path, '/auth/login');
    for (const secret of ['Secreta-999', '$2b$', JWT_SECRET, 'password_hash']) {
      assert.ok(!text.includes(secret), secret);
    }
  });

  it('ignora X-Jwt-Secret: el token se firma con el secreto del servidor (D-S1)', async () => {
    const res = await login(ADMIN)
      .set('X-Jwt-Secret', 'secreto-del-atacante')
      .expect(200);
    const token = tokenOf(res);
    await http()
      .get('/probe/authenticated')
      .auth(token, { type: 'bearer' })
      .expect(200);
    const forged = signHs256(payloadOf(token), 'secreto-del-atacante');
    await http()
      .get('/probe/authenticated')
      .auth(forged, { type: 'bearer' })
      .expect(401);
  });
});

describe('JwtAuthGuard', () => {
  it('token válido (GET con Bearer): 200 con el usuario leído de la base de datos', async () => {
    const res = await http()
      .get('/probe/authenticated')
      .auth(managerToken, { type: 'bearer' })
      .expect(200);
    assert.deepEqual(bodyOf(res), {
      id: 2,
      username: MANAGER.username,
      role: 'manager',
    });
  });

  it('token válido (POST con body.token): 200', async () => {
    await http()
      .post('/probe/authenticated')
      .send({ token: managerToken })
      .expect(201);
  });

  it('token ausente en GET: 401 que indica usar Authorization: Bearer', async () => {
    const res = await http().get('/probe/authenticated').expect(401);
    assert.match(messageOf(res), /Authorization: Bearer/);
  });

  it('token ausente en POST: 401 que indica usar el campo token del body', async () => {
    const res = await http().post('/probe/authenticated').send({}).expect(401);
    assert.match(messageOf(res), /campo "token" del body/);
  });

  it('POST con el token solo en el header: 401 (contrato estricto)', async () => {
    await http()
      .post('/probe/authenticated')
      .auth(adminToken, { type: 'bearer' })
      .send({})
      .expect(401);
  });

  it('token manipulado (rol cambiado sin volver a firmar): 401', async () => {
    const [h, , s] = managerToken.split('.');
    const tampered = `${h}.${b64url({ ...payloadOf(managerToken), role: 'admin' })}.${s}`;
    const res = await http()
      .get('/probe/admin')
      .auth(tampered, { type: 'bearer' })
      .expect(401);
    assert.equal(messageOf(res), 'Token inválido');
  });

  it('token con alg "none": 401', async () => {
    const none = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url(payloadOf(adminToken))}.`;
    await http()
      .get('/probe/authenticated')
      .auth(none, { type: 'bearer' })
      .expect(401);
  });

  it('token firmado con otra clave: 401', async () => {
    const forged = signHs256(
      { sub: 1, username: ADMIN.username, role: 'admin' },
      'otra-clave',
    );
    await http()
      .get('/probe/authenticated')
      .auth(forged, { type: 'bearer' })
      .expect(401);
  });

  it('token bien firmado pero con un rol distinto al de la base de datos: 401', async () => {
    const escalated = signHs256(
      { sub: 2, username: MANAGER.username, role: 'admin' },
      JWT_SECRET,
    );
    await http()
      .get('/probe/admin')
      .auth(escalated, { type: 'bearer' })
      .expect(401);
  });

  it('token bien firmado de un usuario inexistente: 401', async () => {
    const ghost = signHs256(
      { sub: 999, username: 'fantasma', role: 'admin' },
      JWT_SECRET,
    );
    await http()
      .get('/probe/authenticated')
      .auth(ghost, { type: 'bearer' })
      .expect(401);
  });

  it('texto que no es un JWT: 401', async () => {
    await http()
      .get('/probe/authenticated')
      .auth('no-es-un-jwt', { type: 'bearer' })
      .expect(401);
  });

  it('POST /load es público (no exige token): sin habilitar responde 404 y no 401', async () => {
    await http().post('/load').expect(404);
  });
});

describe('RolesGuard', () => {
  it('admin: acceso permitido a rutas @Roles(admin) en GET, POST y DELETE', async () => {
    await http()
      .get('/probe/admin')
      .auth(adminToken, { type: 'bearer' })
      .expect(200);
    await http().post('/probe/admin').send({ token: adminToken }).expect(201);
    await http().delete('/probe/admin').send({ token: adminToken }).expect(200);
  });

  it('manager: 403 en rutas @Roles(admin) (GET, POST y DELETE)', async () => {
    for (const res of [
      await http().get('/probe/admin').auth(managerToken, { type: 'bearer' }),
      await http().post('/probe/admin').send({ token: managerToken }),
      await http().delete('/probe/admin').send({ token: managerToken }),
    ]) {
      assert.equal(res.status, 403);
      assert.equal(
        messageOf(res),
        'No tiene permisos para realizar esta operación',
      );
    }
  });

  it('enviar un rol en el body no cambia los permisos', async () => {
    await http()
      .post('/probe/admin')
      .send({ token: managerToken, role: 'admin' })
      .expect(403);
  });

  it('manager: acceso permitido a rutas sin @Roles', async () => {
    await http()
      .get('/probe/authenticated')
      .auth(managerToken, { type: 'bearer' })
      .expect(200);
  });
});
