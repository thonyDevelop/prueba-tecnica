# Prompt 11: Etapa 7 (CRUD de productos en el Front)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** [../planes/11-frontend-crud.md](../planes/11-frontend-crud.md) · Bitácora: [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección Etapa 7) · Cumplimiento: [../planes/05-criterios-terminado.md](../planes/05-criterios-terminado.md#estado-tras-la-etapa-7)

El prompt llegó en dos partes: la primera se cortó en la sección 6. La IA hizo solo la revisión inicial, presentó el plan, avisó del corte y esperó la continuación antes de modificar archivos.

## Parte 1

````text
Inicia la **Etapa 7: CRUD de productos en el frontend** del proyecto UPC Product Catalog.

## 1. Contexto

Etapas 0 a 6 terminadas y aprobadas.

Último commit: `66443be`.

Frontend:
- Next.js 16.4.
- React + TypeScript.
- App Router.
- CSS Modules.
- Cliente API centralizado.
- Contexto de sesión con JWT en localStorage.

Backend:
- NestJS.
- PostgreSQL 16.
- API CRUD de productos terminada y probada.
- Roles admin y manager.
- JWT y guards implementados.

Node oficial: 22.23.5.

## 2. Revisión inicial

Antes de modificar archivos:

1. Comprueba `git status` y el último commit.
2. Lee el PDF y las historias de usuario relacionadas con el CRUD.
3. Revisa `ia/`, especialmente las etapas 5 y 6.
4. Inspecciona todos los componentes existentes de `web/`.
5. Revisa los contratos reales de los endpoints del backend.
6. Verifica que la API esté disponible y comprueba la versión de Node utilizada.
7. Presenta brevemente el plan de implementación.

No modifiques `api/`, salvo que encuentres un defecto real que impida cumplir el contrato. Si ocurre, detente y explica el problema antes de modificarlo.

## 3. Listado de productos

Implementa en `/products`:

- Tabla de productos conectada a la API real.
- Columnas según el PDF.
- Identificador y UPC.
- Descripción.
- Categoría y subcategoría.
- Fechas correspondientes.
- Información de auditoría si la historia de usuario la exige.
- Acciones disponibles según el rol.

La tabla debe tener:
- Encabezados claros.
- Diseño responsive.
- Estados de carga.
- Estado sin resultados.
- Manejo de errores.
- Botón de reintento.
- Presentación adecuada cuando existan descripciones largas.

No inventes paginación, filtros ni búsqueda que no estén solicitados.

## 4. Detalle del producto

Implementa la visualización del detalle de un producto utilizando el endpoint existente.

Incluye:
- Información completa.
- Fechas.
- Categoría y subcategoría.
- Datos de auditoría.
- Navegación de regreso al listado.

## 5. Crear producto

Implementa el formulario `/products/new`.

- Validar campos obligatorios.
- Validar UPC de 12 dígitos.
- Preservar ceros a la izquierda.
- Consultar categorías y subcategorías reales.
- Cargar subcategorías según la categoría seleccionada.
- Validar fechas.
- Mostrar errores de validación del backend.
- Evitar envíos duplicados.
- Mostrar confirmación después de guardar.

Solo admin puede crear productos.

## 6. Editar producto
````

## Parte 2

````text
## Continuación del prompt — Etapa 7: CRUD de productos

La revisión inicial ya fue realizada y el plan de implementación presentado. Continúa con las siguientes instrucciones. No repitas la revisión completa ni vuelvas a analizar decisiones de las etapas aprobadas, salvo que encuentres una contradicción concreta.

### 6. Editar producto

Implementa la edición en `/products/[id]/edit`.

- Obtener el producto mediante el endpoint existente.
- Precargar todos los campos editables.
- Permitir modificar descripción, UPC, categoría, subcategoría y fechas que el contrato de la API permita modificar.
- Mantener `dateAdded` y `addedBy` inmutables.
- Mostrar los datos de auditoría sin permitir alterarlos.
- Cargar las subcategorías correspondientes a la categoría seleccionada.
- Limpiar la subcategoría seleccionada cuando cambie la categoría.
- Aplicar las mismas validaciones del formulario de creación.
- Mostrar errores de validación del backend junto al campo correspondiente.
- Evitar envíos duplicados.
- Mostrar confirmación al guardar y reflejar los cambios en el listado.

Solo el rol `admin` puede editar. El rol `manager` debe poder consultar el detalle, pero no acceder a la edición.

### 7. Eliminar producto

- Implementa la eliminación desde el listado y, si corresponde, desde el detalle.
- Solo `admin` puede eliminar.
- Solicita confirmación antes de ejecutar la operación.
- Utiliza el endpoint exigido por el PDF: `GET /products/:id/delete`.
- No reemplaces el contrato por otro endpoint.
- Maneja correctamente errores 401, 403 y 404.
- Después de eliminar, actualiza el listado y muestra una confirmación.
- Evita que un usuario pueda ejecutar accidentalmente varias eliminaciones.

### 8. Roles y seguridad

- `admin`: listar, consultar, crear, editar y eliminar.
- `manager`: listar y consultar únicamente.
- Protege las rutas y acciones en el frontend utilizando los mecanismos existentes.
- No consideres las restricciones visuales como sustituto de la autorización del backend.
- No almacenes contraseñas.
- No expongas `JWT_SECRET` ni utilices `X-Jwt-Secret`.
- Conserva el mecanismo actual de envío del token.
- No modifiques `api/` ni la base de datos.

### 9. Pruebas y validación

Agrega pruebas para:

- Validación del UPC de 12 dígitos y conservación de ceros iniciales.
- Campos obligatorios y longitudes.
- Validación y conversión de fechas.
- Cambio de categoría y recarga de subcategorías.
- Conversión de formularios a los cuerpos esperados por la API.
- Errores de validación y UPC duplicado.
- Restricciones de acciones por rol.
- Estados de carga, vacío y error.
- Prevención de envíos duplicados.

Ejecuta las pruebas unitarias y una prueba funcional en navegador contra el frontend y la API reales.

Para las operaciones destructivas, utiliza una base de datos de pruebas. No modifiques ni elimines los 109 productos importados de la base de datos de desarrollo.

Ejecuta como mínimo:

- `npm ci`
- TypeScript typecheck.
- ESLint.
- Prettier.
- Build de producción.
- Suite de pruebas.
- Verificación funcional en navegador.

Usa Node.js 22.23.5. Comprueba la versión efectiva de Node en cada proyecto antes de ejecutar las verificaciones.

No declares una prueba como exitosa si no fue ejecutada realmente.

### 10. Git y documentación

- Conserva los commits incrementales.
- No hagas push todavía.
- Documenta la implementación, las decisiones técnicas y las pruebas en `ia/`.
- Actualiza `web/README.md` con las instrucciones necesarias para ejecutar el frontend.
- Actualiza la matriz de cumplimiento de historias de usuario.
- Registra cualquier limitación o requisito que no se haya podido cumplir.
- No modifiques ni reescribas commits de etapas aprobadas.

### 11. Criterio de finalización

La Etapa 7 se considera terminada cuando:

1. El listado muestra datos reales de la API.
2. El detalle funciona.
3. El administrador puede crear, editar y eliminar.
4. El manager solamente puede consultar.
5. Las validaciones y errores funcionan correctamente.
6. Las pruebas automatizadas pasan.
7. La aplicación compila para producción.
8. Las pruebas funcionales en navegador pasan.
9. La documentación y los commits están completos.
10. El repositorio queda con los cambios de la etapa correctamente registrados.

Al finalizar, presenta un informe con:
- Funcionalidades implementadas.
- Archivos principales modificados.
- Pruebas ejecutadas y resultados reales.
- Commits creados.
- Pendientes y limitaciones.
- Estado de Git.

**Detente al terminar la Etapa 7 y espera mi autorización. No comiences la Etapa 8 ni realices el push.**
````
