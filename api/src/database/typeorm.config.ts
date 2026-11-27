import { join } from 'node:path';
import { DataSourceOptions } from 'typeorm';

/**
 * Opciones de TypeORM compartidas por la aplicación Nest y el CLI de migraciones,
 * para que ambos usen exactamente la misma configuración.
 *
 * - synchronize: false → el esquema solo cambia mediante migraciones versionadas.
 * - Los globs aceptan .ts (CLI con ts-node) y .js (build en dist/).
 */
export function buildDataSourceOptions(databaseUrl: string): DataSourceOptions {
  return {
    type: 'postgres',
    url: databaseUrl,
    entities: [join(__dirname, '..', '**', '*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    migrationsTableName: 'migrations',
    synchronize: false,
    migrationsRun: false,
  };
}
