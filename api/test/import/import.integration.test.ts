/**
 * Pruebas de integración del importador contra PostgreSQL.
 *
 * Usan una base APARTE, <base>_test (por ejemplo productos_upc_test), en el mismo
 * servidor de DATABASE_URL. Si no existe, se crea. Antes de cada prueba se
 * vacían todas las tablas. La base de desarrollo no se toca.
 *
 *   npm run test:import   (requiere PostgreSQL levantado: docker compose up -d)
 */
import { compare } from 'bcryptjs';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, before, beforeEach, describe, it } from 'node:test';
import { DataSource } from 'typeorm';
import { ENV_FILE_PATHS } from '../../src/config/env-files';
import { buildDataSourceOptions } from '../../src/database/typeorm.config';
import { FIELD_LIMITS } from '../../src/import/csv-row.validator';
import { ImportFailedError } from '../../src/import/import.errors';
import { ImportService } from '../../src/import/import.service';

const CSV_PATH = resolve(__dirname, '../../../data/productos.csv');
const HEADER =
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';
const TABLES = [
  'import_rows',
  'import_runs',
  'import_ledger',
  'products',
  'subcategories',
  'categories',
  'users',
];
const EMPTY = Object.fromEntries(TABLES.map((t) => [t, 0]));

let dataSource: DataSource;
let service: ImportService;
const tmp = mkdtempSync(join(tmpdir(), 'upc-import-test-'));

function q<T>(sql: string, params?: unknown[]): Promise<T[]> {
  return dataSource.query<T[]>(sql, params);
}

function testDatabaseUrls(): {
  adminUrl: string;
  testUrl: string;
  name: string;
} {
  for (const file of ENV_FILE_PATHS.map((p) => resolve(process.cwd(), p))) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
  const base = process.env.DATABASE_URL;
  if (!base) {
    throw new Error('DATABASE_URL no está definida (cp .env.example .env)');
  }
  const url = new URL(base);
  const name = `${url.pathname.slice(1)}_test`;
  url.pathname = `/${name}`;
  return { adminUrl: base, testUrl: url.toString(), name };
}

async function counts(): Promise<Record<string, number>> {
  const result: Record<string, number> = {};
  for (const t of TABLES) {
    const [{ n }] = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM "${t}"`,
    );
    result[t] = n;
  }
  return result;
}

function writeCsv(name: string, lines: string[]): string {
  const file = join(tmp, name);
  writeFileSync(file, [HEADER, ...lines].join('\n') + '\n', 'utf8');
  return file;
}

before(async () => {
  const { adminUrl, testUrl, name } = testDatabaseUrls();
  const admin = new DataSource({ type: 'postgres', url: adminUrl });
  await admin.initialize();
  const exists = await admin.query<unknown[]>(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [name],
  );
  if (exists.length === 0) await admin.query(`CREATE DATABASE "${name}"`);
  await admin.destroy();

  dataSource = new DataSource(buildDataSourceOptions(testUrl));
  await dataSource.initialize();
  await dataSource.runMigrations();
  service = new ImportService(dataSource);
});

after(async () => {
  await dataSource?.destroy();
});

beforeEach(async () => {
  await dataSource.query(
    `TRUNCATE ${TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
});

describe('Carga inicial de data/productos.csv', () => {
  it('carga 109 productos, 5 categorías, 17 subcategorías, 2 usuarios y las 120 filas originales', async () => {
    const s = await service.importFile(CSV_PATH);
    assert.equal(s.totalRows, 120);
    assert.deepEqual(s.rows, {
      accepted: 109,
      duplicate: 1,
      superseded: 1,
      rejected: 9,
    });
    assert.deepEqual(s.products, {
      created: 109,
      skippedAlreadyImported: 0,
      skippedExistingInCatalog: 0,
      total: 109,
    });
    assert.deepEqual(s.categories, { created: 5, total: 5 });
    assert.deepEqual(s.subcategories, { created: 17, total: 17 });
    assert.deepEqual(s.ledger, { registered: 109, total: 109 });
    assert.deepEqual(s.users, { created: 2, total: 2 });
    assert.equal(s.alreadyProcessed, false);
    assert.match(s.fileSha256, /^[0-9a-f]{64}$/);
    assert.deepEqual(await counts(), {
      import_rows: 120,
      import_runs: 1,
      import_ledger: 109,
      products: 109,
      subcategories: 17,
      categories: 5,
      users: 2,
    });
  });

  it('guarda las filas rechazadas con su texto original, línea y motivos', async () => {
    await service.importFile(CSV_PATH);
    const rejected = await q<{
      line_number: number;
      reasons: string[];
      raw_line: string;
    }>(
      `SELECT line_number, reasons, raw_line FROM import_rows
       WHERE status = 'rejected' ORDER BY line_number`,
    );
    assert.deepEqual(
      rejected.map((r) => [r.line_number, r.reasons.join('|')]),
      [
        [32, 'INVALID_UPC'],
        [39, 'INVALID_UPC'],
        [45, 'INVALID_UPC'],
        [81, 'SUBCATEGORY_CATEGORY_MISMATCH'],
        [86, 'MISSING_CATEGORY'],
        [91, 'MISSING_SUBCATEGORY'],
        [101, 'INVALID_DATE_ADDED'],
        [106, 'INVALID_DATE_ADDED'],
        [116, 'INVALID_COLUMN_COUNT'],
      ],
    );
    // Fila 118 (columna desplazada) y 115 (fecha imposible): texto original intacto.
    assert.equal(
      rejected.find((r) => r.line_number === 116)?.raw_line,
      '118,Cereal Maíz Azucarado 500g, Pack 2,930103105183,SNK,SNK-GAL,2026-03-10T15:20:00Z,2026-04-02T18:45:00Z,jlopez,jlopez',
    );
    assert.match(
      rejected.find((r) => r.line_number === 101)?.raw_line ?? '',
      /2026-02-30T10:00:00Z/,
    );
  });

  it('no crea productos de filas rechazadas (fecha imposible, sin categoría o subcategoría, relación inconsistente)', async () => {
    await service.importFile(CSV_PATH);
    const found = await q<unknown>(
      `SELECT upc_code FROM products WHERE upc_code = ANY($1)`,
      [
        [
          '911718227828',
          '451462704829',
          '814893252886',
          '166978480180',
          '489638346573',
        ],
      ],
    );
    assert.equal(found.length, 0);
    const bebLac = await q<unknown>(
      `SELECT 1 FROM products WHERE category_code = 'BEB' AND subcategory_code = 'LAC-LEC'`,
    );
    assert.equal(bebLac.length, 0);
  });

  it('registra advertencias, duplicados y reemplazos en import_rows', async () => {
    await service.importFile(CSV_PATH);
    const rows = await q<{
      line_number: number;
      status: string;
      warnings: string[];
    }>(
      `SELECT line_number, status, warnings FROM import_rows
       WHERE status IN ('duplicate', 'superseded') OR cardinality(warnings) > 0
       ORDER BY line_number`,
    );
    assert.deepEqual(
      rows.map((r) => [r.line_number, r.status, r.warnings.join('|')]),
      [
        [10, 'superseded', ''],
        [17, 'duplicate', ''],
        [49, 'accepted', 'UPC_CHECK_DIGIT'],
        [76, 'accepted', 'EMPTY_DESCRIPTION'],
        [111, 'accepted', 'UPDATED_BEFORE_ADDED'],
      ],
    );
  });

  it('elige el Id 101 para el UPC 731135748917, conserva el cero inicial y no duplica el Id 2', async () => {
    await service.importFile(CSV_PATH);
    const [jugo] = await q<{ source_id: number; upc_description: string }>(
      `SELECT source_id, upc_description FROM products WHERE upc_code = '731135748917'`,
    );
    assert.deepEqual(jugo, {
      source_id: 101,
      upc_description: 'Jugo de Naranja Natural 1L',
    });
    const zero = await q<{ upc_code: string }>(
      `SELECT upc_code FROM products WHERE source_id = 102`,
    );
    assert.deepEqual(zero, [{ upc_code: '010433218194' }]);
    const [leche] = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM products WHERE upc_code = '778100434956'`,
    );
    assert.equal(leche.n, 1);
  });

  it('crea los usuarios con hash bcrypt, sin contraseñas en texto plano', async () => {
    await service.importFile(CSV_PATH);
    const users = await q<{
      username: string;
      password_hash: string;
      role: string;
    }>(`SELECT username, password_hash, role FROM users ORDER BY username`);
    assert.deepEqual(
      users.map((u) => [u.username, u.role]),
      [
        ['admin@prueba.local', 'admin'],
        ['manager@prueba.local', 'manager'],
      ],
    );
    assert.ok(users.every((u) => u.password_hash.startsWith('$2b$10$')));
    assert.ok(await compare('Admin123!', users[0].password_hash));
    assert.ok(await compare('Manager123!', users[1].password_hash));
    assert.ok(!users.some((u) => u.password_hash.includes('123!')));
  });
});

describe('Idempotencia', () => {
  it('una segunda carga del mismo archivo no duplica nada y se distingue como ya procesada', async () => {
    await service.importFile(CSV_PATH);
    const before = await counts();
    const s = await service.importFile(CSV_PATH);
    assert.equal(s.alreadyProcessed, true);
    assert.deepEqual(s.products, {
      created: 0,
      skippedAlreadyImported: 109,
      skippedExistingInCatalog: 0,
      total: 109,
    });
    assert.deepEqual(s.categories, { created: 0, total: 5 });
    assert.deepEqual(s.subcategories, { created: 0, total: 17 });
    assert.deepEqual(s.ledger, { registered: 0, total: 109 });
    assert.deepEqual(s.users, { created: 0, total: 2 });
    assert.deepEqual(s.importRows, { registered: 0, alreadyRegistered: 120 });
    assert.deepEqual(await counts(), { ...before, import_runs: 2 });
  });

  it('una recarga no sobrescribe un producto editado (CRUD)', async () => {
    await service.importFile(CSV_PATH);
    await dataSource.query(
      `UPDATE products SET upc_description = 'Editado por CRUD', modified_by = 'admin@prueba.local'
       WHERE upc_code = '778100434956'`,
    );
    await service.importFile(CSV_PATH);
    const [p] = await q<{ upc_description: string; modified_by: string }>(
      `SELECT upc_description, modified_by FROM products WHERE upc_code = '778100434956'`,
    );
    assert.deepEqual(p, {
      upc_description: 'Editado por CRUD',
      modified_by: 'admin@prueba.local',
    });
  });

  it('un producto eliminado (CRUD) no reaparece al recargar', async () => {
    await service.importFile(CSV_PATH);
    await dataSource.query(
      `DELETE FROM products WHERE upc_code = '010433218194'`,
    );
    const s = await service.importFile(CSV_PATH);
    assert.equal(s.products.created, 0);
    assert.equal(s.products.total, 108);
    const found = await q<unknown>(
      `SELECT 1 FROM products WHERE upc_code = '010433218194'`,
    );
    assert.equal(found.length, 0);
  });

  it('un UPC creado antes desde el CRUD no se sobrescribe con los datos del CSV', async () => {
    await seedCrudProduct('778100434956', 'Creado por CRUD');
    const s = await service.importFile(CSV_PATH);
    assert.equal(s.products.created, 108);
    assert.equal(s.products.skippedExistingInCatalog, 1);
    assert.deepEqual(s.ledger, { registered: 109, total: 109 });
    const [p] = await q<{ upc_description: string }>(
      `SELECT upc_description FROM products WHERE upc_code = '778100434956'`,
    );
    assert.equal(p.upc_description, 'Creado por CRUD');
  });

  it('un producto que existía antes de la primera carga y luego se elimina no reaparece al recargar', async () => {
    // 1. El producto existe antes de la primera importación (creado por el CRUD).
    await seedCrudProduct('778100434956', 'Creado por CRUD');
    // 2. La importación no lo inserta, pero registra su UPC en el ledger.
    const first = await service.importFile(CSV_PATH);
    assert.equal(first.products.skippedExistingInCatalog, 1);
    const ledger = await q<unknown>(
      `SELECT 1 FROM import_ledger WHERE upc_code = '778100434956'`,
    );
    assert.equal(ledger.length, 1);
    // 3. Se elimina el producto.
    await dataSource.query(
      `DELETE FROM products WHERE upc_code = '778100434956'`,
    );
    // 4. Se vuelve a ejecutar la importación.
    const second = await service.importFile(CSV_PATH);
    // 5. El producto no reaparece.
    assert.equal(second.products.created, 0);
    assert.equal(second.products.skippedAlreadyImported, 109);
    assert.equal(second.products.total, 108);
    const found = await q<unknown>(
      `SELECT 1 FROM products WHERE upc_code = '778100434956'`,
    );
    assert.equal(found.length, 0);
    // La trazabilidad de las filas originales no cambia.
    const [rows] = await q<{ n: number }>(
      `SELECT count(*)::int AS n FROM import_rows`,
    );
    assert.equal(rows.n, 120);
  });
});

describe('Longitudes máximas', () => {
  it('los límites del validador coinciden con las columnas reales de PostgreSQL', async () => {
    const cols = await q<{ col: string; len: number }>(
      `SELECT table_name || '.' || column_name AS col, character_maximum_length AS len
       FROM information_schema.columns
       WHERE table_schema = 'public' AND character_maximum_length IS NOT NULL`,
    );
    const len = (col: string) => cols.find((c) => c.col === col)?.len;
    assert.equal(len('products.upc_description'), FIELD_LIMITS.upcDescription);
    assert.equal(len('products.category_code'), FIELD_LIMITS.categoryCode);
    assert.equal(len('categories.code'), FIELD_LIMITS.categoryCode);
    assert.equal(len('subcategories.code'), FIELD_LIMITS.subCategoryCode);
    assert.equal(
      len('products.subcategory_code'),
      FIELD_LIMITS.subCategoryCode,
    );
    assert.equal(len('products.added_by'), FIELD_LIMITS.auditUser);
    assert.equal(len('products.modified_by'), FIELD_LIMITS.auditUser);
  });

  it('rechaza por fila los campos demasiado largos sin abortar la carga', async () => {
    const d = '2026-01-01T00:00:00Z';
    const file = writeCsv('lengths.csv', [
      `1,Ok,012345678905,BEB,BEB-AGU,${d},${d},a,b`,
      `2,${'x'.repeat(256)},036000291452,BEB,BEB-AGU,${d},${d},a,b`,
      `3,Ok,042100005264,${'C'.repeat(21)},BEB-AGU,${d},${d},a,b`,
      `4,Ok,070847811169,BEB,${'S'.repeat(31)},${d},${d},a,b`,
      `5,Ok,049000028911,BEB,BEB-AGU,${d},${d},${'u'.repeat(101)},b`,
      // Límites exactos: se aceptan (255 emojis = 255 caracteres en PostgreSQL).
      `6,${'😀'.repeat(255)},011110856807,${'C'.repeat(20)},${'S'.repeat(30)},${d},${d},${'u'.repeat(100)},b`,
    ]);
    const s = await service.importFile(file);
    assert.deepEqual(
      s.rejected.map((r) => [r.sourceId, r.reasons.join('|')]),
      [
        ['2', 'DESCRIPTION_TOO_LONG'],
        ['3', 'CATEGORY_TOO_LONG'],
        ['4', 'SUBCATEGORY_TOO_LONG'],
        ['5', 'AUDIT_USER_TOO_LONG'],
      ],
    );
    assert.equal(s.products.created, 2);
    const [row] = await q<{ n: number }>(
      `SELECT char_length(upc_description)::int AS n FROM products WHERE source_id = 6`,
    );
    assert.equal(row.n, 255);
  });
});

describe('Archivos con errores', () => {
  it('un encabezado inválido no deja datos y registra la ejecución fallida', async () => {
    const file = join(tmp, 'bad-header.csv');
    writeFileSync(file, 'a,b,c\n1,2,3\n');
    await assert.rejects(service.importFile(file), ImportFailedError);
    assert.deepEqual(await counts(), { ...EMPTY, import_runs: 1 });
    const [run] = await q<{
      finished_at: Date | null;
      summary: { status: string };
    }>(`SELECT finished_at, summary FROM import_runs`);
    assert.equal(run.finished_at, null);
    assert.equal(run.summary.status, 'failed');
  });

  it('un fallo de base de datos a mitad de la carga revierte todo (transacción)', async () => {
    // Inyección de fallo SOLO en la base de pruebas: un trigger aborta el INSERT
    // del UPC 036000291452, cuando ya se insertaron la ejecución, las categorías
    // y las subcategorías.
    const file = writeCsv('db-failure.csv', [
      '1,Ok,012345678905,BEB,BEB-AGU,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,a,b',
      '2,Falla,036000291452,BEB,BEB-AGU,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,a,b',
    ]);
    await withFailingInsert('036000291452', () =>
      assert.rejects(service.importFile(file)),
    );
    assert.deepEqual(await counts(), { ...EMPTY, import_runs: 1 });
  });

  it('un archivo con errores no altera una carga previa exitosa', async () => {
    await service.importFile(CSV_PATH);
    const before = await counts();
    const file = writeCsv('db-failure-2.csv', [
      '2,Falla,036000291452,NEW,NEW-SUB,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,a,b',
    ]);
    await withFailingInsert('036000291452', () =>
      assert.rejects(service.importFile(file)),
    );
    assert.deepEqual(await counts(), {
      ...before,
      import_runs: before.import_runs + 1,
    });
  });

  it('un archivo inexistente falla con un error claro y sin rutas absolutas', async () => {
    await assert.rejects(
      service.importFile(join(tmp, 'no-existe.csv')),
      (e: Error) => {
        assert.ok(e instanceof ImportFailedError);
        assert.equal(e.message, 'No se encontró el archivo CSV configurado');
        return true;
      },
    );
  });
});

/** Inserta un producto (y su catálogo) como si lo hubiera creado el CRUD. */
async function seedCrudProduct(upc: string, description: string) {
  await dataSource.query(`INSERT INTO categories (code) VALUES ('LAC')`);
  await dataSource.query(
    `INSERT INTO subcategories (code, category_code) VALUES ('LAC-LEC', 'LAC')`,
  );
  await dataSource.query(
    `INSERT INTO products (upc_code, upc_description, category_code, subcategory_code,
                           date_added, updated_date, added_by, modified_by)
     VALUES ($1, $2, 'LAC', 'LAC-LEC', now(), now(), 'admin', 'admin')`,
    [upc, description],
  );
}

/**
 * Inyección de fallos para probar el rollback: crea temporalmente un trigger que
 * hace fallar el INSERT de un UPC concreto. Solo existe en la base de pruebas y
 * se elimina al terminar.
 */
async function withFailingInsert(upc: string, fn: () => Promise<unknown>) {
  if (!/^\d{12}$/.test(upc)) throw new Error('UPC de prueba inválido');
  await dataSource.query(`
    CREATE OR REPLACE FUNCTION test_fail_insert() RETURNS trigger AS $fn$
    BEGIN
      IF NEW.upc_code = '${upc}' THEN
        RAISE EXCEPTION 'fallo inyectado por la prueba';
      END IF;
      RETURN NEW;
    END $fn$ LANGUAGE plpgsql`);
  await dataSource.query(
    `CREATE TRIGGER test_fail_insert BEFORE INSERT ON products
     FOR EACH ROW EXECUTE FUNCTION test_fail_insert()`,
  );
  try {
    await fn();
  } finally {
    await dataSource.query(
      `DROP TRIGGER IF EXISTS test_fail_insert ON products`,
    );
    await dataSource.query(`DROP FUNCTION IF EXISTS test_fail_insert()`);
  }
}
