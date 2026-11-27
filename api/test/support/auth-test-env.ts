/**
 * Debe importarse ANTES que AppModule. ConfigModule.forRoot lee y valida el
 * entorno en el momento en que se importa el módulo, y las variables del
 * proceso tienen prioridad sobre el .env. Así la API de pruebas usa la base
 * <base>_test y un secreto JWT propio.
 */
import { testDatabaseUrls } from './test-database';

export const TEST_JWT_SECRET = 'secreto-de-pruebas-de-integracion';

const urls = testDatabaseUrls();

/**
 * URL original (base de desarrollo), capturada ANTES de reemplazar
 * DATABASE_URL. Las pruebas la usan solo para comprobar que la base de
 * desarrollo no cambia.
 */
export const DEV_DATABASE_URL = urls.adminUrl;

if (new URL(DEV_DATABASE_URL).pathname === new URL(urls.testUrl).pathname) {
  throw new Error(
    'DATABASE_URL ya apunta a la base de pruebas; no se puede distinguir la base de desarrollo',
  );
}

process.env.DATABASE_URL = urls.testUrl;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.LOAD_ENDPOINT_ENABLED = 'false';
