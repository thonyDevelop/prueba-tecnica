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

## Etapa 3: Importador CSV y datos iniciales

El detalle técnico está en [07-importador-csv.md](07-importador-csv.md).

**Dependencias nuevas:**
- `csv-parse@5.6`: el parser CSV previsto en D-I2.
- `bcryptjs@3.0`: implementa bcrypt en JavaScript puro y genera hashes `$2b$` compatibles con el paquete `bcrypt` nativo. Se eligió en lugar de `bcrypt` porque ese paquete trae un binario nativo que, igual que Jest 30, depende del Visual C++ Redistributable que falta en esta máquina. El algoritmo (D-S3) no cambia.

**Decisiones de implementación:**

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| `csv-parse` con `relax_column_count: true` y la cantidad de columnas validada por fila | `relax_column_count: false`, como se planteaba en D-I2 | Con `false`, una sola fila mal formada (la 118) abortaría el archivo entero y se perderían las otras 119. Con `true`, la fila igual se rechaza con `INVALID_COLUMN_COUNT` y queda registrada. El resultado es el que buscaba D-I2 |
| Lector, validador y planificador como funciones puras; la base de datos solo en `ImportService` | Todo dentro del servicio | Permite probar las reglas sin base de datos y deja una arquitectura más fácil de defender |
| Toda la carga en una sola transacción, con `pg_advisory_xact_lock` | Varias transacciones | Una carga fallida no deja nada a medias, y dos cargas simultáneas no compiten |
| La ejecución fallida se registra en una transacción aparte (`finished_at` NULL, `summary.status = 'failed'`) | No registrarla | Trazabilidad sin datos de negocio inconsistentes. Si el archivo no existe, no hay SHA-256 y no se registra |
| ~~`import_ledger` registra solo los UPC que la carga insertó~~ | — | **Reemplazada en la corrección de cierre:** ahora se registran todos los UPC válidos procesados |
| `alreadyProcessed` = ya existe una ejecución **terminada** con el mismo SHA-256 | Bloquear la recarga | El prompt pide distinguir las recargas, no impedirlas. La recarga es inocua |
| `POST /load` implementado, desactivado por defecto (`LOAD_ENDPOINT_ENABLED=false` responde 404). Usa siempre `CSV_PATH`: no acepta rutas en la petición | Dejarlo para la Etapa 4 | Ya estaba previsto en el plan (commit 13) y no depende de la autenticación. **En la Etapa 4, el guard JWT global tendrá que marcarlo como público** |
| `CSV_PATH` (por defecto `../data/productos.csv`) y `LOAD_ENDPOINT_ENABLED` agregadas a la validación del entorno, con valores por defecto | Agregarlas a `.env.example` | `.env.example` es un archivo original y no se modifica. Los valores por defecto bastan |
| Pruebas con `node:test` (`npm run test:import`) | Jest | Jest no corre en esta máquina; `node:test` viene con Node y no requiere dependencias. Las pruebas de integración usan una base aparte, `productos_upc_test` |
| Commits 10 y 11 del plan unidos en uno solo (servicio y usuarios) | Separarlos | Los usuarios se crean dentro de la misma transacción y el mismo resumen; separarlos exigía una versión intermedia artificial del servicio |

**Problemas encontrados y resueltos:**
1. **`RETURNING` omitido sin aviso:** `insert().returning(['upc_code'])` (el nombre de la columna dentro de un arreglo) hace que TypeORM 0.3 **no genere** el `RETURNING`. En la primera carga, el resumen dijo "0 creados" y `import_ledger` quedó vacío, aunque los 109 productos sí se insertaron. Se diagnosticó con el SQL generado y se corrigió usando `.returning('upc_code')`. Como en desarrollo todavía no había datos del CRUD, la base se reinició con `db:revert` y `db:migrate`. Las pruebas de integración ahora comprueban `import_ledger = 109`.
2. **CRLF:** `csv-parse` deja el `\r` en el texto crudo de archivos con fin de línea CRLF. Lo detectó una prueba unitaria y se corrigió el recorte. El CSV original usa LF y no se veía afectado.
3. **El Node activo cambió durante la sesión:** al inicio de la Etapa 1, nvm apuntaba a v22.23.5; durante esta etapa pasó a v26.13.1, por un cambio externo a la sesión. Las verificaciones finales (build, 37 pruebas, `db:load`, `POST /load`) se repitieron con Node 22.23.5, poniendo su ruta en el `PATH` solo para esos comandos.
4. **Error propio:** al revisar la versión de Node, el comando `npm exec -- node -v` descargó el paquete `node@27.0.0-alpha` en la caché de npx del usuario. No afecta al proyecto (`package.json` y `package-lock.json` no lo incluyen), pero fue un efecto no deseado.

**Pendiente:**
- Jest (Visual C++ Redistributable).
- `npm audit` de `typeorm@0.3`.
- ~~Longitudes máximas~~ y ~~ledger de productos que ya existían por el CRUD~~: resueltos en la corrección de cierre (ver abajo).

### Corrección de cierre de la Etapa 3 (pedida por el usuario)

**1. El ledger no cubría los productos que ya existían.** Antes, `import_ledger` registraba solo los UPC que la carga **insertaba**. Si un producto ya existía (creado desde el CRUD), la carga lo omitía sin registrarlo en el ledger. Al borrarlo, una recarga **lo volvía a crear** con los datos del CSV.
- **Corrección:** se registran en el ledger **todos** los UPC válidos del archivo (los ganadores de cada grupo de UPC, con estado `accepted`), se hayan insertado o no.
- **Sin cambio de esquema.** `import_rows` no se modifica.
- El resumen agrega `ledger: { registered, total }`.
- La prueba nueva sigue el escenario pedido: producto previo → carga → el UPC queda en el ledger → borrado → recarga → el producto no reaparece. Antes de dejarla, se comprobó que **falla con el código anterior** (el ledger tenía 0 filas para ese UPC) y pasa con el corregido.
- **Base de desarrollo:** no se reinició ni se borraron datos. Ya tenía los 109 UPC válidos en el ledger, porque todos se habían insertado, así que la recarga registró 0 nuevos.

**2. Longitudes máximas.** Una descripción, un código o un usuario de auditoría que superara el largo de su columna hacía fallar el INSERT y revertía **toda** la carga.
- **Ahora se rechaza solo esa fila,** con `DESCRIPTION_TOO_LONG` (255), `CATEGORY_TOO_LONG` (20), `SUBCATEGORY_TOO_LONG` (30) o `AUDIT_USER_TOO_LONG` (100).
- El largo se cuenta en puntos de código, como lo hace PostgreSQL: un emoji cuenta 1, no 2 como en UTF-16.
- Un Id que no cabe en INTEGER (> 2 147 483 647) ahora guarda `source_id` NULL, con la misma regla que un Id no numérico. Antes también hacía fallar la carga entera.
- Una prueba de integración compara `FIELD_LIMITS` con `information_schema` para detectar si el validador y el esquema se desalinean.

**3. Ajuste en las pruebas de rollback.** Las dos pruebas que forzaban un error de base de datos con una descripción de 300 caracteres dejaron de servir, porque esa fila ahora se rechaza en el validador. Pasaron a usar **inyección de fallos**: un trigger temporal, creado solo en `productos_upc_test` y eliminado en un `finally`, que aborta el INSERT de un UPC concreto. Se verificó que el trigger no existe en la base de desarrollo.

**Verificación:** typecheck, ESLint, Prettier y build sin errores. **43 de 43** pruebas pasan con Node 22.23.5 (26 unitarias y 17 de integración). `migration:generate --dryrun` responde "No changes".

**Pendientes que siguen abiertos:** Jest (Visual C++ Redistributable), `npm audit` de typeorm 0.3, comando para restablecer contraseñas, `POST /load` como ruta pública en la Etapa 4, y la versión de Node activa en nvm.

## Etapa 4: Autenticación y autorización

El detalle técnico está en [08-autenticacion.md](08-autenticacion.md).

**Dependencia nueva:** `@nestjs/jwt@11.0.2` (usa `jsonwebtoken`, JavaScript puro). Estaba prevista en el plan.

**Decisiones de implementación:**

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| Guard JWT y RolesGuard **globales** (APP_GUARD) con `@Public()` para las excepciones | Poner un guard en cada controlador | Toda ruta queda protegida por defecto; olvidar un decorador no deja una ruta abierta |
| En cada petición se carga el usuario por `sub` y se exige que `username` y `role` coincidan con la base | Confiar solo en la firma | El backend es la autoridad. Como el token no expira, es la única forma de revocarlo |
| `JWT_EXPIRES_IN` de `.env.example` (`1h`) se **ignora** | Respetarla | El PDF exige que el token no expire. `.env.example` es un archivo original y no se modifica |
| La extracción del token es estricta según el método (Bearer en GET; `body.token` en POST/PUT/PATCH/DELETE) | Aceptar las dos ubicaciones siempre | Es lo que exige el contrato (D-S10) |
| JWT_SECRET se exige al construir `JwtModule` y no en la validación general del entorno | Validarla en `env.validation.ts` | Así el CLI `db:load` (con `LoadCliModule`, sin `AuthModule`) funciona aunque falte el secreto. Verificado con `JWT_SECRET=` |
| Aviso en el log si `JWT_SECRET` es el valor de ejemplo | Impedir el arranque | El valor de ejemplo es el que usará el evaluador |
| Las rutas protegidas se prueban con un controlador sonda solo en `test/` | Crear un endpoint `/auth/me` | No agrega endpoints fuera del contrato ni adelanta el CRUD |
| La prueba de integración fija el entorno de pruebas en `test/support/auth-test-env.ts`, que se importa antes que `AppModule` | `import()` dinámico | Con `module: nodenext`, el `import()` relativo no resolvía. `ConfigModule.forRoot` lee el entorno en el momento en que se importa el módulo |
| `username` se compara de forma exacta (distingue mayúsculas) | Normalizarlo | El PDF no lo define; no se inventa una regla |

**Verificación:**
- **Manual, contra la base de desarrollo**, con sus usuarios existentes y sin modificarlos:
  - login del admin y del manager: 200;
  - contraseña incorrecta y usuario inexistente: 401 con su mensaje;
  - sin `password`: 400;
  - `X-Jwt-Secret: atacante` no tuvo efecto;
  - el log no contiene contraseñas.
- **`POST /load` desactivado:** 404, no 401, porque es público.
- **`JWT_SECRET` vacía:** la API no arranca y da un mensaje claro; `db:load` funciona.
- **Automática:** 80 de 80 pruebas pasan (43 del importador y 37 de autenticación). typecheck, ESLint, Prettier y build sin errores.

**Pendientes:**
- Jest (Visual C++ Redistributable).
- `npm audit` de typeorm 0.3.
- Comando para restablecer contraseñas.
- No hay límite de intentos de login (fuera del alcance).
- Qué versión de Node dejar activa en nvm (el proyecto usa 22.23.5).

## Etapa 5: API de productos y catálogo

El detalle técnico está en [09-api-productos.md](09-api-productos.md).

**Comparación con el contrato del PDF (§9, HU-02 y HU-04):** se implementan las 7 rutas exigidas, con sus métodos (incluido el GET de eliminación). Además se agregó `DELETE /products/:id`, que ya estaba aprobado en D-E1 y que §9 permite ("Puedes agregar los que consideres necesarios"). No se implementaron paginación, filtros, búsqueda ni orden configurable, porque el PDF no los define (D-E7).

**Sin dependencias nuevas. Sin cambios de esquema ni migraciones.**

**Decisiones de implementación:**

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| `addedBy`/`modifiedBy` = usuario autenticado; 400 si el body trae otro | Aceptarlos tal cual, como decía D-S11 originalmente | La instrucción de la etapa prohíbe suplantar a otro usuario. Se mantiene el contrato del formulario: reenviar los mismos valores está permitido |
| `dateAdded`/`addedBy` inmutables al editar (400 si cambian) | Sobrescribirlos sin avisar | Integridad de la auditoría con un error explícito |
| Fechas aceptadas del body | Ignorarlas siempre | HU-02 #7 exige guardarlas "tal como el usuario las ve". El riesgo está documentado |
| Errores de clasificación (categoría o subcategoría inexistente, o de otra categoría) → 400 | 404 o 422 | Es un error de los datos enviados; mantiene la coherencia con HU-02 #4 (400) |
| `ValidationPipe` con `stopAtFirstError` | Varios mensajes por campo | Un mensaje claro por campo (HU-02 #4). Afecta también al login: `"password es obligatorio"` |
| `ParseIdPipe`: 400 si no es entero positivo; 404 si excede INTEGER | `ParseIntPipe` | Con `ParseIntPipe`, un id como `99999999999` llegaba a PostgreSQL y provocaba un error 22003 (500) |
| Los límites del DTO reutilizan `FIELD_LIMITS` de `import/csv-row.validator.ts` | Moverlos a `common/` | La etapa prohíbe tocar el importador. Están validados contra `information_schema` |
| Una escritura por operación, sin transacción explícita | Transacciones en todas las operaciones | No hay varias escrituras relacionadas; la integridad la garantizan las restricciones de PostgreSQL |
| PUT con descripción ausente → NULL; PATCH con descripción ausente → sin cambio | — | Semántica estándar de reemplazo y de actualización parcial (D-E2) |
| Código de categoría en la URL normalizado (`/categories/lac/subcategories`) | Distinguir mayúsculas | Es la misma normalización que en la carga y en el DTO |

**Verificación:**
- Pruebas manuales con `curl` **contra `productos_upc_test`** para no escribir en la base de desarrollo. El catálogo y los GET también se probaron contra la base de desarrollo, que son solo lecturas.
- 126 de 126 pruebas pasan, dos veces seguidas (43 del importador, 37 de autenticación y 46 de productos). typecheck, ESLint, Prettier y build sin errores.
- La base de desarrollo sigue igual: 109 productos, 109 UPC en el ledger, 120 filas registradas, 2 usuarios y 0 productos creados por la API.

**Problemas encontrados:**
1. **Error en la prueba que protege la base de desarrollo.** `auth-test-env.ts` reemplazaba `DATABASE_URL` por la base de pruebas antes de que la prueba leyera la URL "de desarrollo", así que la comprobación comparaba la base de pruebas consigo misma. Solo fallaba cuando el estado de esa base cambiaba entre el principio y el final. Se notó porque la suite completa fallaba siempre y la suite de productos sola, a veces. La base de desarrollo nunca se tocó: todas las conexiones iban a `productos_upc_test`. **Corrección:** `auth-test-env` captura la URL original en `DEV_DATABASE_URL` antes de reemplazarla, rechaza el caso en que ya apunte a `_test`, y la prueba verifica `current_database()`.
2. **Mensaje del commit de pruebas.** El commit `39b6626` dice "Unitarias (17) / Integración (29)"; el conteo correcto es 16 y 30. No se reescribió el historial.
3. Para una prueba manual hubo que cargar el CSV en la base de pruebas con `DATABASE_URL=…_test npm run db:load`, porque estaba vacía tras la suite del importador.

**Pendientes:**
- Jest (Visual C++ Redistributable).
- `npm audit` de typeorm 0.3.
- Comando para restablecer contraseñas.
- No hay límite de intentos de login.
- Versión de Node activa en nvm.

## Etapa 6: Front, autenticación y estructura

El detalle técnico está en [10-frontend.md](10-frontend.md).

**Antes de implementar** se revisaron el PDF (§7, §9, HU-02 a HU-04), la matriz, las bitácoras y los controladores y DTOs reales de la API. Los contratos se confirmaron con `curl` contra la API en ejecución: login (200, 401 con sus dos mensajes, 400), payload `{ sub, username, role, iat }` sin `exp`, `GET /products` (109), `GET /categories` (5, `name: null`), subcategorías por categoría, 401 con un token inválido y CORS `*`.

**Dependencias nuevas (solo en `web/`):** las de `create-next-app` 16.4.6 (`next`, `react`, `react-dom`, ESLint, TypeScript y tipos) y `prettier` 3.10.1, igual que en la API. Ninguna librería de UI, de estado, de HTTP ni de pruebas. `npm audit`: 0 vulnerabilidades.

**Sin cambios en `api/`, en la base de datos ni en `docker-compose.yml`.**

**Decisiones de implementación** (D-F1 a D-F8 en la matriz):

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| Rol de la interfaz leído del JWT sin verificar | Endpoint `/auth/me` | No se cambia el backend; un token alterado lo rechaza la API (401) y se cierra la sesión |
| Un 401 de una petición **autenticada** cierra la sesión; el 401 del login es un error de credenciales | Tratar todo 401 igual | El login fallido no debe "cerrar" una sesión que no existe |
| `RequireAuth` es el único que redirige al login; el logout solo registra el motivo y borra el token | Redirigir también desde `signOut` | Con dos redirecciones compitiendo, la última pisaba el aviso de "sesión terminada" |
| `/products` con resumen real y espacio de la tabla | Adelantar la tabla | La tabla es de la Etapa 7 y no se permiten datos simulados |
| `/products/new` como ruta restringida sin formulario | No crearla | Permite comprobar ya la diferencia de navegación entre admin y manager (HU-04 #3, criterio 4.3) |
| `type: module` y `engines.node >= 22.18` en `web/` | Jest/Vitest | `node:test` con type stripping, sin dependencias; el aviso `MODULE_TYPELESS_PACKAGE_JSON` desaparece |
| Sin `.env.local` versionado: `web/.env.example` y valor por defecto `http://localhost:3000` | Exigir el archivo, como decía el plan | Funciona sin configurar nada y no se versionan archivos `.env` (D-S13). `web/.gitignore` se ajustó para versionar `.env.example` |
| Commits de la etapa: scaffold, cliente y sesión, login, layout, módulo de productos, pruebas y documentación | Los tres commits del plan (22 a 24) | Commits más pequeños; el layout y la estructura de productos merecían el suyo |

**Verificación:**
- `npm ci` desde cero, typecheck, ESLint, Prettier, **34 de 34** pruebas y build de producción: sin errores con Node 22.23.5 (también con 26.13.1).
- Recorrido en Chrome headless (script CDP propio, fuera del repositorio) sobre el build de producción y la API real: **32 de 32** comprobaciones (detalle en 10-frontend.md). Se revisaron capturas de escritorio y de móvil.
- Búsqueda del valor de `JWT_SECRET`, de `JWT_SECRET` y de `X-Jwt-Secret` en `web/.next/static`: 0 resultados.
- La base de desarrollo solo recibió lecturas (GET y login).

**Problemas encontrados:**
1. **Node cambió otra vez durante la sesión.** Al empezar, la shell tenía 22.23.5; al final, 26.13.1, por el cambio externo de nvm ya anotado. Las verificaciones finales del Front se repitieron con 22.23.5 en el `PATH`. La API usada en las pruebas manuales quedó corriendo con Node 26.13.1 (el primer arranque tomó el Node del `PATH` global) y no pude detenerla desde la sesión; es el mismo código de `api/dist`, sin cambios.
2. **Mi primera versión del recorrido** contaba los preflight `OPTIONS` de CORS como peticiones sin `Authorization` y dio un falso fallo. Se filtraron por método.
3. `create-next-app` dejó `@types/node` en `^20`; se subió a `^22`, la versión de Node del proyecto.
4. Un comando con varios heredocs falló por comillas antes de escribir ningún archivo; los archivos se crearon después uno por uno.

**Pendientes:**
- Etapa 7: tabla, detalle, formulario (validaciones, pre-chequeo de UPC, selects dependientes, auditoría, token en el body) y eliminación.
- README raíz (Etapa 8): pasos del Front.
- Los de etapas anteriores siguen abiertos (Jest, `npm audit` de typeorm 0.3, restablecer contraseñas, límite de intentos de login, versión de Node en nvm).

## Etapa 7: CRUD de productos en el Front

El detalle técnico está en [11-frontend-crud.md](11-frontend-crud.md); el estado por historia, en [05-criterios-terminado.md](05-criterios-terminado.md#estado-tras-la-etapa-7).

**Revisión inicial:** `git status` limpio sobre `66443be`. Se releyeron los DTOs, `product-audit.ts`, el servicio y los mensajes reales de la API (`"upcCode es obligatorio"`, `"El UPC … ya existe"`, `"La subcategoría … no pertenece …"`, `"No tiene permisos para realizar esta operación"`, `"Producto N no existe"`, el formato de fecha). **No se encontró ningún defecto en `api/`;** no se modificó.

**Sin dependencias nuevas.**

**Decisiones:** D-F9 a D-F15 en la matriz.

**Verificación (Node 22.23.5, comprobado con `node -v` en `api/` y `web/`):**
- `npm ci`, typecheck, ESLint (0 avisos), Prettier, **87/87** pruebas unitarias (53 nuevas) y build de producción.
- **57/57** comprobaciones en navegador sobre el build de producción y una API real conectada a `productos_upc_test` (puerto 3100). Antes de escribir se confirmó la base en `pg_stat_activity`.
- **Base de desarrollo intacta:** 109 productos y el mismo `md5` de todas las filas antes y después (`eb4150639ee0624da18fbcce598673a4`). La base de pruebas volvió a 109.
- Cada commit de código se verificó por separado (typecheck y lint con solo lo preparado, apartando el resto con `git stash --keep-index`).

**Problemas encontrados:**
1. **Node volvió a cambiar a 26.13.1** en la shell, por el cambio externo de nvm. Todos los comandos de la etapa se ejecutaron con Node 22.23.5 al frente del `PATH`, comprobándolo con `node -v`.
2. **Servidores huérfanos.** En Windows, `TaskStop` detiene la shell pero no el proceso hijo de `npm`/`npx`, así que el `next start` de la Etapa 6 (3001) y el de una prueba (3002) quedaron vivos, igual que la API de la Etapa 6 (3000, Node 26). La sesión no tiene permiso para detenerlos. Se siguió usando otro puerto y los servidores siguientes se lanzaron con `exec`, que sí se detienen. Quedan registrados en el informe de la etapa.
3. **Errores de mi script de prueba, no de la aplicación:**
   - esperaba "filas > 0" y lo cumplían las filas de relleno de la carga;
   - buscaba "Auditoría (UTC)" con `innerText`, que devuelve el texto en mayúsculas por CSS;
   - contaba los preflight `OPTIONS` de CORS como eliminaciones.
4. **Prueba de 401 mal diseñada.** Cambiar el token en localStorage desde la misma pestaña no notifica a la app, así que la "eliminación con token inválido" usó el token válido y **borró un producto de prueba en `productos_upc_test`** (`000000000555`, creado por el propio script). Se rehízo: el 403 y el 401 se prueban simulando la respuesta de la API con CDP. La base de desarrollo no se vio afectada.
5. El detalle dejaba una tercera columna vacía en escritorio; se fijó a dos columnas.

**Pendientes y limitaciones:** L1 a L6 en 11-frontend-crud.md, y además:
- criterio 2.14 parcial (no se forzó un 5xx real);
- README raíz (Etapa 8);
- `/health` (extra);
- Jest (se usa `node:test`);
- procesos huérfanos en los puertos 3000, 3001 y 3002.

## Etapa 8: README y documentación del proyecto

> **Sección reconstruida retrospectivamente** al cierre (Etapa 10.1), solo a partir de los commits `3820f73` y `ab48637` y de la documentación que dejaron. **El prompt original de esta etapa no pudo recuperarse**, por eso no hay archivo de la Etapa 8 en `ia/prompts/`. No se registran comandos ni resultados de pruebas porque no hay evidencia de ellos en esos commits.

**Commit `3820f73`** (`docs: reescribir el README principal con arranque, configuración y endpoints`), solo `README.md`:
- Secciones nuevas: qué incluye, arquitectura y estructura, tecnologías, requisitos previos, puesta en marcha rápida, variables de entorno (API y Front), base de datos (Compose, migraciones, carga y Adminer), ejecución de la API y el Front, usuarios y permisos, autenticación, endpoints, pruebas, compilación para producción y **supuestos y decisiones**.
- Según el mensaje del commit, sin contraseñas ni secretos: las credenciales de prueba remiten al PDF.

**Commit `ab48637`** (`docs: unificar y actualizar documentación del proyecto`), `README.md`, `api/README.md` y `web/README.md`:
- `README.md`: credenciales de evaluación del enunciado, un ejemplo de login y el conteo de pruebas de la API y del Front, con enlaces al detalle de cada módulo.
- `api/README.md`: se quitan referencias obsoletas ("Falta el Front", "npm test: aún no hay pruebas") y la estructura duplicada. Se documentan la arquitectura actual, la autenticación y autorización, los roles, los endpoints con sus errores, las reglas de productos, las pruebas por archivo y las consideraciones de ejecución.
- `web/README.md`: arquitectura, autenticación y sesión, permisos, CRUD, validaciones, pruebas (unitarias y en navegador) y compilación. Se quita la contraseña de la base del ejemplo con la base de pruebas.

**Estado resultante:** criterio G.6 cumplido; G.4 parcial, porque no se verificó el arranque desde un clon limpio (ver [05-criterios-terminado.md](05-criterios-terminado.md)).

## Etapa 9: HU-E2, healthcheck de la API y PostgreSQL

Decisiones: D-H1 a D-H5 en la matriz. Estado del criterio: E2 en [05-criterios-terminado.md](05-criterios-terminado.md).

**Implementado:**
- `src/health/` (módulo, controlador y servicio): `GET /health` público con `@Public()`, `SELECT 1` por el `DataSource` existente y timeout de 3 s. 200 `ok`/`up` o 503 `error`/`down` con mensaje genérico.
- Pruebas: `test/health/` (7 unitarias, 3 de integración) y script `test:health`, incluido en `test:node`.
- `api/Dockerfile`, `api/.dockerignore` y servicio `api` (perfil `app`) en `docker-compose.yml`. `db` y Adminer sin cambios.
- **Sin dependencias nuevas**; sin cambios en el esquema, las migraciones, los datos ni `web/`.

**Verificación (Node 22.23.5):**
- typecheck, ESLint, Prettier (archivos `.ts`) y build sin errores.
- **136/136** pruebas (`test:node`): 126 anteriores + 10 nuevas. Integración solo contra `productos_upc_test`; la prueba lo comprueba con `current_database()`.
- `docker compose config`: sin perfil solo aparece `db`; con `--profile app`, `db` y `api`.
- `docker compose --profile app build api`: imagen de 391 MB, usuario `node`, sin `.env`.
- Contenedor temporal (`docker run --rm`, sin publicar puertos) en la red de Compose: el comando exacto del healthcheck devolvió 0, `GET /health` → 200 con el body esperado y `GET /products` sin token → 401. Solo ejecutó `SELECT 1` sobre la base de desarrollo; no la modificó.
- No se detuvo PostgreSQL ni ningún proceso del host; el servicio `api` de Compose no se levantó.

**Problemas encontrados:**
1. **`npm run test:node` desde Git Bash** cancela las suites de integración con `No metadata for "ImportRun"`: la ruta del proyecto queda como `d:\…` en minúscula y TypeORM carga dos veces las entidades. Es del entorno, no de esta etapa: desde PowerShell (`D:\…`) pasan las 136.
2. El primer log de error de `/health` mostraba la URL de conexión completa de un error simulado. Los errores reales de `pg` no incluyen la contraseña, pero se ocultan las credenciales de cualquier URL en el log y una prueba lo comprueba.
3. `typescript` queda en las dependencias de producción de la imagen porque TypeORM declara `ts-node` como dependencia par.
4. `prettier --check` sobre todo `api/` marca `test/jest-e2e.json`, un archivo del scaffold que no se tocó.

**Pendientes (requieren autorización):**
- 503 con PostgreSQL detenido de verdad.
- `docker compose --profile app up -d` y `docker compose ps` con `api (healthy)`: el puerto 3000 lo ocupa un proceso anterior del host (se puede usar `API_PORT`).
- Prompt de la etapa en `ia/prompts/` (cierre, Etapa 10).

## Etapa 10.6: Front en Docker Compose

Decisiones: D-H6 a D-H8 en la matriz. Análisis previo: Etapa 10.5 (sin cambios).

**Implementado:**
- `web/Dockerfile` (multietapa, `next start` con dependencias de producción, usuario `node`) y `web/.dockerignore` (excluye todos los `.env*`).
- Servicio `web` en `docker-compose.yml`, perfil `app`. `db`, su volumen, Adminer y `api` no cambiaron.
- Documentación: sección "Aplicación completa en Docker" del README raíz y "Docker" en `web/README.md`.
- Sin cambios en el código de la API ni del Front; sin dependencias nuevas; sin commits.

**Protección de PostgreSQL. Línea base antes de levantar:**
- `prueba-upc-db` con `StartedAt 2026-11-27T19:49:46Z`, 0 reinicios.
- 109 productos y `md5` UTC `7e1b6a2d…`.

**Verificación (API_PORT=3010, WEB_PORT=3011):**
- `docker compose config`: sin perfil, `db`; con `--profile app`, `db api web`. `NEXT_PUBLIC_API_URL` resuelto a `http://localhost:3010`.
- Imágenes construidas: `prueba-upc-web` (875 MB; sin `.env`, sin devDependencies, URL 3010 incrustada) y `prueba-upc-api`.
- `up -d --no-deps --wait api web`: `api (healthy)` y `web (healthy)`. Los últimos healthchecks salieron con código 0.
- `GET :3010/health` → 200 y `GET :3011/login` → 200.
- Chrome headless con un perfil temporal, como manager y solo lectura:
  - sin sesión, `/products` redirige al login;
  - el login lleva al listado con los datos reales y "Modo solo consulta", sin acciones de escritura;
  - el detalle carga y `/products/new` muestra "No tienes permisos";
  - **todas las llamadas fueron a `localhost:3010`**;
  - sin errores de JavaScript (solo el 404 de `favicon.ico`).
- **Después:** mismo `StartedAt`, 0 reinicios, mismo ID de contenedor, mismo volumen, 109 productos y mismo `md5`.

**Problemas encontrados:**
1. **El `--dry-run` desde Git Bash mostraba `prueba-upc-db Recreated`**, sin que `db` hubiera cambiado. El hash de configuración calculado desde Git Bash (`73bb…`) no coincidía con la etiqueta del contenedor (`a6e6…`); desde PowerShell coincidía. Se ejecutó todo Compose desde PowerShell, con `--no-deps` como segunda protección. Queda documentado como advertencia en el README (D-H8).
2. La imagen del Front pesa 875 MB por el paquete `next` y sus binarios nativos (D-H7).

**Pendientes:**
- Probar escrituras desde el Front en Docker: la API del contenedor usa `productos_upc` y requiere un entorno de pruebas aislado y autorizado.
- 503 con PostgreSQL detenido de verdad y recuperación posterior.
