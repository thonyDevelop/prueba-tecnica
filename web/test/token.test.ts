import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readSessionUser } from '../src/lib/auth/token.ts';

const b64url = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

function jwt(
  payload: Record<string, unknown>,
  header: Record<string, unknown> = { alg: 'HS256', typ: 'JWT' },
): string {
  // La firma no se verifica en el Front; basta con que exista.
  return `${b64url(header)}.${b64url(payload)}.firma`;
}

describe('readSessionUser', () => {
  it('lee el payload que emite la API (sin exp)', () => {
    const token = jwt({
      sub: 1,
      username: 'admin@prueba.local',
      role: 'admin',
      iat: 1795820738,
    });
    assert.deepEqual(readSessionUser(token), {
      id: 1,
      username: 'admin@prueba.local',
      role: 'admin',
    });
  });

  it('acepta el rol manager', () => {
    const token = jwt({
      sub: 2,
      username: 'manager@prueba.local',
      role: 'manager',
    });
    assert.equal(readSessionUser(token)?.role, 'manager');
  });

  it('decodifica texto UTF-8 en el payload', () => {
    const token = jwt({
      sub: 3,
      username: 'josé@prueba.local',
      role: 'manager',
    });
    assert.equal(readSessionUser(token)?.username, 'josé@prueba.local');
  });

  it('rechaza un rol desconocido', () => {
    assert.equal(
      readSessionUser(jwt({ sub: 1, username: 'x', role: 'root' })),
      null,
    );
  });

  it('rechaza payloads incompletos o con tipos incorrectos', () => {
    assert.equal(readSessionUser(jwt({ username: 'x', role: 'admin' })), null);
    assert.equal(
      readSessionUser(jwt({ sub: '1', username: 'x', role: 'admin' })),
      null,
    );
    assert.equal(
      readSessionUser(jwt({ sub: 0, username: 'x', role: 'admin' })),
      null,
    );
    assert.equal(
      readSessionUser(jwt({ sub: 1, username: '', role: 'admin' })),
      null,
    );
  });

  it('rechaza algoritmos distintos de HS256 (p. ej. alg: none)', () => {
    const payload = { sub: 1, username: 'x', role: 'admin' };
    assert.equal(readSessionUser(jwt(payload, { alg: 'none' })), null);
    assert.equal(readSessionUser(jwt(payload, { alg: 'RS256' })), null);
  });

  it('rechaza textos que no son un JWT', () => {
    for (const value of ['', 'abc', 'a.b', 'a.b.c', 'no-es-un-jwt', '..']) {
      assert.equal(readSessionUser(value), null, value);
    }
  });

  it('rechaza un token sin firma', () => {
    const [h, p] = jwt({ sub: 1, username: 'x', role: 'admin' }).split('.');
    assert.equal(readSessionUser(`${h}.${p}.`), null);
  });

  it('descarta un token con exp vencido y acepta uno vigente', () => {
    const now = Date.UTC(2026, 10, 27);
    const base = { sub: 1, username: 'x', role: 'admin' };
    assert.equal(
      readSessionUser(jwt({ ...base, exp: now / 1000 - 1 }), now),
      null,
    );
    assert.notEqual(
      readSessionUser(jwt({ ...base, exp: now / 1000 + 60 }), now),
      null,
    );
  });
});
