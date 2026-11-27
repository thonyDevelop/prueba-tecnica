import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildRequestInit, buildUrl } from '../src/lib/api/request.ts';

describe('buildRequestInit (transporte del JWT, D-S10)', () => {
  it('GET lleva el token en Authorization: Bearer y sin body', () => {
    const init = buildRequestInit({ method: 'GET', token: 'abc.def.ghi' });
    const headers = init.headers as Record<string, string>;
    assert.equal(headers.Authorization, 'Bearer abc.def.ghi');
    assert.equal(init.body, undefined);
  });

  it('GET sin token no envía Authorization', () => {
    const headers = buildRequestInit({ method: 'GET' }).headers as Record<
      string,
      string
    >;
    assert.equal(headers.Authorization, undefined);
  });

  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
    it(`${method} lleva el token en el body (campo token) y no en el header`, () => {
      const init = buildRequestInit({
        method,
        token: 'abc.def.ghi',
        body: { upcCode: '010433218194' },
      });
      const headers = init.headers as Record<string, string>;
      assert.equal(headers.Authorization, undefined);
      assert.equal(headers['Content-Type'], 'application/json');
      assert.deepEqual(JSON.parse(init.body as string), {
        upcCode: '010433218194',
        token: 'abc.def.ghi',
      });
    });
  }

  it('el token de la sesión reemplaza un campo token que venga en el body', () => {
    const init = buildRequestInit({
      method: 'POST',
      token: 'real',
      body: { token: 'otro' },
    });
    assert.equal(JSON.parse(init.body as string).token, 'real');
  });

  it('nunca envía X-Jwt-Secret (D-S2)', () => {
    for (const method of ['GET', 'POST'] as const) {
      const headers = buildRequestInit({ method, token: 't' })
        .headers as Record<string, string>;
      assert.ok(
        !Object.keys(headers).some((h) => h.toLowerCase() === 'x-jwt-secret'),
      );
    }
  });

  it('rechaza un GET con body', () => {
    assert.throws(() => buildRequestInit({ method: 'GET', body: { a: 1 } }));
  });
});

describe('buildUrl', () => {
  it('une base y ruta sin barras duplicadas', () => {
    assert.equal(
      buildUrl('http://localhost:3000/', '/products'),
      'http://localhost:3000/products',
    );
    assert.equal(
      buildUrl('http://localhost:3000', 'products'),
      'http://localhost:3000/products',
    );
  });

  it('conserva un prefijo de ruta en la URL base', () => {
    assert.equal(
      buildUrl('https://api.example.com/v1', '/products'),
      'https://api.example.com/v1/products',
    );
  });

  it('codifica las credenciales del login en la query', () => {
    const url = new URL(
      buildUrl('http://localhost:3000', '/auth/login', {
        username: 'admin@prueba.local',
        password: 'A&b=c d#!',
      }),
    );
    assert.equal(url.pathname, '/auth/login');
    assert.equal(url.searchParams.get('username'), 'admin@prueba.local');
    assert.equal(url.searchParams.get('password'), 'A&b=c d#!');
  });
});
