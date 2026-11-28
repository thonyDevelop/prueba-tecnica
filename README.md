# Catálogo de Productos UPC

Aplicación full-stack para administrar un catálogo de productos identificados por código UPC. Carga el archivo `data/productos.csv` en PostgreSQL, expone una API REST protegida con JWT y ofrece un Front web donde los usuarios autenticados consultan y, según su rol, administran los productos.

Es la solución a la prueba técnica descrita en [`PruebaTecnica_Productos_UPC.pdf`](PruebaTecnica_Productos_UPC.pdf). El uso de inteligencia artificial está documentado en [`ia/`](ia/README.md).

## Contenido

- [Qué incluye](#qué-incluye)
- [Arquitectura](#arquitectura)
- [Tecnologías](#tecnologías)
- [Requisitos previos](#requisitos-previos)
- [Puesta en marcha rápida](#puesta-en-marcha-rápida)
- [Variables de entorno](#variables-de-entorno)
- [Base de datos](#base-de-datos)
- [Ejecutar la API y el Front](#ejecutar-la-api-y-el-front)
- [Usuarios, roles y permisos](#usuarios-roles-y-permisos)
- [Endpoints principales](#endpoints-principales)
- [Pruebas](#pruebas)
- [Compilación para producción](#compilación-para-producción)
- [Aplicación completa en Docker (opcional)](#aplicación-completa-en-docker-opcional)
- [Supuestos y decisiones](#supuestos-y-decisiones)
- [Documentación adicional](#documentación-adicional)

## Qué incluye

| Historia | Estado |
|---|---|
| HU-01: estructura del catálogo y carga inicial desde el CSV | Implementada: migraciones, carga idempotente por comando y resumen de la carga |
| HU-02: CRUD de productos (API y Front) | Implementada: listado, detalle, alta, edición y eliminación con confirmación |
| HU-03: autenticación con JWT | Implementada: login, logout y sesión persistente en el navegador |
| HU-04: consulta con el rol manager | Implementada: solo lectura en el Front y 403 en la API |
| HU-E1: pruebas automatizadas | Parcial: hay pruebas, pero con `node:test` en lugar de Jest (ver [Pruebas](#pruebas)) |
| HU-E2: endpoint `/health` | Implementada: `GET /health` (200/503) y servicio `api` opcional en Docker Compose con healthcheck (ver [Aplicación completa en Docker](#aplicación-completa-en-docker-opcional)) |
| HU-E3: selección dependiente Categoría → SubCategoría | Implementada |

El estado de cada criterio de aceptación, con su evidencia, está en [`ia/planes/05-criterios-terminado.md`](ia/planes/05-criterios-terminado.md#estado-tras-la-etapa-7).

## Arquitectura

```
┌──────────────────────┐   HTTP + JSON (CORS)   ┌──────────────────────┐   TypeORM   ┌──────────────────┐
│ Front (web/)         │ ─────────────────────► │ API (api/)           │ ──────────► │ PostgreSQL 16    │
│ Next.js · :3001      │   JWT en Bearer (GET)  │ NestJS · :3000       │             │ Docker · :5432   │
│ token en localStorage│   o en body.token      │ guards JWT y de rol  │             │ productos_upc    │
└──────────────────────┘                        └──────────────────────┘             └──────────────────┘
                                                          ▲
                                       npm run db:load ───┘  (carga del CSV por línea de comandos)
```

- **`api/`** y **`web/`** son proyectos independientes, cada uno con su `package.json`. No hay herramientas de monorepo.
- **La API es la autoridad de los permisos.** Todas las rutas exigen un token válido, salvo el login, `POST /load` y `GET /health`. El rol se comprueba contra la base de datos en cada petición. El Front oculta lo que el rol no puede hacer, pero solo como ayuda de navegación.
- **El esquema se crea con migraciones** de TypeORM (`synchronize` desactivado).

```
prueba-tecnica/
├─ PruebaTecnica_Productos_UPC.pdf   enunciado (original)
├─ docker-compose.yml                PostgreSQL 16 y Adminer opcional (original); servicios api y web opcionales (perfil app)
├─ .env.example                      variables de referencia (original)
├─ data/productos.csv                datos de la carga inicial (original)
├─ api/                              API NestJS
│  ├─ src/
│  │  ├─ auth/                       login, JWT, guards globales de autenticación y rol
│  │  ├─ products/                   CRUD de productos, DTOs y reglas de auditoría
│  │  ├─ catalog/                    categorías y subcategorías (solo lectura)
│  │  ├─ import/                     importador del CSV y POST /load
│  │  ├─ health/                     GET /health (HU-E2)
│  │  ├─ cli/load.ts                 comando npm run db:load
│  │  ├─ database/                   configuración de TypeORM y migraciones
│  │  ├─ users/, config/, common/    usuarios, validación del entorno, filtros, pipes y utilidades
│  │  └─ main.ts
│  ├─ test/                          pruebas (node:test)
│  ├─ Dockerfile                     imagen de la API (perfil app de Compose)
│  └─ README.md
├─ web/                              Front Next.js
│  ├─ src/
│  │  ├─ app/                        rutas: /login, /products, /products/[id], /products/[id]/edit, /products/new
│  │  ├─ components/                 interfaz (ui, layout, auth, products, feedback)
│  │  ├─ lib/                        cliente HTTP, sesión, permisos y lógica del formulario
│  │  ├─ services/                   una función por endpoint de la API
│  │  └─ types/                      contratos de la API
│  ├─ test/                          pruebas (node:test)
│  ├─ .env.example
│  ├─ Dockerfile                     imagen del Front (perfil app de Compose)
│  └─ README.md
└─ ia/                               uso de IA: prompts, planes, decisiones y bitácora
```

## Tecnologías

| Capa | Tecnología |
|---|---|
| API | Node.js 22 LTS, NestJS 11, TypeScript, TypeORM 0.3, class-validator, `@nestjs/jwt` (HS256), bcryptjs, csv-parse |
| Front | Next.js 16 (App Router), React 19, TypeScript, CSS Modules (sin librerías de UI) |
| Base de datos | PostgreSQL 16 (imagen `postgres:16-alpine` del `docker-compose.yml` entregado) |
| Pruebas | Test runner nativo de Node (`node:test`) |
| Calidad | ESLint y Prettier en ambos proyectos |

## Requisitos previos

- **Node.js 22 LTS** con npm. El proyecto se verificó con **22.23.5**. Las pruebas del Front necesitan 22.18 o superior.
- **Docker** con Compose v2 (Docker Desktop o Docker Engine).
- **Puertos libres:** 5432 (PostgreSQL), 3000 (API), 3001 (Front) y, si se usa, 8080 (Adminer).
- **Git** y, para los ejemplos, `curl`.

## Puesta en marcha rápida

Desde la raíz del repositorio:

```bash
# 1. Variables de entorno (ver la sección siguiente; cambia JWT_SECRET)
cp .env.example .env

# 2. Base de datos
docker compose up -d
docker compose ps                      # el servicio "db" debe aparecer como (healthy)

# 3. API: dependencias, esquema y carga inicial
cd api
npm ci
npm run db:migrate
npm run db:load
npm run start:dev                      # http://localhost:3000

# 4. Front (en otra terminal)
cd web
npm ci
npm run dev                            # http://localhost:3001
```

Abre http://localhost:3001 e inicia sesión con uno de los [usuarios de prueba](#usuarios-roles-y-permisos).

## Variables de entorno

### API y base de datos: `.env` en la raíz

El archivo `.env` **no se versiona**. Se crea copiando `.env.example`, que trae todas las variables con valores de desarrollo. `docker compose` y la API leen ese mismo archivo. La API busca primero `api/.env` (opcional) y después el `.env` de la raíz; si una variable está en los dos, gana `api/.env`.

| Variable | Usada por | Obligatoria | Por defecto | Descripción |
|---|---|---|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_PORT` | docker compose | No | Los de `docker-compose.yml` | Base, usuario, contraseña y puerto del contenedor |
| `DATABASE_URL` | API, migraciones, carga y pruebas | Sí | — | `postgresql://usuario:clave@host:puerto/base`. Debe coincidir con los `POSTGRES_*` |
| `JWT_SECRET` | API | Sí (no para `db:load`) | — | Secreto con el que la API firma y valida los JWT. **Cámbialo:** el valor de `.env.example` es de ejemplo y la API avisa en el log si se usa |
| `JWT_EXPIRES_IN` | — | — | — | Se **ignora** a propósito: el enunciado exige que el token no expire |
| `PORT` | API | No | `3000` | Puerto HTTP |
| `CORS_ORIGIN` | API | No | `*` | `*` o una lista de orígenes separados por comas |
| `CSV_PATH` | Carga | No | `../data/productos.csv` | CSV de la carga, relativo a `api/` |
| `LOAD_ENDPOINT_ENABLED` | API | No | `false` | `true` habilita `POST /load` |
| `NODE_ENV` | API | No | `development` | `development`, `production` o `test` |

Si falta una variable obligatoria o tiene un valor inválido, la API no arranca y dice cuál es.

### Front: `web/.env.local` (opcional)

| Variable | Por defecto | Descripción |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000` | URL pública de la API |

Es la única variable del Front y solo hace falta si la API no está en `http://localhost:3000` (`cp web/.env.example web/.env.local`). Todo lo que empieza con `NEXT_PUBLIC_` termina en el JavaScript del navegador, así que **nunca** debe contener secretos. Next.js incrusta el valor al compilar: si cambia, hay que volver a ejecutar `npm run build`.

## Base de datos

### Levantar PostgreSQL

```bash
docker compose up -d
docker compose ps                       # "db" debe estar (healthy)
docker exec -it prueba-upc-db psql -U <POSTGRES_USER> -d <POSTGRES_DB> -c "select 1"
```

El contenedor se llama `prueba-upc-db`, trabaja en UTC y monta `data/` en `/data` (solo lectura).

### Crear el esquema

```bash
cd api
npm run db:migrate        # crea las 7 tablas
npm run db:migrations     # InitialSchema1795810141792 debe aparecer marcada con [X]
npm run db:revert         # deshace la última migración (elimina las tablas)
```

| Tabla | Contenido |
|---|---|
| `categories`, `subcategories`, `products` | Catálogo. La subcategoría pertenece a su categoría mediante una FK compuesta; el UPC es único |
| `users` | Usuarios con su rol y la contraseña como hash bcrypt |
| `import_runs`, `import_rows`, `import_ledger` | Trazabilidad de la carga: cada ejecución, todas las filas del CSV con su estado y los UPC ya importados |

### Carga inicial (HU-01)

```bash
cd api
npm run db:load                  # usa CSV_PATH (por defecto ../data/productos.csv)
npm run db:load -- <ruta.csv>    # otro archivo
```

Con el `data/productos.csv` entregado, la primera carga da:
- 120 filas leídas, todas registradas en `import_rows`;
- 109 productos, 5 categorías, 17 subcategorías y 2 usuarios;
- 9 filas rechazadas con su motivo, 1 duplicada, 1 reemplazada y 3 advertencias.

El comando imprime ese resumen y termina con código 0, o con 1 si falla (en ese caso no queda nada a medias).

La carga es **idempotente**: repetirla no duplica datos, no pisa las ediciones hechas desde el CRUD y no vuelve a crear los productos eliminados. Las reglas están en [`ia/planes/07-importador-csv.md`](ia/planes/07-importador-csv.md).

`POST /load` ofrece la misma carga como endpoint, pero está **desactivado por defecto** (responde 404); se habilita con `LOAD_ENDPOINT_ENABLED=true`.

### Adminer (opcional)

```bash
docker compose --profile tools up -d
```

Abre http://localhost:8080. Elige el sistema PostgreSQL y el servidor `db`, y usa el usuario, la contraseña y la base de tu `.env`.

### Reiniciar desde cero

```bash
docker compose down -v    # elimina el contenedor y los datos
```

Después hay que repetir `npm run db:migrate` y `npm run db:load`.

## Ejecutar la API y el Front

| | Desarrollo | Producción |
|---|---|---|
| API (`api/`) | `npm run start:dev`, con recarga automática | `npm run build` y `npm run start:prod` |
| Front (`web/`) | `npm run dev` | `npm run build` y `npm run start` |
| URL | API: http://localhost:3000 · Front: http://localhost:3001 | Igual |

Primero hay que levantar la API: el Front la consume desde el navegador. La API acepta peticiones de cualquier origen (`CORS_ORIGIN=*`).

## Usuarios, roles y permisos

La carga inicial (`npm run db:load`) crea dos **cuentas ficticias de evaluación**. Usuarios y contraseñas son los que publica el enunciado (PDF, §7). No son credenciales reales ni de producción, y en la base se guardan solo como hash bcrypt.

| Usuario | Contraseña | Rol | Permisos en la API | En el Front |
|---|---|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` | Consultar, crear, editar y eliminar productos | Listado, detalle, "Nuevo producto", "Editar" y "Eliminar" |
| `manager@prueba.local` | `Manager123!` | `manager` | Solo consultar (GET). Crear, editar o eliminar responde **403** | Listado y detalle; insignia "Modo solo consulta". `/products/new` y `/products/[id]/edit` muestran "No tienes permisos" |

### Autenticación

- **Login:** `GET /auth/login?username=…&password=…`, que responde `{ accessToken }`. El enunciado exige las credenciales en la query.
- **Token:** JWT **HS256** con `{ sub, username, role, iat }` y **sin expiración** (lo exige el enunciado). Lo firma la API con su propio `JWT_SECRET`.
- **Dónde va el token:**
  - en los **GET**, en el header `Authorization: Bearer <token>`;
  - en **POST, PUT, PATCH y DELETE**, en el campo `token` del body JSON.
- **Respuestas de error:** 401 si falta el token o no es válido; 403 si el rol no tiene permiso. Un token alterado o de un usuario que ya no existe responde 401.
- **Front:** guarda el token en `localStorage` para mantener la sesión entre recargas; nunca guarda la contraseña. "Cerrar sesión" descarta el token.

Ejemplo de login y de una consulta autenticada:

```bash
curl -G http://localhost:3000/auth/login \
  --data-urlencode "username=admin@prueba.local" \
  --data-urlencode "password=Admin123!"
# {"accessToken":"eyJhbGciOiJIUzI1NiIs..."}

curl http://localhost:3000/products -H "Authorization: Bearer <accessToken>"
```

Con una contraseña incorrecta, la API responde 401 `"Contraseña incorrecta"`; con un usuario que no existe, 401 `"El usuario no existe"`.

## Endpoints principales

| Método | Ruta | Token | Rol | Respuesta |
|---|---|---|---|---|
| GET | `/auth/login?username=&password=` | — | — | 200 `{ accessToken }`; 401 "El usuario no existe" o "Contraseña incorrecta" |
| GET | `/products` | Bearer | admin, manager | 200: todos los productos, ordenados por id (sin paginación) |
| GET | `/products/:id` | Bearer | admin, manager | 200 producto; 404 si no existe |
| POST | `/products` | `body.token` | admin | 201 producto creado |
| PUT | `/products/:id` | `body.token` | admin | 200: reemplazo completo |
| PATCH | `/products/:id` | `body.token` | admin | 200: actualización parcial |
| GET | `/products/:id/delete` | Bearer | admin | 200 `{ deleted: true, id }`. Es el que usa el Front, tras pedir confirmación |
| DELETE | `/products/:id` | `body.token` | admin | 200 `{ deleted: true, id }`. Alternativa REST |
| GET | `/categories` | Bearer | admin, manager | 200 `[{ code, name }]` |
| GET | `/categories/:categoryCode/subcategories` | Bearer | admin, manager | 200 `[{ code, categoryCode, name }]`; 404 si la categoría no existe |
| POST | `/load` | — | — | Resumen de la carga. Desactivado por defecto (404) |
| GET | `/health` | — | — | 200 si PostgreSQL responde; 503 si no (HU-E2) |

Un producto en la API:

```json
{
  "id": 21,
  "sourceId": 102,
  "upcCode": "010433218194",
  "upcDescription": "Agua Mineral 1.5L",
  "categoryCode": "BEB",
  "subCategoryCode": "BEB-AGU",
  "dateAdded": "2026-03-10T15:20:00Z",
  "updatedDate": "2026-04-02T18:45:00Z",
  "addedBy": "mrivera",
  "modifiedBy": "mrivera"
}
```

**Reglas:**
- `upcCode` (exactamente 12 dígitos, como texto), `categoryCode` y `subCategoryCode` son obligatorios.
- El UPC es único: un duplicado responde **409**.
- La subcategoría debe pertenecer a la categoría (400 si no).
- Las fechas usan el formato UTC `YYYY-MM-DDTHH:mm:ssZ`.
- `addedBy` y `modifiedBy` son siempre el usuario autenticado; `dateAdded` y `addedBy` no cambian al editar.

**Formato de error:**

```json
{ "statusCode": 404, "error": "Not Found", "message": "Producto 999 no existe", "errorId": "…", "path": "/products/999", "timestamp": "2026-01-15T14:30:00Z" }
```

El detalle técnico de un error no se devuelve al cliente: queda en el log de la API con el mismo `errorId`.

Contrato completo: [`ia/planes/09-api-productos.md`](ia/planes/09-api-productos.md) y [`api/README.md`](api/README.md).

## Pruebas

Las pruebas usan el test runner nativo de Node (`node:test`). Jest viene en el scaffold de NestJS, pero no corre en el equipo donde se desarrolló (falta el Microsoft Visual C++ Redistributable); por eso `npm test` en `api/` no ejecuta las pruebas del proyecto.

### API (`api/`), requiere PostgreSQL levantado y el `.env`

```bash
cd api
npm run test:node        # todas (importador, autenticación, productos y health)
npm run test:import      # importador del CSV
npm run test:auth        # login, JWT y roles
npm run test:products    # productos y catálogo
npm run test:health      # GET /health
```

Son 136 pruebas: 63 unitarias y 73 de integración (HTTP contra la API real). Las de integración usan una base **aparte**, `<POSTGRES_DB>_test` (por ejemplo `productos_upc_test`), que se crea y se migra sola. **No tocan la base de desarrollo**, y una prueba lo comprueba. El detalle está en [`api/README.md`](api/README.md#pruebas).

### Front (`web/`), no necesita la API ni la base

```bash
cd web
npm test
```

Son 87 pruebas de los módulos sin React. Cubren:
- la sesión y el transporte del token;
- el manejo de errores;
- la validación del formulario (UPC, obligatorios, longitudes y fechas);
- la selección dependiente Categoría → SubCategoría;
- la conversión del formulario al body de la API;
- los envíos duplicados;
- los permisos por rol.

Las pantallas se verificaron además en un navegador real; ver [`web/README.md`](web/README.md#pruebas).

### Calidad

```bash
# api/
npm run typecheck
npm run lint                                        # ESLint con --fix: corrige lo que puede
npx prettier --check "src/**/*.ts" "test/**/*.ts"   # mismos archivos que npm run format

# web/
npm run typecheck
npm run lint
npm run format:check
```

## Compilación para producción

```bash
# API: compila a api/dist y ejecuta node dist/main
cd api
npm ci
npm run build
npm run start:prod

# Front: compila a web/.next y lo sirve en el puerto 3001
cd web
npm ci
npm run build             # NEXT_PUBLIC_API_URL se fija en este paso
npm run start
```

Antes de producción, la base debe tener el esquema (`npm run db:migrate`) y la carga (`npm run db:load`), y `JWT_SECRET` debe ser un valor propio.

<a id="api-en-docker-opcional-hu-e2"></a>

## Aplicación completa en Docker (opcional)

### `GET /health`

Público (sin token). Ejecuta `SELECT 1` en PostgreSQL con un tiempo máximo de 3 s.

```bash
curl -i http://localhost:3000/health
```

| Estado | HTTP | Body |
|---|---|---|
| PostgreSQL responde | 200 | `{"status":"ok","info":{"database":{"status":"up"}},"error":{},"details":{"database":{"status":"up"}}}` |
| La consulta falla o supera 3 s | 503 | `{"status":"error","info":{},"error":{"database":{"status":"down","message":"La base de datos no está disponible"}},"details":{"database":{"status":"down","message":"La base de datos no está disponible"}}}` |

El mensaje es genérico: la respuesta no incluye credenciales, host, `DATABASE_URL` ni el error de PostgreSQL. El detalle queda en el log de la API, con las credenciales ocultas.

### Servicios `api` y `web` de Docker Compose

`docker-compose.yml` tiene dos servicios opcionales bajo el perfil **`app`**: `api` (NestJS) y `web` (Next.js). Sin ese perfil no se levantan, así que `docker compose up -d` sigue iniciando solo PostgreSQL.

```
Navegador ──► web   :WEB_PORT → 3001   HTML y JS (Next.js, prueba-upc-web)
Navegador ──► api   :API_PORT → 3000   JSON, CORS * (NestJS, prueba-upc-api)
api ───────► db:5432 (red interna)     PostgreSQL (prueba-upc-db, volumen prueba-upc_pgdata)
```

El Front no habla con la API desde el servidor: **las llamadas las hace el navegador**. Por eso la URL de la API que se incrusta en el Front es la del puerto publicado (`http://localhost:${API_PORT}`) y no el host interno `api`, que el navegador no puede resolver.

**Requisitos previos:** Docker con Compose v2, el `.env` de la raíz (`cp .env.example .env`) y la base **ya migrada y cargada** (`npm run db:migrate` y `npm run db:load` desde `api/`). Los contenedores no migran ni cargan datos.

**Variables:**

| Variable | Por defecto | Uso |
|---|---|---|
| `API_PORT` | 3000 | Puerto de la API en el host. También forma la URL que se incrusta en el Front al construirlo |
| `WEB_PORT` | 3001 | Puerto del Front en el host |
| `JWT_SECRET`, `POSTGRES_*`, `CORS_ORIGIN` | las del `.env` | Configuración de la API. La API se conecta a `db:5432/${POSTGRES_DB}` |

`NEXT_PUBLIC_API_URL` se pasa como **argumento de build** de `web/Dockerfile`. Si cambias `API_PORT`, vuelve a construir `web`.

**Construir, levantar y verificar** (PowerShell, con los puertos del enunciado: API 3000 y Front 3001, que deben estar libres):

```powershell
docker compose up -d                                     # PostgreSQL (si no está ya en marcha)
docker compose --profile app up -d --build --wait api web
docker compose --profile app ps                          # db, api y web (healthy)
curl.exe http://localhost:3000/health                    # 200 {"status":"ok",...}
start http://localhost:3001                              # Front en el navegador
```

Para otros puertos: `$env:API_PORT = '3010'; $env:WEB_PORT = '3011'` antes de `up --build`.

Compose reutiliza el contenedor `db` en marcha y espera a que `api` esté sana antes de iniciar `web`. Si quieres que ni siquiera evalúe `db`, agrega `--no-deps`.

**URLs:** Front `http://localhost:${WEB_PORT}`, API `http://localhost:${API_PORT}` y healthcheck `http://localhost:${API_PORT}/health`.

**Healthchecks** (con el `fetch` de Node 22; las imágenes no necesitan `curl`):

| Servicio | Comprobación | Intervalo / timeout / reintentos / arranque | Depende de |
|---|---|---|---|
| `db` | `pg_isready` | 5 s / 3 s / 10 / — | — |
| `api` | `GET /health` → 200 | 10 s / 5 s / 3 / 15 s | `db` healthy |
| `web` | `GET /login` → 200 | 10 s / 5 s / 3 / 20 s | `api` healthy |

**Detener sin tocar la base:**

```powershell
docker compose --profile app stop web api      # solo los dos contenedores de la aplicación
docker compose --profile app rm -f web api     # opcional: quitarlos; la base y su volumen siguen intactos
```

> **Persistencia y protección de la base de datos**
> - Los datos viven en el volumen `prueba-upc_pgdata`. **No uses `docker compose down -v`**: borra el volumen y con él todos los datos.
> - Nombra siempre los servicios (`web api`). `docker compose --profile app stop` o `down` **sin nombres** también detienen o eliminan `prueba-upc-db`.
> - **En Windows, ejecuta Compose desde PowerShell o cmd, no desde Git Bash.** Git Bash traduce las rutas del bind `./data` y Compose calcula otra configuración para `db`, así que `up` **recrearía el contenedor de la base**. Antes de levantar puedes comprobarlo sin ejecutar nada con `docker compose --profile app --dry-run up -d --no-build api web`: `db` debe aparecer como `Running` y no como `Recreated`.
> - La API del contenedor usa la misma base que el flujo local (`POSTGRES_DB`, por defecto `productos_upc`). Crear, editar o eliminar desde el Front en Docker **modifica esos datos**.

**Imágenes:**
- `api/Dockerfile`: Node 22 Alpine multietapa; `dist/` y dependencias de producción, usuario `node`, unos 390 MB.
- `web/Dockerfile`: Node 22 Alpine multietapa; `.next/` y dependencias de producción (`next start`), usuario `node`, unos 875 MB. Casi todo es el paquete `next` con sus binarios nativos. El `output: 'standalone'` de Next la reduciría, pero exige cambiar `next.config.ts`.
- Ninguna copia archivos `.env`; los `.dockerignore` los excluyen.

| | Desarrollo (habitual) | Docker (perfil `app`) |
|---|---|---|
| API | `npm run start:dev` en el host | Contenedor `prueba-upc-api` con el build compilado |
| Front | `npm run dev` en el host | Contenedor `prueba-upc-web` con `next start` |
| Base | `localhost:5432` | `db:5432` (la API); el navegador no la ve |
| Configuración | `.env` y `web/.env.local` | Variables y argumentos de build que pasa Compose |
| Recarga al editar | Sí | No (hay que reconstruir con `build`) |

**Pendiente de verificar:** el 503 con PostgreSQL detenido de verdad y la recuperación posterior. El 503 está probado con pruebas automáticas; detener la base requiere autorización.

## Supuestos y decisiones

La solución respeta los endpoints y contratos del enunciado. Se apartó de él a propósito en estos puntos (justificación completa en [`ia/planes/02-matriz-decisiones.md`](ia/planes/02-matriz-decisiones.md)):

| Enunciado | Decisión | Motivo |
|---|---|---|
| La API firma con el secreto que envía el Front en `X-Jwt-Secret` (§7) | La API usa **solo** su `JWT_SECRET`; el header se ignora (D-S1) | Si el cliente elige el secreto, puede fabricar un token de admin |
| El secreto vive en el Front (`NEXT_PUBLIC_JWT_SECRET`) | El Front no conoce el secreto ni envía el header (D-S2) | Toda variable `NEXT_PUBLIC_` es pública en el navegador |
| La contraseña debe poder leerse desde la base (§7) | Se guarda como hash bcrypt; soporte la restablece, no la lee (D-S3) | Una fuga expondría todas las contraseñas |
| La respuesta de error incluye el detalle técnico completo (HU-02 #10) | Se devuelve un mensaje y un `errorId`; el detalle va al log (D-S4) | No exponer SQL ni stack traces |
| Guardar el UPC como campo numérico (HU-01) | `VARCHAR(12)` con CHECK de 12 dígitos y UNIQUE (D-U1) | Un número pierde los ceros a la izquierda (`010433218194`) |
| Incluir el `.env` en el repositorio (§10) | No se versiona; se crea con `cp .env.example .env` (D-S13) | No acostumbrarse a subir secretos |
| Cargar "todas las filas tal como vienen" | Las 120 filas quedan en `import_rows` con su estado; solo las válidas pasan al catálogo (D-I1) | No se pierde ningún registro y el catálogo respeta las reglas de negocio |

Otros supuestos:
- **`:id`** es el identificador de la base de datos, porque el `Id` del CSV se repite (D-E3).
- **Sin paginación, filtros ni búsqueda:** el enunciado no los define (D-E7).
- **Riesgos que impone el propio enunciado y quedan documentados:** token sin expiración, token en `localStorage`, credenciales en la query del login y mensajes de login que permiten saber si un usuario existe. Ver [`ia/planes/08-autenticacion.md`](ia/planes/08-autenticacion.md) y [`ia/planes/10-frontend.md`](ia/planes/10-frontend.md).

## Documentación adicional

| Documento | Contenido |
|---|---|
| [`api/README.md`](api/README.md) | Scripts, modelo de datos y endpoints de la API |
| [`web/README.md`](web/README.md) | Pantallas, variables, scripts y estructura del Front |
| [`ia/README.md`](ia/README.md) | Uso de IA: herramientas, prompts y qué se aceptó, modificó o descartó |
| [`ia/planes/`](ia/planes/) | Análisis, matriz de decisiones, plan, criterios de terminado y bitácora por etapa |
