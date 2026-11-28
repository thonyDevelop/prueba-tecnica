# 03: Plan definitivo de implementación

Las decisiones de referencia están en [02-matriz-decisiones.md](02-matriz-decisiones.md). Cada etapa se cierra con sus commits ([04-secuencia-commits.md](04-secuencia-commits.md)) y sus criterios verificables ([05-criterios-terminado.md](05-criterios-terminado.md)).

## Estructura definitiva de carpetas

```
prueba-tecnica/
├─ PruebaTecnica_Productos_UPC.pdf     (original, sin cambios)
├─ README.md                           (se reescribe con arranque, carga, credenciales y Supuestos y decisiones;
│                                       el contenido original se conserva como sección "Base de datos")
├─ docker-compose.yml                  (original, sin cambios)
├─ .env.example                        (original, sin cambios)
├─ .env                                (local, NO versionado: cp .env.example .env; ver D-S13)
├─ .gitignore
├─ data/productos.csv                  (original, sin cambios)
├─ ia/
│  ├─ README.md
│  ├─ prompts/                         01-analisis-inicial.md, 02-decisiones-tecnicas.md, 03..NN por etapa
│  └─ planes/                          01..05 (este conjunto)
├─ api/
│  ├─ package.json, tsconfig*.json, nest-cli.json   (lee ../.env)
│  ├─ src/
│  │  ├─ main.ts                       (CORS, ValidationPipe global, filtro global, puerto 3000)
│  │  ├─ app.module.ts
│  │  ├─ config/
│  │  │  ├─ configuration.ts
│  │  │  └─ env.validation.ts
│  │  ├─ database/
│  │  │  ├─ data-source.ts             (DataSource para el CLI de TypeORM)
│  │  │  └─ migrations/
│  │  │     └─ <ts>-InitialSchema.ts
│  │  ├─ common/
│  │  │  ├─ decorators/                roles.decorator.ts, current-user.decorator.ts, public.decorator.ts
│  │  │  ├─ filters/                   all-exceptions.filter.ts (mapea 23505→409, 23503→400 y genera errorId)
│  │  │  ├─ guards/                    jwt-auth.guard.ts, roles.guard.ts
│  │  │  └─ utils/                     iso-date.ts, upc.ts
│  │  ├─ auth/                         auth.module.ts, auth.controller.ts, auth.service.ts, jwt-payload.ts
│  │  ├─ users/                        user.entity.ts, users.service.ts, users.module.ts
│  │  ├─ catalog/                      category.entity.ts, subcategory.entity.ts,
│  │  │                                catalog.controller.ts, catalog.service.ts, catalog.module.ts
│  │  ├─ products/                     product.entity.ts, products.controller.ts, products.service.ts,
│  │  │  │                             products.module.ts
│  │  │  └─ dto/                       create-product.dto.ts, update-product.dto.ts, product-response.dto.ts
│  │  ├─ import/                       import.module.ts, import.service.ts, csv-row.validator.ts,
│  │  │                                import-run.entity.ts, import-row.entity.ts, import-ledger.entity.ts,
│  │  │                                import.controller.ts (POST /load, controlado por variable de entorno)
│  │  └─ cli/load.ts                   (npm run db:load)
│  └─ test/                            (HU-E1)
└─ web/
   ├─ package.json, tsconfig.json, next.config.ts, .env.local   (NEXT_PUBLIC_API_URL)
   └─ src/
      ├─ app/
      │  ├─ layout.tsx, page.tsx       (redirige a /products o /login)
      │  ├─ login/page.tsx
      │  └─ products/
      │     ├─ page.tsx                (tabla)
      │     ├─ new/page.tsx
      │     └─ [id]/page.tsx, [id]/edit/page.tsx
      ├─ components/                   ProductTable, ProductForm, ConfirmDialog, RoleGate, AuthGuard, Navbar, Alert
      ├─ lib/                          api.ts (cliente y errores), auth-context.tsx, validation.ts, dates.ts
      └─ types/                        product.ts, catalog.ts
```

## Modelo de datos (migración inicial)

```sql
CREATE TABLE categories (
  code varchar(20) PRIMARY KEY,
  name varchar(100)
);

CREATE TABLE subcategories (
  code          varchar(30) PRIMARY KEY,
  category_code varchar(20) NOT NULL REFERENCES categories(code),
  name          varchar(100),
  CONSTRAINT uq_subcat_cat UNIQUE (category_code, code)
);

CREATE TABLE products (
  id               serial PRIMARY KEY,
  source_id        integer,
  upc_code         varchar(12) NOT NULL UNIQUE CHECK (upc_code ~ '^[0-9]{12}$'),
  upc_description  varchar(255),
  category_code    varchar(20) NOT NULL,
  subcategory_code varchar(30) NOT NULL,
  date_added       timestamptz NOT NULL,
  updated_date     timestamptz NOT NULL,
  added_by         varchar(100) NOT NULL,
  modified_by      varchar(100) NOT NULL,
  CONSTRAINT fk_product_subcat FOREIGN KEY (category_code, subcategory_code)
    REFERENCES subcategories(category_code, code)
);
CREATE INDEX ix_products_cat_subcat ON products(category_code, subcategory_code);

CREATE TABLE users (
  id            serial PRIMARY KEY,
  username      varchar(150) NOT NULL UNIQUE,
  password_hash varchar(100) NOT NULL,
  role          varchar(20) NOT NULL CHECK (role IN ('admin','manager'))
);

CREATE TABLE import_runs (
  id          serial PRIMARY KEY,
  file_sha256 char(64) NOT NULL,
  started_at  timestamptz NOT NULL,
  finished_at timestamptz,
  summary     jsonb
);

CREATE TABLE import_rows (
  id           serial PRIMARY KEY,
  file_sha256  char(64) NOT NULL,
  line_number  integer NOT NULL,
  raw_line     text NOT NULL,
  status       varchar(20) NOT NULL,        -- accepted | duplicate | superseded | rejected
  reasons      text[] NOT NULL DEFAULT '{}',
  warnings     text[] NOT NULL DEFAULT '{}',
  first_run_id integer REFERENCES import_runs(id),
  UNIQUE (file_sha256, line_number)
);

CREATE TABLE import_ledger (
  upc_code         varchar(12) PRIMARY KEY,
  first_imported_at timestamptz NOT NULL
);
```

## Contrato de la API

| Método | Ruta | Autenticación | Rol | Éxito | Errores |
|---|---|---|---|---|---|
| GET | `/auth/login?username=&password=` | — | — | 200 `{accessToken}` | 400 (faltan parámetros), 401 "El usuario no existe" / "Contraseña incorrecta" |
| GET | `/products` | Bearer | admin, manager | 200 `Product[]` | 401 |
| GET | `/products/:id` | Bearer | admin, manager | 200 | 400 (id no numérico), 401, 404 |
| POST | `/products` | `body.token` | admin | 201 | 400, 401, 403, 409 |
| PUT / PATCH | `/products/:id` | `body.token` | admin | 200 | 400, 401, 403, 404, 409 |
| GET | `/products/:id/delete` | Bearer | admin | 200 `{deleted:true,id}` | 401, 403, 404 |
| DELETE | `/products/:id` | `body.token` | admin | 200 | 401, 403, 404 |
| GET | `/categories` | Bearer | admin, manager | 200 | 401 |
| GET | `/categories/:categoryCode/subcategories` | Bearer | admin, manager | 200 | 401, 404 |
| POST | `/load` | — (solo si `LOAD_ENDPOINT_ENABLED=true`) | — | 200 resumen | 404 si está deshabilitado |

Forma de un **Product**:

```json
{
  "id": 1,
  "sourceId": 1,
  "upcCode": "795106933306",
  "upcDescription": "...",
  "categoryCode": "BEB",
  "subCategoryCode": "BEB-ENE",
  "dateAdded": "2025-11-26T17:03:38Z",
  "updatedDate": "2025-11-30T17:03:38Z",
  "addedBy": "dhernandez",
  "modifiedBy": "kmartinez"
}
```

## Etapas

### Etapa 0: Preparación del repositorio
- `git init`, `.gitignore` y primer commit con los archivos originales y la carpeta `ia/`.
- Se crea `.env` en la raíz copiando `.env.example`. El original no se toca.
- Se verifica `docker compose up -d` y que el servicio quede `healthy`.

### Etapa 1: Base de la API
- Scaffold de NestJS en `api/` (`nest new api --skip-git`).
- Dependencias: `@nestjs/config`, `@nestjs/typeorm`, `typeorm`, `pg`, `class-validator`, `class-transformer`, `@nestjs/jwt`, `bcrypt`, `csv-parse`.
- `ConfigModule` con validación de las variables de entorno. TypeORM con `synchronize:false`.
- Filtro global de excepciones, `ValidationPipe` (`whitelist`, `transform`) y CORS.

### Etapa 2: Esquema (HU-01)
- Entidades y migración `InitialSchema`.
- Scripts `db:migrate` y `db:revert`.

### Etapa 3: Importación (HU-01)
- `csv-row.validator.ts` como función pura, fácil de probar: normaliza y valida, y devuelve `{ok, data, reasons, warnings}`.
- `ImportService`: lee el archivo y calcula su SHA-256, parsea, valida, resuelve duplicados y luego, en una sola transacción, inserta categorías, subcategorías, productos (consultando el ledger), usuarios con bcrypt, `import_rows` e `import_runs`.
- CLI `npm run db:load [ruta]`. Ruta por defecto: `../data/productos.csv`.
- `POST /load` protegido por variable de entorno.

### Etapa 4: Autenticación (HU-03)
- `AuthService.login` (bcrypt.compare) y JWT HS256 con payload `{ sub, username, role }`, sin `exp`.
- `JwtAuthGuard` global (rutas `@Public()` exentas): token desde Bearer en los GET o desde `body.token` en las mutaciones; responde 401.
- `RolesGuard` con `@Roles('admin')`: responde 403.
- Se ignora `X-Jwt-Secret`.

### Etapa 5: Productos y catálogo (HU-02, HU-04)
- DTOs: `upcCode` (`@Matches(/^\d{12}$/)`), `categoryCode` y `subCategoryCode` obligatorios; `upcDescription` opcional; fechas ISO estrictas; `addedBy` y `modifiedBy` opcionales con respaldo desde el token.
- Servicio: 404, 409 (UPC), 400 (subcategoría fuera de la categoría, verificado antes de insertar y respaldado por la FK).
- `CatalogController`: categorías y subcategorías.

### Etapa 6: Front, autenticación (HU-03)
- Scaffold de Next.js en `web/` (puerto 3001), cliente de API, `AuthContext` (localStorage) y página de login.
- Logout. `AuthGuard` redirige al login cuando no hay token o la API responde 401.

### Etapa 7: Front, productos (HU-02, HU-04)
- Tabla con UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación (UTC ISO).
- Detalle.
- Formulario de creación y edición:
  - validación de obligatorios;
  - pre-chequeo de UPC duplicado contra `GET /products`;
  - selects de Categoría y SubCategoría dependientes;
  - campos de auditoría visibles y enviados;
  - token en el body.
- Eliminación con confirmación.
- `RoleGate` oculta crear, editar y eliminar al manager.
- Mensajes de éxito y error.

### Etapa 8: README y validación de lo obligatorio
- README: requisitos previos, arranque (base de datos, migración, carga, API, Front), credenciales, ejemplos con curl, **Supuestos y decisiones** (resumen de la matriz 02).
- Repaso completo de [05-criterios-terminado.md](05-criterios-terminado.md). Se **validan las historias obligatorias antes de empezar los extras**.

### Etapa 9: Extras (solo si las etapas 0 a 8 están validadas)
1. **HU-E3**: ya queda cubierta por la etapa 7 (selects dependientes y limpieza de la selección anterior). Solo hay que verificarla.
2. **HU-E2**: `/health` con `@nestjs/terminus` (**cambiado en la ejecución:** implementación propia con el mismo formato, sin dependencias; D-H1). Para el healthcheck en compose hace falta agregar un servicio `api`, y **ese es el único cambio** a `docker-compose.yml` justificado por un requisito.
3. **HU-E1**: Jest sobre `csv-row.validator`, `ProductsService` (obligatorios, UPC único, pertenencia), `AuthService` (login) y `RolesGuard` (403).

### Etapa 10: Cierre
- `ia/README.md`: tabla final de qué se aceptó, se modificó y se descartó; prompts de cada etapa.
- Revisión del historial de commits. Push al repositorio público.
