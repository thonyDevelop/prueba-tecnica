# 11: CRUD de productos en el Front (Etapa 7)

Base: [10-frontend.md](10-frontend.md) (sesión, cliente HTTP y layout) y [09-api-productos.md](09-api-productos.md) (contrato). Decisiones nuevas: D-F9 a D-F15 en [02-matriz-decisiones.md](02-matriz-decisiones.md). Estado por historia de usuario: [05-criterios-terminado.md](05-criterios-terminado.md#estado-tras-la-etapa-7).

**Sin cambios en `api/`, en el esquema ni en `docker-compose.yml`.** No se encontró ningún defecto del backend que impidiera cumplir el contrato.

## Pantallas

| Ruta | admin | manager | Endpoints |
|---|---|---|---|
| `/products` | Tabla, Ver, Editar, Eliminar, "Nuevo producto" | Tabla y Ver; insignia "Modo solo consulta" | `GET /products`, `GET /products/:id/delete` |
| `/products/[id]` | Detalle, Editar, Eliminar | Detalle | `GET /products/:id`, `GET /products/:id/delete` |
| `/products/new` | Formulario de alta | "No tienes permisos" | `GET /categories`, `GET /categories/:code/subcategories`, `GET /products`, `POST /products` |
| `/products/[id]/edit` | Formulario de edición | "No tienes permisos" (no se pide el producto) | Los anteriores + `GET /products/:id`, `PUT /products/:id` |

### Listado (HU-02 #1, HU-04 #1)

- Columnas: Id, UpcDescription, UpcCode, Categoría, SubCategoría, Fecha de alta, Fecha de modificación y acciones. Los usuarios de auditoría están en el detalle: HU-02 #1 no los pide en la tabla.
- Las fechas se muestran **tal como las entrega la API** (`YYYY-MM-DDTHH:mm:ssZ`), sin convertirlas a hora local, como pide el criterio 2.1.
- Descripciones largas: dos líneas (`line-clamp`) y el texto completo en el atributo `title` y en el detalle. Una descripción vacía se muestra como "Sin descripción".
- Responsive: la tabla se desplaza dentro de su contenedor (`min-width: 1060px`) sin desbordar la página.
- Estados: filas de relleno al cargar, vacío (con "Nuevo producto" para admin), error con "Reintentar".
- **Sin paginación, filtros ni búsqueda** (D-E7): el PDF no los pide y HU-02 #5 usa el listado completo.

### Detalle (HU-02 #2, HU-04 #2)

Todos los campos del contrato: Id, UpcCode, Id del CSV de origen, UpcDescription, Categoría, SubCategoría, fechas y usuarios de alta y modificación. Para un 404 o un id inválido (400) muestra "Producto no encontrado" con el mensaje de la API y un enlace al listado. Los demás errores ofrecen reintentar.

### Alta y edición (HU-02 #4 a #7, HU-E3)

| Campo | Alta | Edición | Validación en el Front (igual que la API) |
|---|---|---|---|
| UpcCode * | Editable | Editable | 12 dígitos ASCII como texto; duplicado contra `GET /products` (excepto el propio producto) |
| UpcDescription | Editable | Editable | Opcional, ≤ 255 puntos de código; vacía → `null` |
| Categoría * | Lista de `GET /categories` | Igual | Obligatoria |
| SubCategoría * | Lista de `GET /categories/:code/subcategories` | Igual | Obligatoria y de la categoría elegida |
| Fecha de alta * | Editable, propuesta con la hora actual | **Solo lectura** (valor guardado) | `YYYY-MM-DDTHH:mm:ssZ` con ida y vuelta (rechaza `2026-02-30`) |
| Fecha de modificación * | Editable, hora actual | Editable, hora actual | Igual |
| Dado de alta por | Solo lectura: usuario de la sesión | **Solo lectura**: valor guardado | ≤ 100 |
| Modificado por | Solo lectura: usuario de la sesión | Solo lectura: usuario de la sesión | ≤ 100 |

- **Categoría → SubCategoría:** al cambiar la categoría se vacía la subcategoría y se piden sus opciones. Mientras cargan, la lista está deshabilitada. Si falla, se ofrece reintentar. Una respuesta tardía de una categoría anterior se ignora.
- **Body enviado:** los 8 campos (HU-02 #7) más `token`, que agrega el cliente HTTP (D-S10). El alta usa `POST`; la edición, `PUT` (reemplazo completo, D-E2). En la edición, `dateAdded` y `addedBy` se reenvían con el valor guardado, que la API acepta.
- **Errores de la API:** los 400 de validación (`"upcCode …"`, `"La subcategoría …"`) y el 409 (`"El UPC … ya existe"`) se muestran junto a su campo, y el foco va al primero. 403, 404, 5xx (con `errorId`) y los errores de red se muestran como mensaje general.
- **Envíos duplicados:** el reducer solo acepta enviar desde `editing`, una referencia síncrona bloquea el segundo clic antes del re-render, y los campos quedan deshabilitados (`<fieldset disabled>`) mientras se guarda.
- **Confirmación:** al guardar se vuelve a `/products`, que se consulta de nuevo, y aparece "Producto con UPC … creado/actualizado." (mensaje en memoria, D-F13).

### Eliminación (HU-02 #8)

- Solo admin, desde el listado y desde el detalle, con `GET /products/:id/delete` y `Authorization: Bearer` (§9, D-E1). **No se usa** `DELETE /products/:id`.
- Diálogo `<dialog>` nativo: atrapa el foco y Escape cancela, salvo durante la petición. No se llama a la API hasta confirmar.
- Una eliminación a la vez: los demás botones se deshabilitan, el reducer ignora una segunda confirmación y una referencia síncrona bloquea el doble clic.
- **403:** el mensaje de la API se muestra en el diálogo y no se elimina nada. **404:** "ya no existía" y se quita del listado. **401:** el cliente cierra la sesión y el login avisa. **Éxito:** se quita la fila sin recargar la tabla y aparece la confirmación. Desde el detalle se vuelve al listado.

## Arquitectura añadida

```
lib/products/            (módulos puros, probados con node:test)
├─ validation.ts         reglas del formulario (espejo de los DTOs de la API)
├─ form.ts               formulario ↔ body de la API; errores de la API → campos
├─ form-reducer.ts       estado del formulario: selects dependientes y envío único
├─ delete-reducer.ts     confirmación y eliminación única
└─ list-view.ts          estados del listado; índice UPC → id
lib/flash.ts             mensaje de confirmación entre pantallas (en memoria)
services/products.service.ts   getProduct, createProduct, updateProduct (PUT), deleteProduct (GET …/delete)
components/products/
├─ ProductsList, ProductTable         listado
├─ ProductDetail, ProductDetailRoute  detalle
├─ ProductForm, ProductFormViews      alta y edición
├─ useProductDeletion, DeleteProductDialog
└─ products.module.css
components/feedback/ConfirmDialog     <dialog> reutilizable
components/ui/FormField               SelectField y TextAreaField
```

Las rutas dinámicas leen el `id` con `useParams` en el cliente (D-A4). Next las marca como *Partial Prerender*: la cáscara es estática y el contenido se resuelve en el navegador.

## Pruebas

### Unitarias (`npm test`, node:test): 87 de 87

| Archivo | Pruebas | Cubre |
|---|---|---|
| `test/product-validation.test.ts` | 18 | UPC (ceros, largos, letras, dígitos no ASCII, duplicados, el propio UPC al editar); obligatorios; longitudes en puntos de código; pertenencia; fechas válidas e inválidas; `toIsoUtc` |
| `test/product-form.test.ts` | 12 | Formularios iniciales; body de la API (UPC texto, trim, mayúsculas, `null`, sin token/id/rol); errores 400/409/403/404/5xx → campos o mensaje general |
| `test/product-state.test.ts` | 23 | Categoría → SubCategoría (limpia, recarga, respuestas tardías, reintento); envíos duplicados; eliminación (confirmar, cancelar, no repetir, errores); estados carga/error/vacío/tabla; acciones por rol |
| Etapa 6 | 34 | Sesión, transporte del token, errores, navegación |

Los componentes de React no tienen pruebas automatizadas propias (sin Testing Library ni jsdom, D-F8). Su comportamiento se verificó en el navegador.

### Funcional en navegador: 57 de 57

Script CDP propio (Chrome headless, fuera del repositorio) sobre el **build de producción** contra una **API real conectada a `productos_upc_test`**:

- Una segunda instancia de la API con Node 22.23.5, `PORT=3100` y `DATABASE_URL=…/productos_upc_test`. Antes de escribir se comprobó en `pg_stat_activity` que sus conexiones iban a `productos_upc_test`.
- El Front se compiló con `NEXT_PUBLIC_API_URL=http://localhost:3100` solo para esta prueba y luego se recompiló con el valor por defecto.
- **La base de desarrollo no cambió:** 109 productos y el mismo `md5` de todas las filas antes y después (`eb4150639ee0624da18fbcce598673a4`).
- La base de pruebas quedó otra vez con 109 productos: el script elimina lo que crea.

Qué se comprobó, en resumen:
- Listado con 109 filas reales, columnas del PDF, `010433218194` con su cero, fechas ISO y descripción recortada.
- Detalle, 404 y id inválido.
- Alta: obligatorios sin llamar a la API, foco, UPC corto y duplicado, subcategorías reales por categoría, limpieza al cambiar, fecha inexistente, usuarios de solo lectura. **Tres clics → un POST.** Token en el body, sin `Authorization` ni `X-Jwt-Secret`. Confirmación y listado con 110.
- 409 real de la API junto al UPC (otro usuario creó el UPC después de abrir el formulario).
- Edición: precarga, inmutables, limpieza de la subcategoría, mismas validaciones. **Dos clics → un PUT.** Body con la auditoría guardada. Cambios en el listado y el detalle.
- Eliminación: confirmación sin petición, cancelar, otros botones bloqueados. **Tres clics → un GET `/delete`** con Bearer. La fila desaparece.
- Eliminación desde el detalle de un producto que otro ya borró: 404 → "ya no existía".
- **403 y 401 al eliminar:** respuesta de la API **simulada con CDP** (`Fetch.fulfillRequest`, con el cuerpo de error real del backend), porque desde la interfaz no se puede provocar: el manager no ve el botón y un token alterado da 401 en cualquier GET. 403 → mensaje en el diálogo y no se elimina nada; 401 → sesión cerrada.
- Manager: listado y detalle sin acciones de escritura; `/products/new` y `/products/1/edit` → "No tienes permisos". La API real responde 403 a `GET /products/1/delete` con su token.
- Móvil (390 px): la tabla se desplaza dentro de su contenedor.
- 0 eventos de consola.

### Calidad

Con Node 22.23.5 (`node -v` comprobado en `api/` y `web/`): `npm ci` (0 vulnerabilidades), typecheck, ESLint (0 avisos), Prettier, 87/87 pruebas y build de producción. El valor de `JWT_SECRET` y el texto `X-Jwt-Secret` no aparecen en `web/.next/static`.

## Limitaciones

| # | Limitación | Motivo |
|---|---|---|
| L1 | El pre-chequeo de UPC duplicado usa el listado cargado al abrir el formulario; un UPC creado después solo lo detecta la API (409, que se muestra en el campo) | Es lo que pide HU-02 #5; la API y el índice UNIQUE son la garantía |
| L2 | 403 al eliminar o guardar solo se probó con una respuesta simulada | No se puede provocar desde la interfaz sin cambiar el backend |
| L3 | Las fechas de auditoría se escriben a mano en formato ISO (con botón "Ahora"), sin selector de fecha | `datetime-local` trabaja en hora local y sin la `Z`; convertirla introduce errores de zona horaria. El PDF exige el formato UTC exacto |
| L4 | El mensaje de confirmación vive en memoria: se pierde si se recarga la página justo después de guardar | No se guarda nada más en el navegador aparte del token |
| L5 | Sin pruebas automatizadas de componentes React | D-F8: sin dependencias nuevas; cubiertas por la prueba en navegador |
| L6 | Los campos del formulario se llaman como en el PDF (`UpcCode`, `UpcDescription`) | Coherencia con el enunciado y con la tabla |
