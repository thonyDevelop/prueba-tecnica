# API: Catálogo de Productos UPC

API REST hecha con **NestJS 11 + TypeORM 0.3 + PostgreSQL 16**.

> Estado: **Etapa 3 (carga inicial del CSV)**. Todavía no hay endpoints de productos ni autenticación. El plan está en [`../ia/planes/03-plan-implementacion.md`](../ia/planes/03-plan-implementacion.md).

## Requisitos

- Node.js 22 LTS (mínimo 20.12, porque se usa `process.loadEnvFile`).
- PostgreSQL levantado con el `docker-compose.yml` de la raíz.

## Configuración

La API lee las variables de entorno de dos archivos. Si una variable aparece en los dos, gana el primero:

1. `api/.env` (opcional, para configuración local de la API)
2. `../.env` (el de la raíz)

```bash
# Desde la raíz del repositorio
cp .env.example .env
docker compose up -d
```

| Variable | Obligatoria | Valor por defecto | Descripción |
|---|---|---|---|
| `DATABASE_URL` | Sí | — | `postgresql://usuario:clave@host:puerto/base` |
| `PORT` | No | `3000` | Puerto HTTP |
| `CORS_ORIGIN` | No | `*` | `*` o una lista de orígenes separados por comas |
| `CSV_PATH` | No | `../data/productos.csv` | CSV de la carga inicial, relativo a `api/` |
| `LOAD_ENDPOINT_ENABLED` | No | `false` | `true` habilita `POST /load` |
| `NODE_ENV` | No | `development` | `development`, `production` o `test` |

Si falta una variable obligatoria o tiene un valor inválido, la API se niega a arrancar y dice qué variable está mal.

## Scripts

```bash
npm install            # instalar dependencias

npm run start:dev      # desarrollo con recarga automática (http://localhost:3000)
npm run build          # compilar a dist/
npm run start:prod     # ejecutar el build

npm run typecheck      # comprobar tipos sin compilar
npm run lint           # ESLint
npm test               # Jest (aún no hay pruebas)

npm run db:migrate     # aplicar las migraciones pendientes
npm run db:revert      # revertir la última migración
npm run db:migrations  # listar las migraciones y su estado
npm run db:migration:generate -- src/database/migrations/<Nombre>

npm run db:load       # carga inicial del CSV (idempotente)
npm run db:load -- <ruta.csv>   # carga desde otro archivo
npm run test:import   # pruebas del importador (node:test; requiere PostgreSQL)
                       # generar una migración a partir de las entidades
```

## Estructura

```
src/
├─ main.ts                    arranque, CORS y puerto
├─ app.module.ts              ConfigModule, ValidationPipe y filtro de errores globales
├─ config/                    validación de variables de entorno y rutas de los .env
├─ database/                  TypeORM: módulo, opciones compartidas, DataSource para el CLI y migraciones/
├─ common/
│  ├─ filters/                AllExceptionsFilter (formato único de error)
│  └─ utils/                  iso-date (formato YYYY-MM-DDTHH:mm:ssZ)
├─ catalog/                   category.entity, subcategory.entity
├─ products/                  product.entity
├─ users/                     user.entity, role
├─ import/                    importador: csv-reader, csv-row.validator, import-planner,
│                             import.service, import.controller (POST /load), entidades de trazabilidad
├─ cli/                       load.ts (npm run db:load)
└─ auth/                      (vacío; Etapa 4)
```

## Modelo de datos

La migración inicial es `src/database/migrations/1795810141792-InitialSchema.ts`.

```bash
npm run db:migrate      # crea las 7 tablas
npm run db:migrations   # debe mostrar [X] InitialSchema1795810141792
npm run db:revert       # elimina las 7 tablas (down)
```

| Tabla | Propósito | Restricciones principales |
|---|---|---|
| `categories` | Categorías (código del CSV) | PK `code` |
| `subcategories` | Subcategorías; cada una pertenece a una categoría | PK `code`; FK → `categories`; UNIQUE `(category_code, code)` |
| `products` | Productos | PK `id` (serial); UNIQUE `upc_code`; CHECK `upc_code ~ '^[0-9]{12}$'`; **FK compuesta** `(category_code, subcategory_code)` → `subcategories` |
| `users` | Usuarios con su rol | UNIQUE `username`; CHECK `role IN ('admin','manager')`; contraseña como hash bcrypt |
| `import_runs` | Cada ejecución de la carga | PK `id` |
| `import_rows` | Copia en crudo de todas las filas del CSV, con estado y motivos | UNIQUE `(file_sha256, line_number)`; CHECK de `status`; FK → `import_runs` |
| `import_ledger` | UPC importados alguna vez (evita reinsertar productos editados o borrados) | PK `upc_code`; sin FK a `products` a propósito |

Todas las FKs son `ON DELETE RESTRICT`. Si se cambia una entidad, se genera la migración correspondiente con `npm run db:migration:generate -- src/database/migrations/<Nombre>`. `synchronize` está siempre desactivado.

## Decisiones de la etapa 1

- **`synchronize: false`:** el esquema solo cambia mediante migraciones versionadas (DoD de HU-01).
- **Una sola configuración de TypeORM** (`database/typeorm.config.ts`), que usan tanto Nest como el CLI de migraciones.
- **Formato de error único:**

  ```json
  { "statusCode": 404, "error": "Not Found", "message": "...", "errorId": "uuid", "path": "/ruta", "timestamp": "2026-01-15T14:30:00Z" }
  ```

  No se devuelven stack traces ni SQL. El detalle queda en el log del servidor con el mismo `errorId` (decisión D-S4). Los logs registran la ruta **sin** la query string (D-S6).
- **`ValidationPipe` global** con `whitelist` y `transform`.

## Carga inicial

```bash
npm run db:migrate
npm run db:load
```

Resultado con `data/productos.csv`:
- 120 filas leídas, todas registradas en `import_rows`.
- 109 productos, 5 categorías, 17 subcategorías y 2 usuarios.
- 9 filas rechazadas con su motivo, 3 advertencias, 1 duplicada y 1 reemplazada.

La carga es **idempotente**: volver a ejecutarla no duplica nada, no pisa las ediciones hechas desde el CRUD y no vuelve a crear los productos eliminados. Si falla, se revierte completa y el comando termina con código 1.

Las reglas y la arquitectura están en [`../ia/planes/07-importador-csv.md`](../ia/planes/07-importador-csv.md).

**Usuarios de evaluación** (los del enunciado; se guardan como hash bcrypt):
- `admin@prueba.local` / `Admin123!` (admin)
- `manager@prueba.local` / `Manager123!` (manager)

**Pruebas:** Jest no corre en Windows si falta el Microsoft Visual C++ Redistributable x64. Las pruebas del importador usan el test runner nativo de Node (`npm run test:import`) y una base aparte, `productos_upc_test`, que se crea sola.
