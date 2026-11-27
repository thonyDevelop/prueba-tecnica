# API: Catálogo de Productos UPC

API REST hecha con **NestJS 11 + TypeORM 0.3 + PostgreSQL 16**.

> Estado: **Etapa 2 (modelo de datos y migración inicial)**. Todavía no hay endpoints de negocio. El plan está en [`../ia/planes/03-plan-implementacion.md`](../ia/planes/03-plan-implementacion.md).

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
├─ import/                    import-run, import-row, import-ledger (entidades)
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
