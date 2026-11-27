# Front: Catálogo de productos UPC

Next.js 16 (App Router) + React 19 + TypeScript. Consume la API NestJS de `../api`. El detalle de la arquitectura y las decisiones está en [`../ia/planes/10-frontend.md`](../ia/planes/10-frontend.md).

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

Producción: `npm run build && npm run start` (también en el puerto 3001).

Credenciales de prueba: `admin@prueba.local` / `Admin123!` (administrador) y `manager@prueba.local` / `Manager123!` (solo consulta).

## Pantallas

| Ruta                  | admin                               | manager              |
| --------------------- | ----------------------------------- | -------------------- |
| `/login`              | Inicio de sesión                    | Inicio de sesión     |
| `/products`           | Tabla, ver, editar, eliminar, nuevo | Tabla y ver          |
| `/products/[id]`      | Detalle, editar, eliminar           | Detalle              |
| `/products/new`       | Formulario de alta                  | "No tienes permisos" |
| `/products/[id]/edit` | Formulario de edición               | "No tienes permisos" |

La interfaz oculta lo que el rol no puede hacer, pero quien decide es la API (401/403). Eliminar usa `GET /products/:id/delete`, como exige el PDF, después de un diálogo de confirmación.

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

## Probar sin tocar los datos de desarrollo

Crear, editar y eliminar escriben en la base a la que apunte la API. Para probar sin modificar `productos_upc`, levanta una segunda API sobre la base de pruebas (la que usan las pruebas de `api/`) y compila el Front contra ella:

```bash
# api/ (la base productos_upc_test debe tener la carga: DATABASE_URL=…_test npm run db:load)
PORT=3100 DATABASE_URL=postgresql://prueba:prueba123@localhost:5432/productos_upc_test npm run start:prod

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
