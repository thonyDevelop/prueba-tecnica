/**
 * DataSource para el CLI de TypeORM (scripts db:* de package.json).
 * La aplicación Nest no usa este archivo; usa DatabaseModule.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DataSource } from 'typeorm';
import { ENV_FILE_PATHS } from '../config/env-files';
import { buildDataSourceOptions } from './typeorm.config';

// Mismo orden que ConfigModule: las variables ya definidas no se sobrescriben,
// así que el primer archivo encontrado tiene prioridad.
for (const file of ENV_FILE_PATHS.map((p) => resolve(process.cwd(), p))) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error(
    'DATABASE_URL no está definida. Crea el .env con: cp .env.example .env',
  );
}

export default new DataSource(buildDataSourceOptions(databaseUrl));
