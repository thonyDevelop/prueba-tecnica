# Front: Catálogo de productos UPC

Front web del catálogo, hecho con **Next.js 16 (App Router) + React 19 + TypeScript** y estilos con **CSS Modules**. No usa librerías de UI, de estado ni de HTTP. Consume la API NestJS de [`../api`](../api/README.md).

El arranque completo del proyecto está en el [README principal](../README.md). El detalle de las decisiones está en [`../ia/planes/10-frontend.md`](../ia/planes/10-frontend.md) (sesión y estructura) y [`../ia/planes/11-frontend-crud.md`](../ia/planes/11-frontend-crud.md) (CRUD).

## Requisitos

- Node.js 22 LTS (probado con 22.23.5). Las pruebas usan el _type stripping_ de Node, que necesita **22.18 o superior**.
- La API en ejecución (por defecto en `http://localhost:3000`) con la carga inicial hecha.

## Puesta en marcha

```bash
cd web
npm ci
cp .env.example .env.local   # opcional: solo si la API no está en http://localhost:3000
npm run dev                  # http://localhost:3001
```

Credenciales de prueba (cuentas ficticias del enunciado): `admin@prueba.local` / `Admin123!` (administrador) y `manager@prueba.local` / `Manager123!` (solo consulta). Ver [Usuarios, roles y permisos](../README.md#usuarios-roles-y-permisos).

## Arquitectura

- **Todo en el cliente:** las vistas autenticadas se resuelven en el navegador, porque el token vive en `localStorage` y el servidor no puede leerlo. Next.js prerenderiza la estructura de cada página y el navegador pide los datos a la API.
- **Un solo cliente HTTP** (`lib/api/client.ts`):
  - pone el token donde lo exige la API: `Authorization: Bearer` en los GET y campo `token` del body en POST, PUT, PATCH y DELETE;
  - convierte cualquier error en `ApiError`, con el mensaje y el `errorId` del backend;
  - ante un 401 de una petición autenticada, cierra la sesión.
- **Servicios** (`services/`): una función por endpoint de la API.
- **Lógica sin React** (`lib/products/`, `lib/auth/`): validación, conversión del formulario, estados y permisos. Son funciones puras con sus pruebas unitarias.

## Autenticación y sesión

- **Login:** `GET /auth/login?username=&password=`, como exige el enunciado. El formulario valida los campos obligatorios y muestra el mensaje de la API ("El usuario no existe", "Contraseña incorrecta").
- **Almacenamiento:**
  - Solo se guarda el **accessToken**, en `localStorage` (clave `upc-catalog.accessToken`), para mantener la sesión entre recargas.
  - La contraseña nunca se guarda y se borra del formulario después de cada intento.
  - La sesión se sincroniza entre pestañas: cerrar sesión en una la cierra en todas.
- **Rol:** el Front lo lee del token **sin verificar la firma** y solo para decidir qué mostrar. Quien valida firma, usuario y rol es la API.
- **Navegación:**
  - **Sin sesión, o con un token mal formado:** cualquier vista protegida redirige a `/login` y, después de iniciar sesión, se vuelve a la ruta pedida.
  - **Token rechazado por la API (401):** se cierra la sesión y el login avisa "Tu sesión terminó".
- **Cerrar sesión:** descarta el token y vuelve al login.
- **Secretos:** el Front no conoce `JWT_SECRET` ni envía `X-Jwt-Secret`.
- **Limitaciones** (impuestas por el enunciado):
  - un script inyectado (XSS) podría leer el token de `localStorage`;
  - el token no expira.

  Detalle en [`../ia/planes/10-frontend.md`](../ia/planes/10-frontend.md#limitaciones-del-token-en-localstorage-riesgo-r9).

## Pantallas

| Ruta                  | admin                               | manager              |
| --------------------- | ----------------------------------- | -------------------- |
| `/login`              | Inicio de sesión                    | Inicio de sesión     |
| `/products`           | Tabla, ver, editar, eliminar, nuevo | Tabla y ver          |
| `/products/[id]`      | Detalle, editar, eliminar           | Detalle              |
| `/products/new`       | Formulario de alta                  | "No tienes permisos" |
| `/products/[id]/edit` | Formulario de edición               | "No tienes permisos" |

El menú, los botones y las rutas se filtran con los permisos de `lib/auth/permissions.ts` (`products:read` para admin y manager; `products:write` solo para admin). Es una ayuda de navegación: quien decide es la API (401/403).

### Productos

- **Listado:**
  - **Columnas:** Id, UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación. Las fechas se muestran tal como las entrega la API, en UTC ISO.
  - **Presentación:** las descripciones largas se recortan a dos líneas, con el texto completo en el tooltip; en pantallas pequeñas la tabla se desplaza horizontalmente.
  - **Estados:** carga, vacío y error con "Reintentar".
  - **Sin paginación, filtros ni búsqueda:** el enunciado no los define.
- **Detalle:** todos los campos, incluida la auditoría, con enlace de regreso. Un 404 o un id inválido muestran "Producto no encontrado".
- **Alta y edición** (`POST /products` y `PUT /products/:id`):
  - **Categoría y SubCategoría:** salen de la API. Al cambiar la categoría se limpia la subcategoría y se recargan sus opciones.
  - **Auditoría:** se muestra y se envía. Las fechas son editables, con un botón "Ahora"; los usuarios son de solo lectura (los de la sesión). Al editar, la fecha y el usuario de alta tampoco se pueden cambiar.
  - **Errores:** los 400 y 409 de la API aparecen junto a su campo.
  - **Envíos:** uno solo, aunque se pulse varias veces.
  - **Al guardar:** se vuelve al listado actualizado con un mensaje de confirmación.
- **Eliminación** (`GET /products/:id/delete`, como exige el enunciado):
  - pide confirmación y hace una sola petición;
  - un 403 se muestra en el diálogo;
  - un 404 se informa como "ya no existía";
  - un 401 cierra la sesión.

### Validaciones del formulario

Son las mismas reglas que aplica la API (`lib/products/validation.ts`). Se revisan antes de enviar y el foco va al primer campo con error.

| Campo                            | Regla                                                                                                                                                                       |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UpcCode                          | Obligatorio; exactamente 12 dígitos; se envía como texto, así que conserva los ceros a la izquierda; no puede existir ya en el listado (salvo el propio producto al editar) |
| UpcDescription                   | Opcional; hasta 255 caracteres; vacía se envía como `null`                                                                                                                  |
| Categoría / SubCategoría         | Obligatorias; la subcategoría debe ser de la categoría elegida                                                                                                              |
| Fechas de alta y de modificación | Obligatorias; formato `YYYY-MM-DDTHH:mm:ssZ` (UTC) y fecha existente (rechaza `2026-02-30`)                                                                                 |
| Usuarios de auditoría            | El de la sesión, salvo "Dado de alta por" al editar, que conserva el guardado; hasta 100 caracteres                                                                         |

## Variables de entorno

| Variable              | Valor por defecto       | Uso                   |
| --------------------- | ----------------------- | --------------------- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000` | URL pública de la API |

Es la **única** variable. Todo lo que empieza con `NEXT_PUBLIC_` termina en el JavaScript que descarga el navegador, así que aquí no van secretos. El Front **no** conoce `JWT_SECRET` ni envía `X-Jwt-Secret` (desviaciones D-S1 y D-S2 en `ia/planes/02-matriz-decisiones.md`). El valor se incrusta en el build: si cambia, hay que volver a ejecutar `npm run build`.

## Scripts

| Script                            | Qué hace                                                   |
| --------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                     | Servidor de desarrollo en el puerto 3001                   |
| `npm run build` / `npm run start` | Build de producción y servidor en el puerto 3001           |
| `npm run typecheck`               | Genera los tipos de rutas de Next y ejecuta `tsc --noEmit` |
| `npm run lint`                    | ESLint (`eslint-config-next`)                              |
| `npm run format` / `format:check` | Prettier (misma configuración que `api/`)                  |
| `npm test`                        | Pruebas unitarias con `node:test` (`test/*.test.ts`)       |

## Pruebas

### Unitarias (`npm test`)

Son 87 pruebas con `node:test`, sin dependencias, sobre los módulos sin React. No necesitan la API ni la base de datos.

| Archivo                           | Pruebas | Cubre                                                                                              |
| --------------------------------- | ------- | -------------------------------------------------------------------------------------------------- |
| `test/token.test.ts`              | 9       | Lectura del token: forma, rol, algoritmo, `exp`                                                    |
| `test/request.test.ts`            | 12      | Token en Bearer o en el body según el método; sin `X-Jwt-Secret`; codificación del login           |
| `test/errors.test.ts`             | 8       | Mensajes de error de la API, `errorId` y errores de red                                            |
| `test/navigation.test.ts`         | 5       | Permisos por rol, menú y redirección segura tras el login                                          |
| `test/product-validation.test.ts` | 18      | UPC, obligatorios, longitudes, pertenencia y fechas                                                |
| `test/product-form.test.ts`       | 12      | Formulario ↔ body de la API y errores 400/409 por campo                                            |
| `test/product-state.test.ts`      | 23      | Categoría → SubCategoría, envíos y eliminaciones duplicados, estados del listado, acciones por rol |

### En navegador

Los componentes de React no tienen pruebas automatizadas propias. Se verificaron con un recorrido en Chrome headless sobre el **build de producción** y la **API real**, mediante un script de verificación que no forma parte del repositorio:

- **Etapa 6:** 32 comprobaciones (login, sesión y navegación por rol).
- **Etapa 7:** 57 comprobaciones (CRUD completo contra la base de pruebas).

Los resultados están en [`../ia/planes/10-frontend.md`](../ia/planes/10-frontend.md#recorrido-en-navegador-chrome-headless-api-real) y [`../ia/planes/11-frontend-crud.md`](../ia/planes/11-frontend-crud.md#funcional-en-navegador-57-de-57).

## Compilación para producción

```bash
npm ci
npm run build    # compila a .next/; NEXT_PUBLIC_API_URL se incrusta en este paso
npm run start    # sirve el build en http://localhost:3001
```

## Docker (opcional)

`Dockerfile` multietapa (Node 22 Alpine):

- La primera etapa compila con todas las dependencias.
- La imagen final lleva solo `.next/`, `next.config.ts` y las dependencias de producción, y ejecuta `next start -p 3001` con el usuario `node`.
- `.dockerignore` excluye `node_modules`, `.next`, `test` y **todos los `.env*`**. Si un `web/.env.local` entrara en la imagen, Next lo leería durante el build y podría imponerse sobre el argumento.

Se usa desde el servicio `web` de `docker-compose.yml`, con el perfil `app`, junto con la API:

```powershell
# desde la raíz del repositorio
docker compose --profile app up -d --build --wait api web   # Front en http://localhost:3001, API en :3000
```

- **URL de la API:** el navegador es quien llama a la API, así que `NEXT_PUBLIC_API_URL` es `http://localhost:${API_PORT}`, la URL publicada y no el host interno `api`. Se pasa como argumento de build: si cambia `API_PORT`, hay que volver a construir `web`.
- **Healthcheck:** `GET /login` con el `fetch` de Node cada 10 s. El servicio espera a que `api` esté sana.
- **Tamaño:** unos 875 MB, casi todo el paquete `next`. `output: 'standalone'` lo reduciría, pero exige cambiar `next.config.ts`.

Precauciones con la base de datos y los comandos para detener los servicios: [README raíz](../README.md#aplicación-completa-en-docker-opcional).

## Probar sin tocar los datos de desarrollo

Crear, editar y eliminar escriben en la base a la que apunte la API. Para probar sin modificar la base de desarrollo, levanta una segunda API sobre la base de pruebas y compila el Front contra ella.

La base `<base>_test` la crea y la migra `npm run test:node` en `api/`. Si las pruebas la dejaron vacía, cárgala con `db:load` apuntando a ella. Usa el usuario y la clave de tu `.env`:

```bash
# api/
DATABASE_URL=postgresql://<usuario>:<clave>@localhost:5432/productos_upc_test npm run db:load
PORT=3100 DATABASE_URL=postgresql://<usuario>:<clave>@localhost:5432/productos_upc_test npm run start:prod

# web/
NEXT_PUBLIC_API_URL=http://localhost:3100 npm run build && npm run start
```

Después, vuelve a compilar sin la variable para apuntar otra vez a `http://localhost:3000`.

## Estructura

```
src/
├─ app/                        rutas (App Router)
│  ├─ layout.tsx               raíz: estilos globales y SessionProvider
│  ├─ page.tsx                 "/" → /products o /login según la sesión
│  ├─ login/                   inicio de sesión
│  ├─ (app)/                   vistas autenticadas (el grupo no aparece en la URL)
│  │  ├─ layout.tsx            RequireAuth + AppShell
│  │  └─ products/             listado, [id] (detalle), [id]/edit y new (solo admin)
│  └─ not-found.tsx
├─ components/
│  ├─ ui/                      Button, TextField, SelectField, TextAreaField, Alert, Badge, Spinner, Icon
│  ├─ feedback/                EmptyState, FullPageLoader, ConfirmDialog
│  ├─ layout/                  AppShell, PageHeader, navigation.ts
│  ├─ auth/                    LoginForm, RequireAuth, RequirePermission
│  ├─ brand/                   BrandMark
│  └─ products/                ProductsList, ProductTable, ProductDetail, ProductForm, eliminación
├─ lib/
│  ├─ config.ts                NEXT_PUBLIC_API_URL
│  ├─ api/                     cliente HTTP, transporte del token, errores, useApiQuery
│  ├─ auth/                    sesión (contexto + localStorage), claims, permisos, redirección
│  ├─ products/                validación, formulario, reducers y estados (módulos puros)
│  └─ flash.ts                 mensaje de confirmación entre pantallas
├─ services/                   una función por endpoint de la API
└─ types/api.ts                contratos de la API
test/                          pruebas unitarias de los módulos puros (87)
```
