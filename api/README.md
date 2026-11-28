# API: Catálogo de Productos UPC

API REST hecha con **NestJS 11 + TypeORM 0.3 + PostgreSQL 16**. Carga el CSV del catálogo, autentica con JWT HS256 y expone el CRUD de productos y la consulta de categorías y subcategorías. La consume el Front de [`../web`](../web/README.md).

El arranque completo del proyecto (base de datos, API y Front) está en el [README principal](../README.md). Este documento profundiza en la API.

## Requisitos

- **Node.js 22 LTS** (verificado con 22.23.5). El mínimo es 20.12, porque se usa `process.loadEnvFile`.
- **PostgreSQL** levantado con el `docker-compose.yml` de la raíz (`docker compose up -d`).
- El archivo **`.env` de la raíz**, creado con `cp .env.example .env`.

## Variables de entorno

La API lee dos archivos. Si una variable aparece en los dos, gana el primero:

1. `api/.env` (opcional, para configuración local de la API);
2. `../.env` (el de la raíz).

Las variables definidas en el entorno del proceso tienen prioridad sobre ambos archivos. Por ejemplo, `PORT=3100 npm run start:prod`.

| Variable | Obligatoria | Valor por defecto | Descripción |
|---|---|---|---|
| `DATABASE_URL` | Sí | — | `postgresql://usuario:clave@host:puerto/base` |
| `JWT_SECRET` | Sí para la API (no para `db:load`) | — | Secreto HS256 del servidor. Si se usa el valor de ejemplo, la API avisa en el log |
| `PORT` | No | `3000` | Puerto HTTP |
| `CORS_ORIGIN` | No | `*` | `*` o una lista de orígenes separados por comas |
| `CSV_PATH` | No | `../data/productos.csv` | CSV de la carga inicial, relativo a `api/` |
| `LOAD_ENDPOINT_ENABLED` | No | `false` | `true` habilita `POST /load` |
| `NODE_ENV` | No | `development` | `development`, `production` o `test` |
| `JWT_EXPIRES_IN` | — | — | **Se ignora a propósito:** el enunciado exige que el token no expire |

Si falta una variable obligatoria o tiene un valor inválido, la API no arranca y dice cuál es. Si falta `JWT_SECRET`, la API no arranca, pero `db:load` sí funciona.

## Comandos

```bash
npm ci                 # instalar dependencias (respeta package-lock.json)

# Ejecución
npm run start:dev      # desarrollo con recarga automática (http://localhost:3000)
npm run build          # compilar a dist/
npm run start:prod     # ejecutar el build (node dist/main)

# Base de datos
npm run db:migrate     # aplicar las migraciones pendientes
npm run db:migrations  # listar las migraciones y su estado
npm run db:revert      # revertir la última migración
npm run db:migration:generate -- src/database/migrations/<Nombre>   # generar una migración desde las entidades
npm run db:load        # carga inicial del CSV (idempotente)
npm run db:load -- <ruta.csv>   # carga desde otro archivo

# Pruebas (node:test; ver la sección Pruebas)
npm run test:node      # todas
npm run test:import    # importador
npm run test:auth      # autenticación y roles
npm run test:products  # productos y catálogo
npm run test:health    # GET /health

# Calidad
npm run typecheck      # comprobar tipos sin compilar
npm run lint           # ESLint con --fix (corrige lo que puede)
npm run format         # Prettier --write sobre src/ y test/
```

`npm test`, `test:e2e` y `test:cov` son los scripts de Jest que trae el scaffold de NestJS. Las pruebas del proyecto **no** usan Jest (ver [Pruebas](#pruebas)).

## Arquitectura

```
src/
├─ main.ts                 arranque: CORS y puerto
├─ app.module.ts           módulos, ValidationPipe, filtro de errores y guards globales
├─ config/                 validación de las variables de entorno y rutas de los .env
├─ database/               opciones de TypeORM, DataSource del CLI y migrations/
├─ auth/                   login, configuración JWT, JwtAuthGuard y RolesGuard (globales), token-extractor
├─ users/                  entidad User, roles y UsersService (solo lectura)
├─ catalog/                entidades Category y Subcategory; GET /categories y subcategorías
├─ products/               controlador, servicio, DTOs (POST/PUT/PATCH), reglas de auditoría y respuesta
├─ import/                 importador del CSV (lector, validador, planificador, servicio), POST /load y entidades de trazabilidad
├─ health/                 GET /health: SELECT 1 con timeout por el DataSource existente (HU-E2)
├─ cli/load.ts             comando npm run db:load (no carga AuthModule)
└─ common/
   ├─ decorators/          @Public(), @Roles(), @CurrentUser()
   ├─ filters/             AllExceptionsFilter (formato único de error)
   ├─ pipes/               ParseIdPipe
   ├─ validators/          @IsIsoUtcDate
   └─ utils/               iso-date (YYYY-MM-DDTHH:mm:ssZ), upc
```

**Principios:**
- **Protegido por defecto:** los guards son globales y solo `GET /auth/login`, `POST /load` y `GET /health` están marcados con `@Public()`.
- **La base de datos es la autoridad** del usuario y del rol en cada petición.
- **El esquema solo cambia con migraciones** (`synchronize: false`). Nest y el CLI comparten una única configuración de TypeORM.
- **`ValidationPipe` global** con `whitelist` y `transform`: los campos no declarados (`id`, `role`, `token`…) se descartan.

## Modelo de datos

La migración inicial es `src/database/migrations/1795810141792-InitialSchema.ts`. Tras `npm run db:migrate`, `npm run db:migrations` debe mostrar `InitialSchema1795810141792` marcada con `[X]`.

| Tabla | Propósito | Restricciones principales |
|---|---|---|
| `categories` | Categorías (código del CSV) | PK `code` |
| `subcategories` | Subcategorías; cada una pertenece a una categoría | PK `code`; FK → `categories`; UNIQUE `(category_code, code)` |
| `products` | Productos | PK `id` (serial); UNIQUE `upc_code`; CHECK `upc_code ~ '^[0-9]{12}$'`; **FK compuesta** `(category_code, subcategory_code)` → `subcategories` |
| `users` | Usuarios con su rol | UNIQUE `username`; CHECK `role IN ('admin','manager')`; contraseña como hash bcrypt |
| `import_runs` | Cada ejecución de la carga | PK `id` |
| `import_rows` | Copia en crudo de todas las filas del CSV, con estado y motivos | UNIQUE `(file_sha256, line_number)`; CHECK de `status`; FK → `import_runs` |
| `import_ledger` | UPC importados alguna vez (evita reinsertar productos editados o borrados) | PK `upc_code`; sin FK a `products`, a propósito |

Todas las FKs son `ON DELETE RESTRICT`. El UPC se guarda como `VARCHAR(12)`, no como número, para conservar los ceros a la izquierda (decisión D-U1).

## Carga inicial

```bash
npm run db:migrate
npm run db:load
```

Resultado con `data/productos.csv`:
- 120 filas leídas, todas registradas en `import_rows`;
- 109 productos, 5 categorías, 17 subcategorías y 2 usuarios;
- 9 filas rechazadas con su motivo, 3 advertencias, 1 duplicada y 1 reemplazada.

La carga es **idempotente**: volver a ejecutarla no duplica nada, no pisa las ediciones hechas desde el CRUD y no vuelve a crear los productos eliminados. Corre en una sola transacción; si falla, se revierte completa y el comando termina con código 1.

`POST /load` hace lo mismo como endpoint público, pero solo si `LOAD_ENDPOINT_ENABLED=true`; si no, responde 404.

Las reglas están en [`../ia/planes/07-importador-csv.md`](../ia/planes/07-importador-csv.md).

## Autenticación y autorización

### Usuarios y roles

La carga crea las dos cuentas ficticias de evaluación que publica el enunciado (§7). Se guardan como hash bcrypt y la carga nunca las imprime.

| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` | Consultar, crear, editar y eliminar productos |
| `manager@prueba.local` | `Manager123!` | `manager` | Solo consultar (GET). Crear, editar o eliminar responde **403** |

### Login

```bash
curl -G http://localhost:3000/auth/login \
  --data-urlencode "username=admin@prueba.local" \
  --data-urlencode "password=Admin123!"
# {"accessToken":"eyJhbGciOiJIUzI1NiIs..."}
```

| Caso | Respuesta |
|---|---|
| Credenciales válidas | 200 `{ accessToken }` |
| Usuario inexistente | 401 `"El usuario no existe"` |
| Contraseña incorrecta | 401 `"Contraseña incorrecta"` |
| Falta `username` o `password` | 400 |

### Token

- **Formato:** JWT **HS256** con `{ sub, username, role, iat }`, **sin `exp`** (el enunciado exige que no expire). Se firma y se valida **solo** con el `JWT_SECRET` del servidor; el header `X-Jwt-Secret` se ignora (D-S1).
- **Dónde enviarlo**, de forma estricta según el método:
  - **GET:** `Authorization: Bearer <token>`;
  - **POST, PUT, PATCH y DELETE:** campo `token` del body JSON.

  En una mutación no se acepta el header, ni en un GET el body.
- **Validación en cada petición:**
  1. `JwtAuthGuard` verifica la firma (solo HS256) y carga el usuario por `sub`. El `username` y el `role` del token deben coincidir con la base de datos; si no, responde 401.
  2. `RolesGuard` aplica `@Roles('admin')` en las mutaciones; si el rol no está permitido, responde 403.
- **Revocación:** como el token no expira, la comprobación contra la base es la única forma de revocarlo: borrar el usuario o cambiar su rol invalida sus tokens.

Riesgos y mitigaciones: [`../ia/planes/08-autenticacion.md`](../ia/planes/08-autenticacion.md).

## Endpoints

| Método | Ruta | Token | Rol | Éxito | Errores |
|---|---|---|---|---|---|
| GET | `/auth/login?username=&password=` | — | — | 200 `{ accessToken }` | 400, 401 |
| GET | `/products` | Bearer | admin, manager | 200: todos, ordenados por id | 401 |
| GET | `/products/:id` | Bearer | admin, manager | 200 producto | 400 (id inválido), 401, 404 |
| POST | `/products` | `body.token` | admin | 201 producto | 400, 401, 403, 409 |
| PUT | `/products/:id` | `body.token` | admin | 200: reemplazo completo | 400, 401, 403, 404, 409 |
| PATCH | `/products/:id` | `body.token` | admin | 200: actualización parcial | 400, 401, 403, 404, 409 |
| GET | `/products/:id/delete` | Bearer | admin | 200 `{ deleted: true, id }` | 400, 401, 403, 404 |
| DELETE | `/products/:id` | `body.token` | admin | 200 `{ deleted: true, id }` | 400, 401, 403, 404 |
| GET | `/categories` | Bearer | admin, manager | 200 `[{ code, name }]` | 401 |
| GET | `/categories/:categoryCode/subcategories` | Bearer | admin, manager | 200 `[{ code, categoryCode, name }]` | 401, 404 |
| POST | `/load` | — | — | 200 resumen de la carga | 404 si está desactivado |
| GET | `/health` | — | — | 200 database up | 503 database down |

`GET /products/:id/delete` es el endpoint que exige el enunciado y el que usa el Front. `DELETE /products/:id` es una alternativa REST. No hay paginación, filtros ni búsqueda: el enunciado no los define.

### Salud (HU-E2)

`GET /health` es público y comprueba PostgreSQL con `SELECT 1` sobre el `DataSource` de TypeORM de la aplicación (no abre otra conexión).

- **Timeout:** 3 s (`HEALTH_DB_TIMEOUT_MS`). Si vence, responde 503 aunque la consulta siga pendiente en el pool; la configuración del pool no se cambió para este endpoint.
- **Formato:** compatible con `@nestjs/terminus`, implementado sin esa dependencia.
- **503:** se fija en la respuesta, no con una excepción, para que `AllExceptionsFilter` no reemplace el formato.
- **Sin fugas:** el mensaje público es genérico (`"La base de datos no está disponible"`). El log registra el mensaje del error (sin stack) con las credenciales de cualquier URL ocultas.

```json
// 200
{ "status": "ok", "info": { "database": { "status": "up" } }, "error": {}, "details": { "database": { "status": "up" } } }
// 503
{ "status": "error", "info": {}, "error": { "database": { "status": "down", "message": "La base de datos no está disponible" } }, "details": { "database": { "status": "down", "message": "La base de datos no está disponible" } } }
```

### Reglas de productos

| Regla | Resultado |
|---|---|
| `upcCode`, `categoryCode` y `subCategoryCode` obligatorios | 400 con un mensaje por campo (`"upcCode es obligatorio"`) |
| UPC: texto de exactamente 12 dígitos | 400 |
| UPC único | 409 `"El UPC … ya existe"` |
| Categoría y subcategoría existentes, y la subcategoría de esa categoría | 400 (`"La subcategoría … no pertenece a la categoría …"`) |
| Longitudes: descripción 255, categoría 20, subcategoría 30, usuarios 100 | 400 |
| Fechas `YYYY-MM-DDTHH:mm:ssZ` válidas (rechaza `2026-02-30`) | 400 |
| `addedBy` y `modifiedBy` | Siempre el usuario autenticado; otro valor responde 400 |
| Al editar, `dateAdded` y `addedBy` | No cambian; otro valor responde 400. Reenviar el guardado está permitido |
| `dateAdded` y `updatedDate` ausentes | Se usa la hora del servidor |

Ejemplo de alta:

```bash
curl -X POST http://localhost:3000/products -H "Content-Type: application/json" -d '{
  "token": "<accessToken del admin>",
  "upcCode": "036000291452", "upcDescription": "Producto nuevo",
  "categoryCode": "LAC", "subCategoryCode": "LAC-LEC",
  "dateAdded": "2026-01-15T14:30:00Z", "updatedDate": "2026-01-15T14:30:00Z"
}'
```

### Formato de error

```json
{ "statusCode": 404, "error": "Not Found", "message": "Producto 999 no existe", "errorId": "uuid", "path": "/products/999", "timestamp": "2026-01-15T14:30:00Z" }
```

- **Lo que no se devuelve:** stack traces ni SQL. El detalle queda en el log del servidor con el mismo `errorId` (D-S4).
- **Lo que no se registra:** la query string, para no escribir en el log las credenciales del login (D-S6).

Contrato completo: [`../ia/planes/09-api-productos.md`](../ia/planes/09-api-productos.md).

## Pruebas

Las pruebas usan el test runner nativo de Node (`node:test`) con `ts-node`. Jest no corre en el equipo donde se desarrolló, porque falta el Microsoft Visual C++ Redistributable x64.

| Archivo | Tipo | Pruebas | Necesita PostgreSQL |
|---|---|---|---|
| `test/import/import-planner.test.ts` | Unitarias: validación y planificación de la carga | 26 | No |
| `test/auth/auth.unit.test.ts` | Unitarias: extracción del token, RolesGuard, login, configuración JWT | 14 | No |
| `test/products/products.unit.test.ts` | Unitarias: auditoría, ParseIdPipe, DTOs | 16 | No |
| `test/import/import.integration.test.ts` | Integración: carga real del CSV, idempotencia, ledger, rollback | 17 | Sí |
| `test/auth/auth.integration.test.ts` | Integración HTTP: login, tokens manipulados, 401/403 | 23 | Sí |
| `test/products/products.integration.test.ts` | Integración HTTP: CRUD, validaciones, permisos | 30 | Sí |
| `test/health/health.unit.test.ts` | Unitarias: up, error, timeout, 200/503, sin fugas en respuesta ni log | 7 | No |
| `test/health/health.integration.test.ts` | Integración HTTP: público, 200, formato, 503 simulado sustituyendo `DataSource.query` | 3 | Sí |

```bash
npm run test:node      # las 136
```

**Base de pruebas:**
- **Qué base usan:** las pruebas de integración trabajan sobre una base **aparte** en el mismo servidor, `<base de DATABASE_URL>_test` (por ejemplo `productos_upc_test`). Se crea y se migra sola, y las pruebas la vacían y la vuelven a cargar.
- **Base de desarrollo:** la suite de productos guarda su estado al empezar y comprueba al terminar que no cambió.
- **Requisito:** PostgreSQL levantado y el `.env` de la raíz.
- **Concurrencia:** los scripts usan `--test-concurrency=1` porque las suites comparten la base de pruebas.

## Consideraciones para ejecutar el backend

- **Orden de arranque:** `docker compose up -d` → `npm run db:migrate` → `npm run db:load` → `npm run start:dev`. Sin la carga no existen los usuarios y el login responde "El usuario no existe".
- **`JWT_SECRET`:** cámbialo fuera de la evaluación; el valor de `.env.example` es de ejemplo. Al cambiarlo, los tokens emitidos con el anterior dejan de valer.
- **CORS:** acepta cualquier origen por defecto, como pide el enunciado. Restríngelo con `CORS_ORIGIN` si hace falta.
- **Credenciales en la URL:** el login las recibe en la query porque lo exige el enunciado. Pueden quedar en el historial del navegador y en logs de proxies (riesgo documentado).
- **Contraseñas:** se guardan como hash bcrypt y no se pueden leer desde la base (D-S3), aunque el enunciado lo pida.

## Docker (opcional, HU-E2)

`Dockerfile` multietapa (Node 22 Alpine): compila con todas las dependencias y la imagen final lleva solo `dist/` y las dependencias de producción, con el usuario `node`. `.dockerignore` excluye `node_modules`, `dist`, `test`, los `.env` y los archivos de desarrollo.

Se usa desde el servicio `api` de `docker-compose.yml`, bajo el perfil `app`:

```bash
# desde la raíz del repositorio
docker compose --profile app up -d --build
docker compose ps          # api (healthy)
```

El contenedor se conecta a `db:5432` y recibe la configuración por variables de Compose; no migra ni carga datos. Detalles (puerto `API_PORT`, healthcheck, diferencias con el flujo local) en el [README raíz](../README.md#api-en-docker-opcional-hu-e2).

`typescript` aparece en las dependencias de producción de la imagen porque TypeORM declara `ts-node` como dependencia par; no se usa en ejecución.
