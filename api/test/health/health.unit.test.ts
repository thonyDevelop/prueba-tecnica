/**
 * Pruebas unitarias de GET /health (HU-E2), sin base de datos: el DataSource
 * se sustituye por un doble que responde, falla o no responde nunca.
 *   npm run test:health
 */
import { HttpStatus, Logger } from '@nestjs/common';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Response } from 'express';
import type { DataSource } from 'typeorm';
import { HealthController } from '../../src/health/health.controller';
import {
  DB_DOWN_MESSAGE,
  HealthService,
} from '../../src/health/health.service';

const SECRET_ERROR =
  'connect ECONNREFUSED 10.0.0.5:5432 postgresql://prueba:prueba123@db/productos_upc';

function serviceWith(query: () => Promise<unknown>, timeoutMs = 50) {
  const calls: string[] = [];
  const dataSource = {
    query: (sql: string) => {
      calls.push(sql);
      return query();
    },
  } as unknown as DataSource;
  return { service: new HealthService(dataSource, timeoutMs), calls };
}

/** Ejecuta el controller con una Response falsa y devuelve status y body. */
async function callController(service: HealthService) {
  let status = 0;
  const res = {
    status: (code: number) => {
      status = code;
      return res;
    },
  } as unknown as Response;
  const body = await new HealthController(service).check(res);
  return { status, body };
}

const UP = {
  status: 'ok',
  info: { database: { status: 'up' } },
  error: {},
  details: { database: { status: 'up' } },
};
const DOWN_INDICATOR = { status: 'down', message: DB_DOWN_MESSAGE };
const DOWN = {
  status: 'error',
  info: {},
  error: { database: DOWN_INDICATOR },
  details: { database: DOWN_INDICATOR },
};

describe('HealthService', () => {
  it('consulta exitosa: ejecuta SELECT 1 y reporta database up', async () => {
    const { service, calls } = serviceWith(() => Promise.resolve([{ x: 1 }]));
    assert.deepEqual(await service.check(), UP);
    assert.deepEqual(calls, ['SELECT 1']);
  });

  it('consulta con error: reporta database down', async () => {
    const { service } = serviceWith(() =>
      Promise.reject(new Error(SECRET_ERROR)),
    );
    assert.deepEqual(await service.check(), DOWN);
  });

  it('el log del error no incluye credenciales de la URL', async (t) => {
    const warn = t.mock.method(Logger.prototype, 'warn', () => {});
    const { service } = serviceWith(() =>
      Promise.reject(new Error(SECRET_ERROR)),
    );
    await service.check();
    const logged = String(warn.mock.calls[0].arguments[0]);
    assert.ok(!logged.includes('prueba123'), logged);
    assert.ok(logged.includes('postgresql://***@db'), logged);
  });

  it('consulta que excede el timeout: reporta database down en el tiempo acotado', async () => {
    const { service } = serviceWith(() => new Promise(() => {}), 50);
    const start = Date.now();
    assert.deepEqual(await service.check(), DOWN);
    const elapsed = Date.now() - start;
    assert.ok(elapsed >= 45 && elapsed < 1000, `tardó ${elapsed} ms`);
  });
});

describe('HealthController', () => {
  it('responde HTTP 200 cuando PostgreSQL está up', async () => {
    const { service } = serviceWith(() => Promise.resolve([]));
    const { status, body } = await callController(service);
    assert.equal(status, HttpStatus.OK);
    assert.deepEqual(body, UP);
  });

  it('responde HTTP 503 cuando PostgreSQL está down', async () => {
    const { service } = serviceWith(() =>
      Promise.reject(new Error(SECRET_ERROR)),
    );
    const { status, body } = await callController(service);
    assert.equal(status, HttpStatus.SERVICE_UNAVAILABLE);
    assert.deepEqual(body, DOWN);
  });

  it('no expone información sensible del error', async () => {
    const { service } = serviceWith(() =>
      Promise.reject(new Error(SECRET_ERROR)),
    );
    const text = JSON.stringify((await callController(service)).body);
    for (const leak of [
      'ECONNREFUSED',
      '10.0.0.5',
      '5432',
      'prueba123',
      'postgresql://',
      '@db',
      'stack',
      'Error',
    ]) {
      assert.ok(!text.includes(leak), `la respuesta expone "${leak}"`);
    }
  });
});
