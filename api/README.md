# API: Catálogo de Productos UPC

API REST hecha con **NestJS 11 + TypeORM 0.3 + PostgreSQL 16**.

> Estado: **Etapa 1 (base técnica)**. Todavía no hay endpoints de negocio. El plan está en [`../ia/planes/03-plan-implementacion.md`](../ia/planes/03-plan-implementacion.md).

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
├─ auth/  users/  catalog/  products/  import/
│                             módulos de negocio (vacíos; se implementan en las etapas 2 a 5)
```

## Decisiones de la etapa 1

- **`synchronize: false`:** el esquema solo cambia mediante migraciones versionadas (DoD de HU-01).
- **Una sola configuración de TypeORM** (`database/typeorm.config.ts`), que usan tanto Nest como el CLI de migraciones.
- **Formato de error único:**

  ```json
  { "statusCode": 404, "error": "Not Found", "message": "...", "errorId": "uuid", "path": "/ruta", "timestamp": "2026-01-15T14:30:00Z" }
  ```

  No se devuelven stack traces ni SQL. El detalle queda en el log del servidor con el mismo `errorId` (decisión D-S4). Los logs registran la ruta **sin** la query string (D-S6).
- **`ValidationPipe` global** con `whitelist` y `transform`.
