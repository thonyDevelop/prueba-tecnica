/**
 * Base de datos de pruebas compartida por las suites de integración.
 *
 * Es una base APARTE, `<base>_test` (por ejemplo productos_upc_test), en el
 * mismo servidor de DATABASE_URL. Se crea si no existe y se migra. La base de
 * desarrollo nunca se toca.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { ENV_FILE_PATHS } from '../../src/config/env-files';
import { buildDataSourceOptions } from '../../src/database/typeorm.config';

export const ALL_TABLES = [
  'import_rows',
  'import_runs',
  'import_ledger',
  'products',
  'subcategories',
  'categories',
  'users',
];

export function testDatabaseUrls(): {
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
  const name = url.pathname.slice(1).endsWith('_test')
    ? url.pathname.slice(1)
    : `${url.pathname.slice(1)}_test`;
  url.pathname = `/${name}`;
  return { adminUrl: base, testUrl: url.toString(), name };
}

/** Crea la base de pruebas si no existe, la migra y devuelve una conexión abierta. */
export async function openTestDatabase(): Promise<{
  dataSource: DataSource;
  testUrl: string;
}> {
  const { adminUrl, testUrl, name } = testDatabaseUrls();
  const admin = new DataSource({ type: 'postgres', url: adminUrl });
  await admin.initialize();
  const exists = await admin.query<unknown[]>(
    'SELECT 1 FROM pg_database WHERE datname = $1',
    [name],
  );
  if (exists.length === 0) await admin.query(`CREATE DATABASE "${name}"`);
  await admin.destroy();

  const dataSource = new DataSource(buildDataSourceOptions(testUrl));
  await dataSource.initialize();
  await dataSource.runMigrations();
  return { dataSource, testUrl };
}

export async function truncateAll(dataSource: DataSource): Promise<void> {
  await dataSource.query(
    `TRUNCATE ${ALL_TABLES.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
}
