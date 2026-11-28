/**
 * Pruebas de integración de GET /health (HU-E2): HTTP con el AppModule real
 * contra la base de pruebas <base>_test. No modifica datos ni detiene
 * PostgreSQL: el 503 se simula sustituyendo temporalmente DataSource.query.
 *
 *   npm run test:health   (requiere PostgreSQL levantado)
 */
// Debe ir primero: apunta DATABASE_URL a la base de pruebas.
import { DEV_DATABASE_URL, TEST_JWT_SECRET } from '../support/auth-test-env';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { DB_DOWN_MESSAGE } from '../../src/health/health.service';
import { bodyOf } from '../support/http';
import { openTestDatabase } from '../support/test-database';

let app: INestApplication<App>;
let appDataSource: DataSource;

const http = () => request(app.getHttpServer());

function assertNoLeaks(res: request.Response): void {
  const text = JSON.stringify(bodyOf(res));
  const dev = new URL(DEV_DATABASE_URL);
  const leaks = [
    DEV_DATABASE_URL,
    process.env.DATABASE_URL ?? '',
    dev.password,
    `${dev.hostname}:`,
    dev.pathname.slice(1),
    'postgres',
    TEST_JWT_SECRET,
    'stack',
    'SELECT',
    'ECONNREFUSED',
  ].filter(Boolean);
  for (const leak of leaks) {
    assert.ok(!text.includes(leak), `la respuesta expone "${leak}"`);
  }
}

before(async () => {
  // Garantiza que la base de pruebas exista y esté migrada.
  const { dataSource } = await openTestDatabase();
  await dataSource.destroy();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  await app.init();
  appDataSource = app.get(DataSource);
  const [{ db }] = await appDataSource.query<{ db: string }[]>(
    'SELECT current_database() AS db',
  );
  assert.ok(db.endsWith('_test'), `la API de pruebas usa ${db}`);
});

after(async () => {
  await app?.close();
});

describe('GET /health', () => {
  it('es público y responde 200 con database up', async () => {
    const res = await http().get('/health');
    assert.equal(res.status, 200);
    assert.match(String(res.headers['content-type']), /application\/json/);
    assert.deepEqual(bodyOf(res), {
      status: 'ok',
      info: { database: { status: 'up' } },
      error: {},
      details: { database: { status: 'up' } },
    });
    assertNoLeaks(res);
  });

  it('ignora un token inválido (no pasa por la autenticación)', async () => {
    const res = await http()
      .get('/health')
      .set('Authorization', 'Bearer token-invalido');
    assert.equal(res.status, 200);
  });

  it('responde HTTP 503 con database down si la consulta falla', async () => {
    const original = appDataSource.query.bind(appDataSource);
    appDataSource.query = () =>
      Promise.reject(
        new Error(`connect ECONNREFUSED ${process.env.DATABASE_URL}`),
      );
    try {
      const res = await http().get('/health');
      assert.equal(res.status, 503);
      const down = { status: 'down', message: DB_DOWN_MESSAGE };
      assert.deepEqual(bodyOf(res), {
        status: 'error',
        info: {},
        error: { database: down },
        details: { database: down },
      });
      assertNoLeaks(res);
    } finally {
      appDataSource.query = original;
    }
    assert.equal((await http().get('/health')).status, 200);
  });
});
