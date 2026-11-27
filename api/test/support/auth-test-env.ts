/**
 * Debe importarse ANTES que AppModule. ConfigModule.forRoot lee y valida el
 * entorno en el momento en que se importa el módulo, y las variables del
 * proceso tienen prioridad sobre el .env. Así la API de pruebas usa la base
 * <base>_test y un secreto JWT propio.
 */
import { testDatabaseUrls } from './test-database';

export const TEST_JWT_SECRET = 'secreto-de-pruebas-de-integracion';

process.env.DATABASE_URL = testDatabaseUrls().testUrl;
process.env.JWT_SECRET = TEST_JWT_SECRET;
process.env.LOAD_ENDPOINT_ENABLED = 'false';
