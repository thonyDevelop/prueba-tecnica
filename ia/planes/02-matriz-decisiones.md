# 02: Matriz de decisiones técnicas

Columna **Tipo**:
- **Cumple**: se implementa tal como lo pide el PDF.
- **Desvía**: se aparta del PDF a propósito; se documenta en el README, en "Supuestos y decisiones".
- **Interpreta**: resuelve una ambigüedad del PDF.

## Seguridad (opción B)

| ID | Requisito original (PDF) | Decisión adoptada | Tipo | Justificación |
|---|---|---|---|---|
| D-S1 | La API firma y valida con el `JWT_SECRET` que el Front envía en `X-Jwt-Secret` (§7, HU-03 #1) | La API firma y valida **solo** con el `JWT_SECRET` de su propio entorno. El header `X-Jwt-Secret` se acepta pero **se ignora**: nunca se usa como clave | Desvía | Si el cliente elige la clave, puede firmar un token con `role: admin` y la autenticación deja de proteger algo |
| D-S2 | `JWT_SECRET` en la configuración del Front (`NEXT_PUBLIC_JWT_SECRET`) (HU-03, notas) | El Front **no** conoce el secreto ni envía `X-Jwt-Secret`. Su única variable es `NEXT_PUBLIC_API_URL`. **Implementado en la Etapa 6:** 0 coincidencias del secreto en `web/.next/static` | Desvía | Toda variable `NEXT_PUBLIC_*` termina en el JS que descarga el navegador |
| D-S3 | La contraseña debe poder leerse desde la base de datos (§7) | Se guarda con **bcrypt** (cost 10; librería `bcryptjs`, en JavaScript puro). Soporte **restablece** la contraseña, no la lee. La carga **no** sobrescribe usuarios existentes (es idempotente), así que el restablecimiento necesitará un comando propio: queda pendiente y fuera del alcance obligatorio | Desvía | Guardar en texto plano o de forma reversible expone a todos los usuarios ante cualquier fuga |
| D-S4 | La respuesta incluye el mensaje técnico completo del error (HU-02 #10) | Al cliente se le devuelve `{ statusCode, error, message, errorId, path, timestamp }`. El stack, el SQL y el detalle se escriben en el **log del servidor** junto con el mismo `errorId` | Desvía (parcial) | Soporte sigue localizando el error rápido por su `errorId` sin exponer información interna |
| D-S5 | El token no expira (§7, HU-03 DoD) | Se cumple: el token no lleva `exp`. **Actualizado en la Etapa 4:** `JWT_EXPIRES_IN` de `.env.example` (`1h`) se **ignora** a propósito, porque respetarla contradiría el PDF. Mitigación: el guard verifica en cada petición que el usuario exista y que su rol coincida con la base de datos (revocación al borrar el usuario o cambiar su rol) | Cumple | Es un requisito explícito del DoD; el riesgo se documenta en 08-autenticacion.md (R3) |
| D-S6 | Login `GET /auth/login?username=&password=` (§7, §9) | Se implementa tal cual. Las URLs de login no se registran en logs | Cumple | Es el contrato que se evaluará; la mitigación reduce la exposición |
| D-S7 | 401 que distingue "usuario no existe" de "contraseña incorrecta" (HU-03 #2) | Se cumple con mensajes distintos | Cumple | Requisito explícito; el riesgo de enumeración se documenta |
| D-S8 | CORS desde cualquier origen (HU-03, notas) | `CORS_ORIGIN=*` por defecto, configurable | Cumple | Requisito explícito; al no haber cookies, el impacto es bajo |
| D-S9 | Token en localStorage (§7, HU-03 #4) | Se cumple. No se usa `dangerouslySetInnerHTML`. **Etapa 6:** solo se guarda el token (clave `upc-catalog.accessToken`), nunca la contraseña; limitaciones documentadas en 10-frontend.md | Cumple | Requisito explícito; el riesgo de XSS se mitiga |
| D-S10 | Token en el body (campo `token`) para crear, editar y eliminar; Bearer para los GET (§7, HU-02 #9) | Se cumple. El guard lee `Authorization: Bearer` en los GET y `body.token` en POST, PUT, PATCH y DELETE. `token` se quita del DTO antes de llegar al servicio | Cumple | Respeta el contrato |
| D-S11 | Campos de auditoría enviados por el Front (HU-02 #7) | **Actualizado en la Etapa 5:** `addedBy` y `modifiedBy` son **siempre** el usuario autenticado (leído de la BD); si el body trae otro usuario, se responde 400 (no se puede registrar una operación a nombre de otro). Las fechas `dateAdded`/`updatedDate` se aceptan del body (ISO UTC estricto) o se usa la hora del servidor. Al editar, `dateAdded` y `addedBy` no cambian (400 si el body los cambia; reenviar el valor guardado está permitido) | Cumple + Interpreta | Respeta el contrato del formulario sin permitir suplantación. Riesgo que queda: el admin elige las fechas |
| D-S12 | `POST /load` sin token (HU-01, notas; §9) | Endpoint **deshabilitado por defecto**. Solo se activa con `LOAD_ENDPOINT_ENABLED=true`. El mecanismo principal es el CLI. **Etapa 4:** es una excepción `@Public()` explícita al guard JWT global (riesgo R12 en 08-autenticacion.md); el CLI no carga AuthModule y no depende de JWT_SECRET | Interpreta | El PDF lo vuelve opcional ("solo si la implementas como endpoint") |
| D-S13 | Incluir `.env` en el repo (§10) | **Actualizado (Etapa 0, por decisión del usuario):** `.env` **no** se versiona; `.gitignore` lo excluye y `.env.example` es la referencia. El README indicará `cp .env.example .env`. La API lee el `.env` de la raíz, así que basta un solo archivo | Desvía | Evita la costumbre de subir secretos al repositorio; el coste para el evaluador es un solo comando |
| D-S14 | (Etapa 4) Autoridad de permisos | Guards **globales** (protegido por defecto, excepciones con `@Public()`). El rol efectivo es el de la **base de datos**: un token cuyo `username` o `role` no coincide con la BD responde 401. Solo HS256 | Interpreta | El backend es la autoridad; un rol enviado por el cliente o un token alterado no da permisos |

## Endpoints

| ID | Requisito original | Decisión | Tipo | Justificación |
|---|---|---|---|---|
| D-E1 | `GET /products/:id/delete` "desde un enlace de la tabla" con el token en el body | Se implementa `GET /products/:id/delete`, que exige `Authorization: Bearer` (rol admin). El Front lo llama con `fetch` tras pedir confirmación, no como un `<a href>`. Además se agrega `DELETE /products/:id` con `body.token` | Interpreta (**implementado en la Etapa 5**: `GET /products/:id/delete` con Bearer y `DELETE /products/:id` con `body.token`, ambos solo admin) | Un GET no puede llevar body; un enlace plano no puede llevar headers |
| D-E2 | `PUT / PATCH /products/:id` | Se implementan ambos: PUT valida el objeto completo y PATCH es parcial (la regla de obligatorios aplica sobre el resultado final) | Cumple | — |
| D-E3 | 404 para "un Id que no existe" | `:id` es el **id surrogado** de la base de datos (serial). El Id del CSV se guarda en `source_id`, sin unicidad | Interpreta | El Id del CSV se repite (2 y 50) |
| D-E4 | UPC duplicado | La API responde **409 Conflict** con "El UPC ya existe". Además, el Front pre-valida contra el listado completo | Cumple + Interpreta | El PDF no dice qué código usar; 409 es el semántico. La base de datos garantiza la regla aunque haya carreras |
| D-E5 | Subcategoría que no pertenece a la categoría | **400** con mensaje claro. Lo garantiza también una FK compuesta en la base de datos | Cumple | Regla de §6 |
| D-E6 | (Etapa 5) Formato de los errores de validación | `ValidationPipe` con `stopAtFirstError`: un mensaje por campo (`"upcCode es obligatorio"`). Categoría o subcategoría inexistente, o de otra categoría → 400 con mensaje propio | Interpreta | HU-02 #4: "se me indica qué campo es obligatorio" |
| D-E7 | (Etapa 5) Listado, paginación y filtros | `GET /products` devuelve **todos** los productos ordenados por id; **sin** paginación, filtros ni búsqueda | Cumple | El PDF no los define; HU-02 #1 pide "todos" y HU-02 #5 usa el listado completo para el chequeo de UPC |

## UPC y modelo

| ID | Requisito original | Decisión | Tipo | Justificación |
|---|---|---|---|---|
| D-U1 | Guardar UpcCode como campo numérico (HU-01, notas) | `VARCHAR(12)` + `CHECK (upc_code ~ '^[0-9]{12}$')` + `UNIQUE` | Desvía | Un número pierde los ceros a la izquierda (`010433218194`), y un UPC es un identificador, no una cantidad. El índice UNIQUE (B-tree) asegura búsquedas rápidas |
| D-U2 | Categoría con "(nombre)" | Columna `name` nullable. No se inventan nombres | Interpreta | El CSV no trae nombres |
| D-U3 | Relaciones respetadas en la base de datos | FK `subcategories.category_code`, y FK compuesta `products(category_code, subcategory_code)` que apunta a `subcategories(category_code, code)` | Cumple | La regla "la subcategoría pertenece a la categoría" queda garantizada por PostgreSQL |
| D-U4 | Fechas UTC ISO 8601 `YYYY-MM-DDTHH:mm:ssZ` | `timestamptz` en la base de datos. La entrada se valida con una regex más la comprobación de ida y vuelta (rechaza `2026-02-30`). La salida va sin milisegundos | Cumple | — |
| D-U5 | Modelo reproducible | Migraciones de TypeORM versionadas; `synchronize: false` | Cumple | — |

## Importación

| ID | Requisito original / decisión del usuario | Decisión adoptada | Tipo | Justificación |
|---|---|---|---|---|
| D-I1 | "Cargar todas las filas tal como vienen, sin perder ningún registro" frente a las reglas de §6 | **Todas** las filas (120) se guardan en crudo en `import_rows`, con su estado (`accepted`, `duplicate`, `superseded`, `rejected`) y sus motivos. A `products` solo pasan las válidas | Interpreta | Ningún registro se pierde y el catálogo respeta las reglas de negocio |
| D-I2 | Parser real | `csv-parse` con `relax_column_count: **true**` y validación de 9 columnas por fila (`INVALID_COLUMN_COUNT`). **Ajustado en la Etapa 3:** con `false`, la fila 118 abortaba el archivo completo | Cumple | Las filas 109 y 110 son CSV válido; la 118 está mal formada y se rechaza sin perder las demás |
| D-I3 | Normalizar | `trim` en todos los campos; `toUpperCase` en CategoryCode y SubCategoryCode | Cumple | Recupera las filas 107 y 108 sin inventar datos |
| D-I4 | UPC duplicado con distinta descripción | Gana el `UpdatedDate` más reciente; el resto queda como `superseded`. Si hay empate, gana la primera aparición | Cumple | Id 101 gana sobre el Id 9 |
| D-I5 | Registros idénticos | Las copias exactas quedan como `duplicate` y no se insertan | Cumple | Id 2 |
| D-I6 | Rechazos | Motivos: `INVALID_COLUMN_COUNT`, `INVALID_UPC`, `MISSING_CATEGORY`, `MISSING_SUBCATEGORY`, `SUBCATEGORY_CATEGORY_MISMATCH`, `INVALID_DATE_ADDED`, `INVALID_UPDATED_DATE`, `MISSING_AUDIT_USER`, y, desde la corrección de cierre de la Etapa 3, `DESCRIPTION_TOO_LONG`, `CATEGORY_TOO_LONG`, `SUBCATEGORY_TOO_LONG`, `AUDIT_USER_TOO_LONG` (los límites reales de las columnas) | Cumple | — |
| D-I7 | Relación inconsistente sin inferir | La categoría de una subcategoría la fija su **primera aparición válida** en el archivo. Las filas posteriores que la contradigan se rechazan (`SUBCATEGORY_CATEGORY_MISMATCH`). No se usa la convención de prefijos para corregir datos | Interpreta | Es determinista y no corrige datos. Fila 112 rechazada |
| D-I8 | No inferir | Las filas 113 (sin categoría), 116 (fecha en otro formato) y 105 (letra O) **se rechazan**, no se corrigen | Cumple | — |
| D-I9 | Advertencias que no bloquean | `EMPTY_DESCRIPTION` (111), `UPDATED_BEFORE_ADDED` (117) y `UPC_CHECK_DIGIT` (106) se registran como advertencias y la fila se acepta | Interpreta | El PDF no las define como reglas de rechazo; rechazarlas sería inventar reglas |
| D-I10 | Idempotencia | Categorías y subcategorías con `ON CONFLICT DO NOTHING`. Productos con `ON CONFLICT (upc_code) DO NOTHING`. `import_rows` con UNIQUE `(file_sha256, line_number)`. Usuarios con `ON CONFLICT (username) DO NOTHING`. Todo en una sola transacción | Cumple | Ejecutar N veces da el mismo estado |
| D-I11 | No sobrescribir las modificaciones del CRUD | Tabla `import_ledger(upc_code PK)` con **todos los UPC válidos procesados**, incluidos los que ya existían en el catálogo y no se insertaron (corrección de cierre de la Etapa 3). Un UPC del ledger **no se vuelve a insertar**, aunque luego se haya editado o **eliminado** desde el CRUD | Interpreta | Sin el ledger, una recarga "resucitaría" los productos eliminados |
| D-I12 | Resumen (HU-01 #4) | El CLI imprime y `POST /load` devuelve `{ runId, file, totalRows, categories:{created,total}, subcategories:{created,total}, products:{created,skippedExisting,total}, duplicates, superseded, rejected:[{line,sourceId,reasons}], warnings:[...] }` | Cumple | — |

**Resultado esperado de la primera carga** (verificado con una simulación en memoria de estas reglas):
- **120** filas leídas.
- **109** productos.
- **5** categorías.
- **17** subcategorías.
- **9** rechazadas: Ids 103, 104, 105, 112, 113, 114, 115, 116 y 118.
- **1** duplicada: segunda copia del Id 2.
- **1** reemplazada (`superseded`): Id 9, que pierde frente al 101.

## Arquitectura

| ID | Decisión | Justificación |
|---|---|---|
| D-A1 | Proyectos separados `api/` (NestJS 10+, TypeORM, class-validator) y `web/` (Next.js App Router, TypeScript) | Decisión del usuario; despliegue independiente |
| D-A2 | `docker-compose.yml` sin cambios. Solo se modificaría para HU-E2 (healthcheck de la API), que es extra y lo exige el PDF | Decisión del usuario. **Etapa 9:** se agregó solo el servicio `api` bajo el perfil `app`; `db`, su volumen y Adminer no cambiaron (D-H4) |

## Salud (Etapa 9, HU-E2)

| ID | Decisión | Alternativa descartada | Justificación |
|---|---|---|---|
| D-H1 | `GET /health` propio (`HealthModule`), con el formato de `@nestjs/terminus` | `@nestjs/terminus` | Decisión del usuario: sin dependencias nuevas para un solo indicador |
| D-H2 | `SELECT 1` por el `DataSource` existente con timeout de 3 s (`Promise.race`) | Cambiar el pool o los timeouts de conexión globales | No alterar la conexión de toda la API por este endpoint. Límite: si vence, la consulta puede seguir en el pool hasta que el driver la resuelva |
| D-H3 | 503 fijado con `@Res({ passthrough: true })`; mensaje público genérico; log sin stack y con credenciales de URL ocultas | Lanzar `ServiceUnavailableException` | El filtro global reemplazaría el formato de salud por el de error |
| D-H4 | Servicio `api` en Compose bajo el perfil `app`, `depends_on: db (service_healthy)`, healthcheck con `fetch` de Node, puerto publicado configurable con `API_PORT` | Servicio siempre activo; instalar `curl` | El flujo habitual (`docker compose up -d` → solo `db`) no cambia; la imagen no necesita herramientas extra |
| D-H5 | `Dockerfile` multietapa (Node 22 Alpine), dependencias de producción, usuario `node`; el contenedor no migra ni carga | Ejecutar migraciones al arrancar | El esquema y la carga siguen siendo comandos explícitos (D-A3) |
| D-H6 | **Etapa 10.6:** servicio `web` en Compose (perfil `app`, puerto `WEB_PORT`→3001, `depends_on: api healthy`, healthcheck `GET /login`). `NEXT_PUBLIC_API_URL=http://localhost:${API_PORT}` como **argumento de build** | Pasar `http://api:3000`; variable de entorno en tiempo de ejecución | El navegador hace las llamadas (D-A4) y no resuelve `api`. Next incrusta la variable al compilar, así que en ejecución no tendría efecto |
| D-H7 | `web/Dockerfile` multietapa con `next start` y dependencias de producción (875 MB) | `output: 'standalone'` (imagen mucho menor) | No cambia `next.config.ts` ni el build local. Se puede reducir más adelante |
| D-H8 | Levantar con `up -d --no-deps api web` y ejecutar Compose desde PowerShell o cmd en Windows | `up -d` desde Git Bash | Desde Git Bash, Compose calcula otro hash de configuración para `db` (traduce la ruta del bind `./data`) y lo recrearía. `--no-deps` evita evaluar `db` |
| D-A3 | Carga por CLI: `npm run db:load` (Nest standalone application context) que reutiliza `ImportService` | Decisión del usuario |
| D-A4 | Front 100% cliente en las vistas autenticadas (el token está en localStorage, así que no hay SSR autenticado) | Consecuencia de D-S9 **Etapa 6:** la protección de rutas es de navegación (`RequireAuth`, `RequirePermission`); los permisos reales los aplica la API |

## Front (Etapa 6)

El detalle está en [10-frontend.md](10-frontend.md).

| ID | Decisión | Alternativa descartada | Justificación |
|---|---|---|---|
| D-F1 | Next.js 16.4 (App Router, `src/`) creado con `create-next-app`; se conservan sus valores por defecto (`cacheComponents`, `partialPrefetching`) | Pages Router | App Router es el estándar actual y el plan lo preveía |
| D-F2 | CSS Modules + tokens en `globals.css`, fuente del sistema | Tailwind, librerías de componentes, Google Fonts | Sin dependencias nuevas; el build no depende de descargar fuentes |
| D-F3 | El rol para la interfaz se lee del payload del JWT **sin verificar la firma** | Agregar `GET /auth/me` a la API | No se cambia el contrato del backend; la API sigue siendo la autoridad y un token alterado termina en 401 |
| D-F4 | Un solo cliente HTTP decide dónde va el token (Bearer en GET, `body.token` en mutaciones) y maneja el 401 | Repetirlo en cada pantalla | El backend es estricto con la ubicación del token; la regla queda en un sitio |
| D-F5 | Sesión en `useSyncExternalStore` sobre localStorage, sincronizada entre pestañas | Duplicar el token en un estado de React | Una sola fuente de verdad; cerrar sesión en una pestaña la cierra en todas |
| D-F6 | Permisos de interfaz declarados en `lib/auth/permissions.ts` (`products:read`, `products:write`) | Comparar roles en cada componente | Menú, botones y rutas usan la misma regla que la API |
| D-F7 | `/products` muestra un resumen real (conteos y clasificación) y reserva el espacio de la tabla; `/products/new` es solo una ruta restringida | Datos simulados o adelantar la tabla | La etapa pide la estructura sin el CRUD y prohíbe datos simulados |
| D-F8 | Pruebas con `node:test` y *type stripping* de Node 22.18+ sobre los módulos puros; `"type": "module"` en `web/package.json` | Jest/Vitest + Testing Library | Sin dependencias nuevas, igual que en la API. El comportamiento de los componentes se verificó con un recorrido en navegador |

## Front: CRUD de productos (Etapa 7)

El detalle está en [11-frontend-crud.md](11-frontend-crud.md).

| ID | Decisión | Alternativa descartada | Justificación |
|---|---|---|---|
| D-F9 | La eliminación usa **solo** `GET /products/:id/delete` con Bearer, después de confirmar | `DELETE /products/:id` con `body.token` | Es el endpoint que exige el PDF (§9); `DELETE` sigue en la API como alternativa REST (D-E1) |
| D-F10 | La edición usa `PUT` con el producto completo; `dateAdded` y `addedBy` se reenvían con el valor guardado y se muestran de solo lectura | `PATCH` con solo lo cambiado | El formulario siempre tiene todos los campos; PUT aplica las mismas validaciones que el alta y la API acepta reenviar los valores inmutables |
| D-F11 | `addedBy`/`modifiedBy` visibles pero de solo lectura (usuario de la sesión); fechas editables con botón "Ahora" | Usuarios editables | La API rechaza (400) otro usuario (D-S11); las fechas sí se aceptan del formulario (HU-02 #7) |
| D-F12 | Fechas en texto `YYYY-MM-DDTHH:mm:ssZ` en el formulario y sin convertir en la tabla | `<input type="datetime-local">` y fechas en hora local | El PDF exige UTC ISO exacto; `datetime-local` trabaja en hora local y sin `Z` |
| D-F13 | Confirmación entre pantallas con un mensaje en memoria (`lib/flash.ts`) | Parámetro en la URL o `sessionStorage` | No se guarda nada más en el navegador y el texto no viene de la URL |
| D-F14 | Validación, formulario, eliminación y estados del listado como funciones puras y reducers | Lógica dentro de los componentes | Se prueban con `node:test` sin dependencias (selects dependientes, envíos duplicados, estados) |
| D-F15 | Envío y eliminación únicos con tres barreras: reducer, referencia síncrona y controles deshabilitados | Solo deshabilitar el botón | Dos clics en el mismo ciclo de render llegan antes de que el botón se deshabilite |
