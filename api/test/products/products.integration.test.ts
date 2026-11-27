/**
 * Pruebas de integración de la API de productos y catálogo (HTTP, AppModule
 * real) contra la base de pruebas. Antes de cada prueba se reinicia la base de
 * pruebas y se ejecuta la carga real del CSV: 109 productos y los 2 usuarios
 * iniciales. Al terminar se comprueba que la base de DESARROLLO no cambió.
 *
 *   npm run test:products   (requiere PostgreSQL levantado)
 */
// Debe ir primero: fija DATABASE_URL, JWT_SECRET y LOAD_ENDPOINT_ENABLED de pruebas.
import { DEV_DATABASE_URL, TEST_JWT_SECRET } from '../support/auth-test-env';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { ImportService } from '../../src/import/import.service';
import {
  b64url,
  bodyOf,
  ERROR_KEYS,
  messageOf,
  payloadOf,
  signHs256,
} from '../support/http';
import { openTestDatabase, truncateAll } from '../support/test-database';

const CSV_PATH = resolve(__dirname, '../../../data/productos.csv');
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const PRODUCT_KEYS = [
  'addedBy',
  'categoryCode',
  'dateAdded',
  'id',
  'modifiedBy',
  'sourceId',
  'subCategoryCode',
  'upcCode',
  'upcDescription',
  'updatedDate',
];
/** Producto importado: Id 102 del CSV, con UPC con cero inicial. */
const IMPORTED_UPC = '010433218194';
const NEW = {
  upcCode: '036000291452',
  upcDescription: 'Producto nuevo',
  categoryCode: 'LAC',
  subCategoryCode: 'LAC-LEC',
};

let app: INestApplication<App>;
let dataSource: DataSource;
let devSnapshot: Record<string, unknown>;
let admin: string;
let manager: string;

const http = () => request(app.getHttpServer());
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function token(username: string, password: string): Promise<string> {
  const res = await http().get('/auth/login').query({ username, password });
  return String(bodyOf(res).accessToken);
}

async function productIdByUpc(upc: string): Promise<number> {
  const [row] = await dataSource.query<{ id: number }[]>(
    'SELECT id FROM products WHERE upc_code = $1',
    [upc],
  );
  return row.id;
}

async function productCount(): Promise<number> {
  const [{ n }] = await dataSource.query<{ n: number }[]>(
    'SELECT count(*)::int AS n FROM products',
  );
  return n;
}

/**
 * Estado de la base de DESARROLLO (no debe cambiar con estas pruebas). Usa la
 * URL capturada antes de que auth-test-env apuntara DATABASE_URL a la base de
 * pruebas, y lo verifica con current_database().
 */
async function devState(): Promise<Record<string, unknown>> {
  const dev = new DataSource({
    type: 'postgres',
    url: DEV_DATABASE_URL,
  });
  await dev.initialize();
  const [state] = await dev.query<Record<string, unknown>[]>(`
    SELECT current_database() AS database,
           (SELECT count(*) FROM products)::int AS products,
           (SELECT count(*) FROM import_runs)::int AS runs,
           (SELECT count(*) FROM import_rows)::int AS rows_,
           (SELECT count(*) FROM import_ledger)::int AS ledger,
           (SELECT count(*) FROM users)::int AS users,
           (SELECT md5(string_agg(p::text, '|' ORDER BY id)) FROM products p) AS products_md5`);
  await dev.destroy();
  return state;
}

function assertSafeError(res: request.Response): void {
  assert.deepEqual(Object.keys(bodyOf(res)).sort(), ERROR_KEYS);
  const text = JSON.stringify(bodyOf(res));
  for (const leak of [
    'QueryFailedError',
    'SELECT',
    'INSERT',
    'stack',
    '$2b$',
    TEST_JWT_SECRET,
    'password',
  ]) {
    assert.ok(!text.includes(leak), `la respuesta expone "${leak}"`);
  }
}

before(async () => {
  devSnapshot = await devState();
  assert.ok(
    !String(devSnapshot.database).endsWith('_test'),
    `la comprobación debe leer la base de desarrollo, no ${String(devSnapshot.database)}`,
  );
  ({ dataSource } = await openTestDatabase());
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  await app.init();
});

beforeEach(async () => {
  await truncateAll(dataSource);
  await new ImportService(dataSource).importFile(CSV_PATH);
  admin = await token('admin@prueba.local', 'Admin123!');
  manager = await token('manager@prueba.local', 'Manager123!');
});

after(async () => {
  await app?.close();
  await dataSource?.destroy();
  assert.deepEqual(
    await devState(),
    devSnapshot,
    'la base de desarrollo cambió',
  );
});

describe('GET /products y GET /products/:id', () => {
  it('lista los 109 productos (manager) con el formato del contrato', async () => {
    const res = await http().get('/products').set(bearer(manager)).expect(200);
    const list = res.body as Record<string, unknown>[];
    assert.equal(list.length, 109);
    assert.deepEqual(Object.keys(list[0]).sort(), PRODUCT_KEYS);
    const ids = list.map((p) => Number(p.id));
    assert.deepEqual(
      ids,
      [...ids].sort((a, b) => a - b),
    );
    assert.ok(
      list.every(
        (p) => ISO.test(String(p.dateAdded)) && ISO.test(String(p.updatedDate)),
      ),
    );
    const zero = list.find((p) => p.upcCode === IMPORTED_UPC);
    assert.equal(zero?.sourceId, 102);
  });

  it('consulta el detalle por id', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    const res = await http()
      .get(`/products/${id}`)
      .set(bearer(manager))
      .expect(200);
    assert.deepEqual(bodyOf(res), {
      id,
      sourceId: 102,
      upcCode: IMPORTED_UPC,
      upcDescription: 'Agua Mineral 1.5L',
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-AGU',
      dateAdded: '2026-03-10T15:20:00Z',
      updatedDate: '2026-04-02T18:45:00Z',
      addedBy: 'mrivera',
      modifiedBy: 'mrivera',
    });
  });

  it('producto inexistente: 404 "Producto N no existe"; id inválido: 400', async () => {
    const res = await http()
      .get('/products/999999')
      .set(bearer(admin))
      .expect(404);
    assert.equal(messageOf(res), 'Producto 999999 no existe');
    assertSafeError(res);
    await http().get('/products/abc').set(bearer(admin)).expect(400);
    await http().get('/products/99999999999').set(bearer(admin)).expect(404);
  });
});

describe('POST /products', () => {
  it('crea el producto (admin, token en el body) y normaliza la entrada', async () => {
    const res = await http()
      .post('/products')
      .send({
        token: admin,
        ...NEW,
        upcDescription: '  Producto nuevo  ',
        categoryCode: 'lac',
        subCategoryCode: ' lac-lec ',
        dateAdded: '2026-01-15T14:30:00Z',
        updatedDate: '2026-01-15T14:30:00Z',
        addedBy: 'admin@prueba.local',
        modifiedBy: 'admin@prueba.local',
        id: 1,
        sourceId: 999,
        role: 'manager',
      })
      .expect(201);
    const body = bodyOf(res);
    assert.equal(body.upcCode, NEW.upcCode);
    assert.equal(body.upcDescription, 'Producto nuevo');
    assert.equal(body.categoryCode, 'LAC');
    assert.equal(body.subCategoryCode, 'LAC-LEC');
    assert.equal(body.sourceId, null);
    assert.notEqual(body.id, 1);
    assert.equal(body.dateAdded, '2026-01-15T14:30:00Z');
    assert.equal(body.addedBy, 'admin@prueba.local');
    assert.equal(await productCount(), 110);
    await http()
      .get(`/products/${String(body.id)}`)
      .set(bearer(manager))
      .expect(200);
  });

  it('sin fechas usa la hora del servidor', async () => {
    const before = Date.now();
    const res = await http()
      .post('/products')
      .send({ token: admin, ...NEW })
      .expect(201);
    const added = Date.parse(String(bodyOf(res).dateAdded));
    assert.ok(added >= before - 1000 && added <= Date.now() + 1000);
  });

  it('UPC duplicado: 409 y no se crea nada', async () => {
    const res = await http()
      .post('/products')
      .send({ token: admin, ...NEW, upcCode: IMPORTED_UPC })
      .expect(409);
    assert.equal(messageOf(res), `El UPC ${IMPORTED_UPC} ya existe`);
    assertSafeError(res);
    assert.equal(await productCount(), 109);
  });

  it('categoría inexistente: 400', async () => {
    const res = await http()
      .post('/products')
      .send({ token: admin, ...NEW, categoryCode: 'XXX' })
      .expect(400);
    assert.equal(messageOf(res), 'La categoría XXX no existe');
  });

  it('subcategoría inexistente: 400', async () => {
    const res = await http()
      .post('/products')
      .send({ token: admin, ...NEW, subCategoryCode: 'LAC-XXX' })
      .expect(400);
    assert.equal(messageOf(res), 'La subcategoría LAC-XXX no existe');
  });

  it('subcategoría de otra categoría: 400', async () => {
    const res = await http()
      .post('/products')
      .send({ token: admin, ...NEW, categoryCode: 'BEB' })
      .expect(400);
    assert.equal(
      messageOf(res),
      'La subcategoría LAC-LEC no pertenece a la categoría BEB',
    );
    assert.equal(await productCount(), 109);
  });

  it('campos obligatorios: 400 indicando cada campo', async () => {
    const res = await http()
      .post('/products')
      .send({ token: admin })
      .expect(400);
    assert.deepEqual(messageOf(res), [
      'upcCode es obligatorio',
      'categoryCode es obligatorio',
      'subCategoryCode es obligatorio',
    ]);
    assertSafeError(res);
  });

  it('longitudes y formatos inválidos: 400', async () => {
    for (const patch of [
      { upcCode: '12345' },
      { upcCode: '32871O122691' },
      { upcDescription: 'x'.repeat(256) },
      { categoryCode: 'C'.repeat(21) },
      { subCategoryCode: 'S'.repeat(31) },
      { dateAdded: '2026-02-30T10:00:00Z' },
      { updatedDate: '15/03/2026 10:00' },
    ]) {
      await http()
        .post('/products')
        .send({ token: admin, ...NEW, ...patch })
        .expect(400);
    }
    assert.equal(await productCount(), 109);
  });

  it('auditoría: no permite registrar el alta a nombre de otro usuario', async () => {
    const res = await http()
      .post('/products')
      .send({ token: admin, ...NEW, addedBy: 'mrivera', modifiedBy: 'mrivera' })
      .expect(400);
    assert.equal(
      messageOf(res),
      'addedBy debe ser el usuario autenticado (admin@prueba.local)',
    );
    await http()
      .post('/products')
      .send({ token: admin, ...NEW, modifiedBy: 'manager@prueba.local' })
      .expect(400);
  });
});

describe('PUT y PATCH /products/:id', () => {
  it('PATCH actualiza solo lo enviado; addedBy original se conserva y modifiedBy = usuario', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    const res = await http()
      .patch(`/products/${id}`)
      .send({
        token: admin,
        upcDescription: 'Editado',
        updatedDate: '2026-05-01T08:00:00Z',
      })
      .expect(200);
    assert.deepEqual(bodyOf(res), {
      id,
      sourceId: 102,
      upcCode: IMPORTED_UPC,
      upcDescription: 'Editado',
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-AGU',
      dateAdded: '2026-03-10T15:20:00Z',
      updatedDate: '2026-05-01T08:00:00Z',
      addedBy: 'mrivera',
      modifiedBy: 'admin@prueba.local',
    });
  });

  it('PUT reemplaza los campos editables (descripción ausente -> null)', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    const res = await http()
      .put(`/products/${id}`)
      .send({ token: admin, ...NEW, upcDescription: undefined })
      .expect(200);
    const body = bodyOf(res);
    assert.equal(body.upcCode, NEW.upcCode);
    assert.equal(body.upcDescription, null);
    assert.equal(body.categoryCode, 'LAC');
    assert.equal(body.addedBy, 'mrivera');
  });

  it('auditoría: no se puede cambiar dateAdded ni addedBy, ni poner a otro en modifiedBy', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    for (const [patch, msg] of [
      [
        { dateAdded: '2020-01-01T00:00:00Z' },
        'dateAdded no se puede modificar',
      ],
      [{ addedBy: 'admin@prueba.local' }, 'addedBy no se puede modificar'],
      [
        { modifiedBy: 'mrivera' },
        'modifiedBy debe ser el usuario autenticado (admin@prueba.local)',
      ],
    ] as const) {
      const res = await http()
        .patch(`/products/${id}`)
        .send({ token: admin, ...patch })
        .expect(400);
      assert.equal(messageOf(res), msg);
    }
    // Reenviar los valores guardados (como hace el formulario) sí está permitido.
    await http()
      .patch(`/products/${id}`)
      .send({
        token: admin,
        dateAdded: '2026-03-10T15:20:00Z',
        addedBy: 'mrivera',
      })
      .expect(200);
  });

  it('PATCH: un obligatorio con null o vacío se rechaza', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    await http()
      .patch(`/products/${id}`)
      .send({ token: admin, upcCode: null })
      .expect(400);
    await http()
      .patch(`/products/${id}`)
      .send({ token: admin, categoryCode: '' })
      .expect(400);
  });

  it('UPC de otro producto: 409; el mismo UPC del producto: 200', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    await http()
      .patch(`/products/${id}`)
      .send({ token: admin, upcCode: '795106933306' })
      .expect(409);
    await http()
      .patch(`/products/${id}`)
      .send({ token: admin, upcCode: IMPORTED_UPC })
      .expect(200);
  });

  it('cambiar solo la categoría a una incompatible con la subcategoría: 400', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    const res = await http()
      .patch(`/products/${id}`)
      .send({ token: admin, categoryCode: 'LAC' })
      .expect(400);
    assert.equal(
      messageOf(res),
      'La subcategoría BEB-AGU no pertenece a la categoría LAC',
    );
  });

  it('producto inexistente: 404 en PUT y PATCH', async () => {
    await http()
      .put('/products/999999')
      .send({ token: admin, ...NEW })
      .expect(404);
    await http().patch('/products/999999').send({ token: admin }).expect(404);
  });
});

describe('Eliminación', () => {
  it('GET /products/:id/delete (admin, Bearer) elimina y luego da 404', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    const res = await http()
      .get(`/products/${id}/delete`)
      .set(bearer(admin))
      .expect(200);
    assert.deepEqual(bodyOf(res), { deleted: true, id });
    await http().get(`/products/${id}`).set(bearer(admin)).expect(404);
    await http().get(`/products/${id}/delete`).set(bearer(admin)).expect(404);
    assert.equal(await productCount(), 108);
  });

  it('DELETE /products/:id (admin, token en el body) elimina', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    await http().delete(`/products/${id}`).send({ token: admin }).expect(200);
    await http().delete(`/products/${id}`).send({ token: admin }).expect(404);
  });

  it('un producto importado y eliminado no reaparece al recargar el CSV', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    await http().get(`/products/${id}/delete`).set(bearer(admin)).expect(200);
    await new ImportService(dataSource).importFile(CSV_PATH);
    assert.equal(await productCount(), 108);
  });
});

describe('Autenticación y permisos', () => {
  it('token ausente: 401 en GET y en mutaciones', async () => {
    assertSafeError(await http().get('/products').expect(401));
    await http().get('/categories').expect(401);
    await http().post('/products').send(NEW).expect(401);
    await http().get('/products/1/delete').expect(401);
  });

  it('token inválido o manipulado: 401', async () => {
    await http().get('/products').set(bearer('no-es-un-jwt')).expect(401);
    const [h, , s] = manager.split('.');
    const tampered = `${h}.${b64url({ ...payloadOf(manager), role: 'admin' })}.${s}`;
    await http()
      .post('/products')
      .send({ token: tampered, ...NEW })
      .expect(401);
    const forged = signHs256(
      { sub: 1, username: 'admin@prueba.local', role: 'admin' },
      'otra-clave',
    );
    await http().get('/products/1/delete').set(bearer(forged)).expect(401);
    assert.equal(await productCount(), 109);
  });

  it('el token se acepta solo donde lo exige el contrato', async () => {
    // Mutación con el token solo en el header: 401.
    await http().post('/products').set(bearer(admin)).send(NEW).expect(401);
    // GET de eliminación con el token en el body (no en el header): 401.
    await http().get('/products/1/delete').send({ token: admin }).expect(401);
  });

  it('manager: puede consultar; recibe 403 al crear, editar y eliminar sin cambiar nada', async () => {
    const id = await productIdByUpc(IMPORTED_UPC);
    await http().get('/products').set(bearer(manager)).expect(200);
    await http().get(`/products/${id}`).set(bearer(manager)).expect(200);
    for (const res of [
      await http()
        .post('/products')
        .send({ token: manager, ...NEW }),
      await http()
        .put(`/products/${id}`)
        .send({ token: manager, ...NEW }),
      await http()
        .patch(`/products/${id}`)
        .send({ token: manager, upcDescription: 'x' }),
      await http().get(`/products/${id}/delete`).set(bearer(manager)),
      await http().delete(`/products/${id}`).send({ token: manager }),
    ]) {
      assert.equal(res.status, 403);
      assertSafeError(res);
    }
    const res = await http()
      .get(`/products/${id}`)
      .set(bearer(manager))
      .expect(200);
    assert.equal(bodyOf(res).upcDescription, 'Agua Mineral 1.5L');
    assert.equal(await productCount(), 109);
  });

  it('un rol enviado en el body no da permisos', async () => {
    await http()
      .post('/products')
      .send({ token: manager, role: 'admin', ...NEW })
      .expect(403);
  });
});

describe('Catálogo', () => {
  it('GET /categories: las 5 categorías (admin y manager)', async () => {
    const res = await http()
      .get('/categories')
      .set(bearer(manager))
      .expect(200);
    assert.deepEqual(res.body, [
      { code: 'BEB', name: null },
      { code: 'LAC', name: null },
      { code: 'LIM', name: null },
      { code: 'PAN', name: null },
      { code: 'SNK', name: null },
    ]);
    await http().get('/categories').set(bearer(admin)).expect(200);
  });

  it('GET /categories/:code/subcategories: solo las de esa categoría', async () => {
    const res = await http()
      .get('/categories/lac/subcategories')
      .set(bearer(manager))
      .expect(200);
    assert.deepEqual(
      (res.body as { code: string; categoryCode: string }[]).map((s) => [
        s.code,
        s.categoryCode,
      ]),
      [
        ['LAC-LEC', 'LAC'],
        ['LAC-QUE', 'LAC'],
        ['LAC-YOG', 'LAC'],
      ],
    );
  });

  it('categoría inexistente: 404; sin token: 401', async () => {
    const res = await http()
      .get('/categories/XXX/subcategories')
      .set(bearer(admin))
      .expect(404);
    assert.equal(messageOf(res), 'La categoría XXX no existe');
    await http().get('/categories/LAC/subcategories').expect(401);
  });
});
