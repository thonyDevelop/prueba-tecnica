# 09: API de productos y catálogo (Etapa 5)

Las decisiones de referencia están en [02-matriz-decisiones.md](02-matriz-decisiones.md): D-E1 a D-E7, D-S10, D-S11 y D-U1. La autenticación se describe en [08-autenticacion.md](08-autenticacion.md).

## Matriz de endpoints

| Método | Ruta | Token | Rol | Body / parámetros | Respuesta | Errores | Origen |
|---|---|---|---|---|---|---|---|
| GET | `/products` | Bearer | admin, manager | — | 200 `Product[]` (los 109+, ordenados por id) | 401 | §9, HU-02 #1, HU-04 #1 |
| GET | `/products/:id` | Bearer | admin, manager | `:id` entero positivo | 200 `Product` | 400 id inválido, 401, 404 | §9, HU-02 #2 y #3 |
| POST | `/products` | `body.token` | admin | `upcCode`*, `categoryCode`*, `subCategoryCode`*, `upcDescription`, `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy` | 201 `Product` | 400, 401, 403, 409 | §9, HU-02 #4 a #7 y #9 |
| PUT | `/products/:id` | `body.token` | admin | Igual que POST (reemplazo completo) | 200 `Product` | 400, 401, 403, 404, 409 | §9 |
| PATCH | `/products/:id` | `body.token` | admin | Cualquier subconjunto de los campos de POST | 200 `Product` | 400, 401, 403, 404, 409 | §9 |
| GET | `/products/:id/delete` | Bearer (es un GET; D-E1) | admin | — | 200 `{ deleted: true, id }` | 400, 401, 403, 404 | §9, HU-02 #8 |
| DELETE | `/products/:id` | `body.token` | admin | — | 200 `{ deleted: true, id }` | 400, 401, 403, 404 | D-E1 (agregado; §9 lo permite) |
| GET | `/categories` | Bearer | admin, manager | — | 200 `[{ code, name }]` | 401 | §9, HU-02 #6 |
| GET | `/categories/:categoryCode/subcategories` | Bearer | admin, manager | código (se normaliza) | 200 `[{ code, categoryCode, name }]` | 401, 404 | §9, HU-02 #6 |

\* Obligatorio.

`Product`:

```json
{ "id": 21, "sourceId": 102, "upcCode": "010433218194", "upcDescription": "Agua Mineral 1.5L",
  "categoryCode": "BEB", "subCategoryCode": "BEB-AGU",
  "dateAdded": "2026-03-10T15:20:00Z", "updatedDate": "2026-04-02T18:45:00Z",
  "addedBy": "mrivera", "modifiedBy": "mrivera" }
```

**Lo que el PDF no define y por lo tanto no se implementó:** paginación, filtros, búsqueda y ordenamiento configurable. `GET /products` devuelve **todos** los productos, porque HU-02 #1 pide "todos" y HU-02 #5 pide que el Front revise los UPC contra el listado completo. El orden por `id` es solo para que la respuesta sea estable.

## Permisos por rol

| Operación | admin | manager | Sin token / token inválido |
|---|---|---|---|
| Listar y ver el detalle de productos | ✔ | ✔ | 401 |
| Listar categorías y subcategorías | ✔ | ✔ | 401 |
| Crear, editar (PUT/PATCH) y eliminar (GET `/delete` o DELETE) | ✔ | **403**, sin efectos | 401 |

El rol efectivo es el de la base de datos (D-S14). Enviar un `role` en el body no tiene efecto.

## Validaciones y reglas de negocio

| Regla | Dónde se aplica | Resultado |
|---|---|---|
| `upcCode`, `categoryCode` y `subCategoryCode` obligatorios (§6) | DTO | 400 con un mensaje por campo (`"upcCode es obligatorio"`) |
| UPC: texto de exactamente 12 dígitos, con los ceros a la izquierda (D-U1) | DTO (`UPC_PATTERN`) + CHECK en la base | 400 (`"upcCode debe tener exactamente 12 dígitos numéricos"`) |
| UPC único (§6) | Servicio + UNIQUE en la base | 409 `"El UPC … ya existe"`. Si dos peticiones compiten, el filtro traduce el error 23505 de PostgreSQL a 409 |
| Categoría y subcategoría existen y se corresponden (§6) | Servicio (`CatalogService`) + FK compuesta | 400: `"La categoría X no existe"`, `"La subcategoría Y no existe"` o `"La subcategoría Y no pertenece a la categoría X"` |
| Longitudes (descripción 255, categoría 20, subcategoría 30, usuarios 100) | DTO, con los mismos `FIELD_LIMITS` que la carga del CSV | 400 |
| Fechas `YYYY-MM-DDTHH:mm:ssZ` válidas (rechaza `2026-02-30`) | DTO (`@IsIsoUtcDate`, que reutiliza `parseIsoUtc`) | 400 |
| Normalización: `trim` en todos los campos; códigos en mayúsculas; descripción vacía → NULL | DTO | Igual que en la carga (D-I3) |
| Campos no declarados (`id`, `sourceId`, `role`, `token`…) | `ValidationPipe` con `whitelist` | Se descartan; el cliente no puede fijarlos |
| PATCH: un obligatorio presente con `null` o `""` | DTO (`ValidateIf`) | 400 |
| PUT: descripción ausente | Servicio | Se guarda NULL (reemplazo completo) |
| `:id` no numérico o ≤ 0 / mayor que INTEGER | `ParseIdPipe` | 400 / 404, sin llegar a PostgreSQL |

### Campos de auditoría (D-S11, actualizada en esta etapa)

| Campo | Al crear | Al editar |
|---|---|---|
| `addedBy` | Siempre el usuario autenticado. Si el body trae otro: **400** | No cambia. Si el body trae otro valor: **400** |
| `modifiedBy` | Siempre el usuario autenticado. Si el body trae otro: **400** | Siempre el usuario autenticado. Si el body trae otro: **400** |
| `dateAdded` | La del formulario (HU-02 #7) o la hora del servidor | No cambia. Si el body trae otro valor: **400** |
| `updatedDate` | La del formulario o la hora del servidor | La del formulario o la hora del servidor |

El usuario autenticado se lee de la base de datos en cada petición, así que nadie puede registrar una operación a nombre de otro. Reenviar los valores ya guardados, como hace un formulario que muestra lo que ve el usuario, está permitido.

**Riesgo que queda:** las fechas las envía el cliente, porque así lo exige HU-02 #7. Un admin podría poner una `updatedDate` arbitraria, pero nunca puede cambiar el autor ni la fecha de alta.

## Arquitectura

```
products/
├─ products.controller.ts   rutas, @Roles('admin') en las mutaciones, ParseIdPipe
├─ products.service.ts      reglas: UPC único, clasificación, PUT/PATCH, eliminación
├─ product-audit.ts         reglas de auditoría (funciones puras)
├─ product-response.ts      entidad → JSON del contrato (fechas ISO, camelCase)
└─ dto/
   ├─ product-fields.ts      decoradores por campo (una sola definición)
   ├─ create-product.dto.ts  POST y PUT
   └─ patch-product.dto.ts   PATCH
catalog/
├─ catalog.controller.ts    GET /categories y subcategorías
└─ catalog.service.ts       consultas; lo usa ProductsService para validar
common/
├─ pipes/parse-id.pipe.ts
└─ validators/is-iso-utc-date.ts
```

Las reglas compartidas no se duplican: los límites salen de `FIELD_LIMITS`, que se valida contra `information_schema`; el formato de UPC de `UPC_PATTERN`; y las fechas de `parseIsoUtc`, la misma función que usa la carga.

Cada operación hace **una sola escritura** (INSERT, UPDATE o DELETE), así que no hacen falta transacciones explícitas. La integridad final la garantizan las restricciones de PostgreSQL: UNIQUE, CHECK y la FK compuesta.

## Pruebas

```bash
cd api
npm run test:products   # 46 pruebas (requiere PostgreSQL)
npm run test:node       # las 126 (importador 43 + autenticación 37 + productos 46)
```

| Archivo | Tipo | Pruebas |
|---|---|---|
| `test/products/products.unit.test.ts` | Unitarias | 16: auditoría, `ParseIdPipe`, DTOs |
| `test/products/products.integration.test.ts` | Integración HTTP sobre `productos_upc_test` con la carga real | 30 |

La suite de integración guarda el estado de la **base de desarrollo** al empezar (conteos y un `md5` de todos los productos) y comprueba al terminar que no cambió. También verifica con `current_database()` que está leyendo de verdad la base de desarrollo. Un primer intento comparaba por error la base de pruebas consigo misma; está explicado en la bitácora.
