# 05: Criterios verificables por historia de usuario

Cada criterio indica **cómo verificarlo**. Se usan `$ADMIN` y `$MANAGER` para los tokens obtenidos en el login y `API=http://localhost:3000`.

## HU-01: Estructura del catálogo y carga inicial

| # | Criterio | Verificación | Origen |
|---|---|---|---|
| 1.1 | El esquema se crea con migraciones | `docker compose down -v && docker compose up -d && npm run db:migrate` termina sin errores | DoD |
| 1.2 | La relación Categoría → SubCategoría → Producto está garantizada en la base de datos | `\d products` muestra la FK compuesta. Insertar con SQL `BEB` + `LAC-LEC` falla con un error de FK | DoD, #1, #2 |
| 1.3 | Un producto tiene exactamente una subcategoría | `subcategory_code NOT NULL` y es columna única (no hay N:M) | #2 |
| 1.4 | La carga se ejecuta con un comando documentado | `npm run db:load` está en el README y termina con código 0 | DoD |
| 1.5 | Resumen con conteos | La salida muestra categorías **5**, subcategorías **17**, productos **109**, rechazadas **9**, duplicadas **1** y reemplazadas **1** | #4 |
| 1.6 | No se pierde ninguna fila | `SELECT count(*) FROM import_rows` = **120**. Cada rechazada tiene `reasons` no vacío | #3, D-I1 |
| 1.7 | Rechazos correctos | Las filas con source Id 103, 104, 105, 112, 113, 114, 115, 116 y 118 están en `rejected` con el motivo esperado | D-I6 |
| 1.8 | Duplicados resueltos | El UPC `731135748917` tiene la descripción "Jugo de Naranja Natural 1L" (Id 101). Hay una sola fila con UPC `778100434956` | D-I4, D-I5 |
| 1.9 | Normalización | El UPC `863794026546` (Id 107) existe. El Id 108 quedó en `LAC` / `LAC-YOG` | D-I3 |
| 1.10 | Ceros a la izquierda | `GET /products` incluye `"upcCode":"010433218194"` | D-U1 |
| 1.11 | Idempotencia | Una segunda ejecución de `db:load` muestra 0 creados y los conteos de las tablas no cambian | #5 |
| 1.12 | No se pisan las ediciones del CRUD | Editar un producto, eliminar otro y recargar: la edición persiste y el eliminado no reaparece | D-I11 |
| 1.13 | Usuarios listos | El login funciona con los dos usuarios. `password_hash` empieza con `$2b$` | #6, D-S3 |
| 1.14 | `/load` controlado | Con `LOAD_ENDPOINT_ENABLED=false` responde 404; con `true` responde 200 y el resumen | D-S12 |

## HU-02: Gestión de productos (CRUD)

| # | Criterio | Verificación | Origen |
|---|---|---|---|
| 2.1 | Listado completo | La pantalla `/products` como admin muestra 109 filas con UpcDescription, UpcCode, Categoría, SubCategoría, fecha de alta y fecha de modificación en formato `YYYY-MM-DDTHH:mm:ssZ` | #1 |
| 2.2 | Detalle | `GET /products/:id` devuelve 200 con todos los campos; la pantalla de detalle los muestra | #2 |
| 2.3 | 404 claro | `GET`, `PUT`, `PATCH`, `GET …/delete` y `DELETE` sobre `/products/999999` responden 404 con "Producto 999999 no existe" | #3 |
| 2.4 | Obligatorios (API) | Un POST sin `upcCode` responde 400 y `message` nombra el campo. Lo mismo con `categoryCode` y `subCategoryCode` | #4 |
| 2.5 | Obligatorios (Front) | Al enviar el formulario vacío, no sale ninguna petición (pestaña Network) y aparece el mensaje en cada campo | #4 |
| 2.6 | UPC inválido | `upcCode:"12345"` o `"32871O122691"` responde 400 | D-U1 |
| 2.7 | UPC duplicado (API) | Un POST con UPC existente responde **409** "El UPC ya existe" | #5, D-E4 |
| 2.8 | UPC duplicado (Front) | El formulario avisa antes de enviar (el pre-chequeo usa `GET /products`) | #5 |
| 2.9 | Pertenencia | Un POST con `BEB` + `LAC-LEC` responde 400. En el Front, los selects solo ofrecen las subcategorías de la categoría elegida | #6 |
| 2.10 | Auditoría enviada | El payload del formulario incluye `dateAdded`, `addedBy`, `updatedDate` y `modifiedBy`; se persisten tal cual | #7 |
| 2.11 | Confirmación tras guardar | Mensaje de éxito y regreso al listado ya actualizado | #7 |
| 2.12 | Confirmación al eliminar | Aparece un diálogo; al cancelar no se hace la petición; al confirmar, el producto desaparece del listado | #8 |
| 2.13 | Token en el body | Las peticiones de crear, editar y eliminar (DELETE) llevan `token` en el body. POST sin `token` responde 401 | #9 |
| 2.14 | Errores inesperados | Al forzar un error (por ejemplo, con la base de datos detenida), la respuesta trae `errorId` y un mensaje, **sin** stack ni SQL; el log del servidor tiene el detalle con el mismo `errorId` | #10, D-S4 |

## HU-03: Autenticación

| # | Criterio | Verificación | Origen |
|---|---|---|---|
| 3.1 | Login válido | `curl "$API/auth/login?username=admin@prueba.local&password=Admin123!"` responde 200 `{accessToken}`. En jwt.io: `alg: HS256`, payload con `role: "admin"` y sin `exp` | #1, DoD |
| 3.2 | El secreto es del servidor | Login con `-H "X-Jwt-Secret: otro"`: el token **solo** valida con el `JWT_SECRET` del servidor. Un token firmado a mano con otra clave y `role: admin` responde 401 | D-S1 |
| 3.3 | Usuario inexistente | 401 "El usuario no existe" | #2 |
| 3.4 | Contraseña incorrecta | 401 "Contraseña incorrecta" | #2 |
| 3.5 | Sin token o con token inválido | `GET /products` y `GET /categories` sin header, o con `Bearer abc`, responden 401 | #3 |
| 3.6 | Sesión persistente | Tras el login, `localStorage` contiene el token; al recargar se sigue en `/products` | #4 |
| 3.7 | El Front no expone el secreto | Buscar `JWT_SECRET` y el valor del secreto en `web/.next/static` da 0 resultados | D-S2 |
| 3.8 | Logout | Al cerrar sesión se borra el token de localStorage y se redirige a `/login`. Entrar a `/products` sin sesión redirige a `/login` | #6 |
| 3.9 | CORS | La respuesta incluye `Access-Control-Allow-Origin: *`; el Front en el puerto 3001 consume la API del 3000 sin errores | Notas |

## HU-04: Consulta de productos (rol manager)

| # | Criterio | Verificación | Origen |
|---|---|---|---|
| 4.1 | Listado como manager | Al iniciar sesión como manager, `/products` muestra la misma tabla | #1 |
| 4.2 | Detalle como manager | El detalle es accesible | #2 |
| 4.3 | Sin acciones de escritura | No se ven los botones Crear, Editar ni Eliminar. Ir directo a `/products/new` redirige o muestra "Sin permisos" | #3 |
| 4.4 | 403 en la API | POST, PUT, PATCH y DELETE con `token: $MANAGER` responden **403**; `GET /products/1/delete` con `Bearer $MANAGER` responde **403** | #4, DoD |
| 4.5 | Los mismos endpoints | El manager usa los mismos `GET /products`, `/products/:id` y `/categories` | Notas |

## Entregables generales

| # | Criterio | Verificación |
|---|---|---|
| G.1 | Repositorio público | El enlace abre sin sesión |
| G.2 | Commits incrementales | `git log --oneline` muestra más de 25 commits con formato convencional |
| G.3 | `ia/` completa | Contiene `README.md`, `prompts/` y `planes/`, con la tabla de aceptado, modificado y descartado |
| G.4 | README | Partiendo de un clon limpio, con solo los pasos del README quedan funcionando la base de datos, la API, la carga y el Front |
| G.5 | Variables de entorno | `.env` **no** está versionado (`git ls-files .env` sale vacío). `.env.example` está versionado y el README explica `cp .env.example .env` (D-S13 actualizado) |
| G.6 | Supuestos y decisiones | El README lista cada desviación (D-S1, D-S2, D-S3, D-S4, D-U1) con su justificación |

## Extras (solo después de completar G y HU-01 a HU-04)

| HU | Criterio | Verificación |
|---|---|---|
| E1 | Tests con Jest | `npm test` en `api/` pasa y cubre obligatorios, UPC único, login (los 3 casos) y 403 del manager |
| E2 | Salud | `GET /health` responde `{status:"ok", info:{database:{status:"up"}}}`; con la base de datos detenida responde 503. `docker compose ps` muestra la API `healthy` |
| E3 | Select dependiente | Al cambiar la categoría se recargan las subcategorías y se limpia la selección anterior |

## Estado tras la Etapa 7

Estado real de cada criterio y dónde se verificó. **Cumple** = verificado con una prueba ejecutada; **Parcial** = cumple con una limitación documentada; **Pendiente** = corresponde a una etapa posterior.

| Criterio | Estado | Evidencia |
|---|---|---|
| 1.1 a 1.14 (HU-01) | Cumple | Etapa 3: pruebas del importador (`npm run test:import`) y verificación manual de la carga. No se volvieron a ejecutar en la Etapa 7 (sin cambios en `api/`) |
| 2.1 Listado completo | Cumple | Navegador: 109 filas con las columnas del PDF y fechas `YYYY-MM-DDTHH:mm:ssZ` |
| 2.2 Detalle | Cumple | API: Etapa 5. Front: navegador (`/products/1`) |
| 2.3 404 claro | Cumple | API: Etapa 5 (todas las rutas). Front: navegador (`/products/999999` → "Producto 999999 no existe"; eliminar un producto ya borrado → "ya no existía") |
| 2.4 Obligatorios (API) | Cumple | Etapa 5 (`test:products`) |
| 2.5 Obligatorios (Front) | Cumple | Navegador: formulario vacío → mensaje en cada campo y 0 POST. Unitarias |
| 2.6 UPC inválido | Cumple | API: Etapa 5. Front: unitarias (`12345`, `32871O122691`, dígitos no ASCII) y navegador |
| 2.7 UPC duplicado (API) | Cumple | Etapa 5. Navegador: 409 real mostrado junto al UPC |
| 2.8 UPC duplicado (Front) | Cumple | Navegador: aviso antes de enviar con el listado de `GET /products`, sin POST |
| 2.9 Pertenencia | Cumple | API: Etapa 5. Front: los selects solo ofrecen las subcategorías de la categoría (navegador) y la validación lo comprueba (unitarias) |
| 2.10 Auditoría enviada | Cumple | Navegador: el body del POST y del PUT lleva las cuatro columnas tal como se ven. Los usuarios son los de la sesión (D-S11) |
| 2.11 Confirmación tras guardar | Cumple | Navegador: mensaje y listado actualizado (110) |
| 2.12 Confirmación al eliminar | Cumple | Navegador: diálogo; cancelar → 0 peticiones; confirmar → desaparece |
| 2.13 Token en el body | Cumple | Navegador: POST y PUT con `token` en el body. La eliminación usa `GET /products/:id/delete` con Bearer (§9, D-E1); `DELETE` con `body.token` existe en la API pero el Front no lo usa |
| 2.14 Errores inesperados | Parcial | API: formato con `errorId` (Etapa 1/5). Front: muestra el `errorId` en los 5xx (unitarias). No se forzó un 5xx real deteniendo la base de datos |
| 3.1 a 3.5 | Cumple | Etapas 4 y 6 |
| 3.6 Sesión persistente | Cumple | Etapa 6 (navegador) |
| 3.7 Secreto fuera del Front | Cumple | Etapas 6 y 7: 0 coincidencias en `web/.next/static` |
| 3.8 Logout | Cumple | Etapa 6 (navegador) |
| 3.9 CORS | Cumple | El Front en otro puerto consume la API (Etapas 6 y 7) |
| 4.1 Listado como manager | Cumple | Navegador |
| 4.2 Detalle como manager | Cumple | Navegador |
| 4.3 Sin acciones de escritura | Cumple | Navegador: sin Nuevo, Editar ni Eliminar; `/products/new` y `/products/1/edit` → "No tienes permisos" |
| 4.4 403 en la API | Cumple | Etapa 5 (todas las mutaciones). Etapa 7: `GET /products/1/delete` con token de manager → 403 |
| 4.5 Mismos endpoints | Cumple | El Front usa los mismos servicios para ambos roles |
| G.1 Repositorio público | Pendiente | Push en la etapa de cierre |
| G.2 Commits incrementales | Cumple | `git log` |
| G.3 `ia/` completa | Cumple | Se actualiza en cada etapa |
| G.4 README | Parcial | Etapa 8: la documentación está completa (README raíz, `api/README.md` y `web/README.md`, commits `3820f73` y `ab48637`). **No se ha verificado** el arranque desde un clon limpio siguiendo solo el README |
| G.5 `.env` fuera de Git | Cumple | `git ls-files` solo lista `.env.example` y `web/.env.example` |
| G.6 Supuestos y decisiones | Cumple | Etapa 8: la sección "Supuestos y decisiones" del README raíz lista las desviaciones D-S1, D-S2, D-S3, D-S4 y D-U1 con su justificación (commit `3820f73`) |
| E1 Jest | Parcial | Las pruebas existen con `node:test` (API 136 tras la Etapa 9, Front 87). Jest no corre en este equipo (bitácora, Etapa 3) |
| E2 `/health` | Parcial | **Etapa 9.** Cumple: 200 con el body del criterio (integración contra `productos_upc_test`); 503 real con la consulta fallida o vencida (unitarias e integración con `DataSource.query` sustituido); público; sin fugas; el comando del healthcheck devuelve 0 dentro de la imagen. **Sin verificar:** 503 con PostgreSQL detenido de verdad y `docker compose ps` mostrando `api (healthy)`, porque el puerto 3000 estaba ocupado y no se levantó el servicio (requiere autorización) |
| E3 Select dependiente | Cumple | Navegador y unitarias: al cambiar la categoría se recargan las subcategorías y se limpia la selección |
