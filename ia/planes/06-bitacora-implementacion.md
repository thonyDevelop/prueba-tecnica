# 06: Bitácora de implementación

Registro de lo que se hizo en cada etapa, de las decisiones tomadas durante la ejecución y de los cambios respecto al plan.

## Etapa 0: Repositorio

- `git init -b main`, con 3 commits según [04-secuencia-commits.md](04-secuencia-commits.md).
- **Agregado (no estaba en el plan):** `.gitattributes` con `eol=lf`. La máquina tiene `core.autocrlf=true`, y sin esto un clon en Windows convertiría el CSV, el YAML y los scripts a CRLF.
- **Corrección posterior, pedida por el usuario:** `.env` **dejó de versionarse** (commit `fix(repo)`). `.gitignore` ahora ignora `.env` y `.env.*`, salvo `.env.example`. Esto modifica la decisión D-S13 de la matriz: el PDF (§10) pide incluir `.env`, y para compensarlo el README indicará `cp .env.example .env`. `.env` sigue apareciendo en el historial (commit `045e5c3`), pero solo con los valores ficticios de `.env.example`.

## Etapa 1: Base técnica del backend

**Versiones:**
- Node 22.23.5
- NestJS 11.2 (`@nestjs/cli@11`, plantilla en modo `--strict`)
- `@nestjs/config` 4.0
- `@nestjs/typeorm` 11.0
- `typeorm` 0.3.31
- `pg` 8.23
- `class-validator` 0.14
- `class-transformer` 0.5

**Decisiones:**

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| La validación del entorno usa `class-validator` (`config/env.validation.ts`) | Joi | `class-validator` ya es dependencia para los DTOs; evita sumar una librería |
| `.env` buscado en `api/.env` y luego en `../.env` | Exigir un `api/.env` propio | Con un solo `.env` en la raíz (`cp .env.example .env`) funcionan a la vez `docker-compose` y la API |
| El CLI de migraciones carga el `.env` con `process.loadEnvFile` (nativo de Node ≥ 20.12) | Agregar `dotenv` | No suma dependencias |
| Una sola función `buildDataSourceOptions` para Nest y el CLI | Configuraciones duplicadas | Evita que la app y las migraciones se desalineen |
| `synchronize: false`; carpeta `database/migrations/` vacía | Crear tablas en esta etapa | Las tablas son de la Etapa 2 |
| `ValidationPipe` y `AllExceptionsFilter` registrados con `APP_PIPE` y `APP_FILTER` | `app.useGlobal*` en `main.ts` | También aplican cuando las pruebas levantan el `AppModule` |
| El filtro traduce los errores de PostgreSQL `23505` a 409 y `23503` a 400; todo lo demás no previsto es un 500 genérico con `errorId` | Devolver el mensaje del driver | Decisión D-S4: nada de SQL ni stack hacia el cliente |
| Los logs registran `request.path` sin la query string | `originalUrl` | Decisión D-S6: el login lleva la contraseña en la query |
| Módulos de negocio vacíos (`auth`, `users`, `catalog`, `products`, `import`) | Crear las carpetas sin módulos | La estructura del plan queda visible y cada etapa solo rellena su módulo |
| Se eliminó el "Hello World" de la plantilla (controller, service y sus specs) | Conservarlo | Ruta `GET /` sin valor; el test e2e de la plantilla dependía de ella |
| `jest --passWithNoTests` | — | Por ahora no hay pruebas (HU-E1 es un extra) |
| No se creó `config/configuration.ts` (aparecía en el plan) | Crearlo | Con `ConfigService.getOrThrow` y la clase validada basta; evita sobreingeniería |
| **No se implementó `GET /health`** | Implementarlo ahora | En el plan, `/health` pertenece a HU-E2 (Etapa 9) y no a la Etapa 1. La conexión se verificó con el arranque de TypeORM y con el CLI de migraciones |

**Verificación:**
- `typecheck`, `lint` y `build` sin errores.
- La API arranca en el puerto 3000 y `TypeOrmCoreModule` se inicializa, lo que confirma la conexión.
- `db:migrations` se conecta y crea la tabla `migrations`.
- CORS devuelve `*`.
- Un 404 sale con el formato uniforme y `errorId`.
- Una configuración inválida impide el arranque.

**Problemas encontrados:**
- **Jest no corre en esta máquina:** `Module ts-jest in the transform option was not found`. La causa es que Jest 30 resuelve los módulos con `unrs-resolver`, un binario nativo que necesita el **Microsoft Visual C++ Redistributable** (`vcruntime140.dll`), y ese paquete no está instalado en Windows (`ERR_DLOPEN_FAILED`). Es un problema del entorno, no del código. Se resuelve instalando el redistributable x64 o bajando a Jest 29. Queda pendiente de decisión del usuario; no bloquea hasta HU-E1.
- **`npm audit`:** 3 vulnerabilidades moderadas en producción (`glob` y `minimatch` dentro de `typeorm@0.3.31`). Solo se usan para resolver los globs de entidades y migraciones, que son constantes del código y no entrada de usuarios. La corrección exige `typeorm@1.x` (versión mayor), así que queda pendiente de decisión. Las otras 17 son de herramientas de desarrollo.

## Etapa 2: Modelo de datos y migración inicial

**Corrección previa (pedida por el usuario):** el 404 de las rutas inexistentes de Nest devolvía la URL completa con la query (`Cannot GET /x?password=…`). Ahora responde `No existe la ruta GET /x`, y cualquier otra aparición de la URL completa en un mensaje de error se sustituye por la ruta sin query.

**Entidades:**
- `Category`, `Subcategory` (en `catalog/`)
- `Product` (en `products/`)
- `User` y el tipo `Role` (en `users/`)
- `ImportRun`, `ImportRow`, `ImportLedger` (en `import/`)

**Migración:** `1795810141792-InitialSchema.ts`.

**Decisiones:**

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| Migración escrita a mano en SQL, partiendo del SQL que genera TypeORM | Usar el archivo generado tal cual | Orden por dependencias, FKs dentro del `CREATE TABLE` y comentarios: más fácil de revisar en la defensa |
| Comprobar que no hay desajuste con `migration:generate --dryrun` ("No changes") | Confiar en que coinciden | Garantiza que las entidades y la migración describen el mismo esquema |
| Todas las restricciones tienen nombre explícito (`pk_`, `uq_`, `fk_`, `ck_`, `ix_`) | Nombres hash de TypeORM | Errores legibles y una migración estable |
| `products` solo tiene la FK compuesta hacia `subcategories`, sin FK directa a `categories` | Agregar también una FK `category_code` → `categories` | Sería redundante: la subcategoría ya garantiza que la categoría existe. Además, en TypeORM dos relaciones que comparten columna complican los inserts |
| FKs con `ON DELETE RESTRICT` | `CASCADE` | El CRUD de categorías está fuera de alcance; borrar en cascada productos del catálogo sería peligroso |
| Rol como `varchar` con CHECK en `users` | Tabla `roles` aparte o tipo `ENUM` de Postgres | Son 2 roles fijos y su administración está fuera de alcance (§6). Un CHECK es más fácil de migrar que un `ENUM` |
| Los campos de auditoría de `products` son los del negocio: `date_added`, `updated_date`, `added_by`, `modified_by` | Agregar además `created_at` y `updated_at` de sistema | Son los campos que exige el PDF; no se agregan columnas que ninguna HU pide. Queda como posible mejora |
| `upc_description` nullable | NOT NULL | §6 solo exige UPC, categoría y subcategoría; la fila 111 del CSV no trae descripción (D-I9) |
| `source_id` nullable y sin UNIQUE | UNIQUE | El Id del CSV se repite (2 y 50); los productos creados por el CRUD no tienen `source_id` |
| `import_ledger` sin FK a `products` | FK | Tiene que sobrevivir al borrado del producto (D-I11) |

**Verificación (todo con resultado correcto):**
- `typecheck`, ESLint, Prettier y build sin errores.
- `db:migrations` pasa de `[ ]` a `[X]` después de `db:migrate`.
- `migration:generate --dryrun` responde "No changes in database schema".
- Pruebas SQL dentro de una transacción con `ROLLBACK` (no quedó ningún dato). Rechazan como corresponde:
  - una FK de categoría inexistente;
  - un UPC duplicado;
  - un UPC de 11 dígitos;
  - un UPC con la letra "O";
  - la combinación `BEB` + `LAC-LEC`;
  - una categoría nula;
  - borrar una subcategoría que tiene productos;
  - un rol inválido;
  - la misma línea importada dos veces;
  - un estado de fila inválido.

  Además, `010433218194` se guarda con el cero a la izquierda y el JOIN Categoría → SubCategoría → Producto funciona.
- `db:revert` elimina las 7 tablas y sus secuencias; volver a correr `db:migrate` deja las 7 tablas y las 17 restricciones.
- La API arranca con las entidades cargadas.

**Pendiente (sin cambios desde la Etapa 1):** Jest necesita el Visual C++ Redistributable; `npm audit` reporta 3 vulnerabilidades moderadas en las dependencias de `typeorm@0.3`.
