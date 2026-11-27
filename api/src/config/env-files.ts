/**
 * Archivos .env que se buscan, en orden de prioridad (el primero gana).
 * Las rutas son relativas al directorio desde el que se ejecuta la API (api/):
 *  - api/.env  → configuración local específica de la API (opcional)
 *  - ../.env   → .env de la raíz, creado con `cp .env.example .env`
 */
export const ENV_FILE_PATHS = ['.env', '../.env'];
