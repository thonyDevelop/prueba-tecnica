# Prompt 09: Etapa 5 (API de productos y catálogo)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** [../planes/09-api-productos.md](../planes/09-api-productos.md) · Bitácora: [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección Etapa 5)

````text
Inicia la **Etapa 5: API de productos y catálogo** del proyecto UPC Product Catalog.

## 1. Contexto obligatorio

Las etapas 0 a 4 están terminadas y aprobadas.

Último commit de referencia de la Etapa 4: `618a8f3`.

Stack:
- NestJS + TypeScript.
- TypeORM 0.3.
- PostgreSQL 16.
- JWT HS256.
- Roles `admin` y `manager`.
- Node.js 22.23.5 (rama 22 LTS).
- Pruebas con `node:test`.

Antes de implementar:
1. Verifica `git status` y el último commit.
2. Lee el PDF completo y extrae los requisitos de HU-01 a HU-04 relacionados con productos y catálogo.
3. Revisa las entidades, migraciones, autenticación, guards, decoradores, importador y documentación de `ia/`.
4. Construye una matriz de endpoints con método, ruta, parámetros, permisos, validaciones y respuesta esperada.
5. Compara esa matriz con el contrato exacto del PDF.

No inventes rutas ni cambies contratos exigidos.

## 2. Alcance funcional

Implementa exclusivamente la API de productos y catálogo:

- Consultar productos.
- Consultar el detalle de un producto.
- Crear productos.
- Actualizar productos.
- Eliminar productos.
- Consultar categorías.
- Consultar subcategorías por categoría.

Implementa los filtros, búsquedas, ordenamientos, paginación y formatos de respuesta únicamente cuando estén definidos en el PDF.

Respeta las rutas y métodos HTTP exigidos, incluso si son poco convencionales.

## 3. Autenticación y autorización

Integra los guards y decoradores de la Etapa 4.

- Las consultas GET deben enviar el JWT en `Authorization: Bearer`.
- Las mutaciones deben recibir el campo `token` en el body cuando así lo exige el PDF.
- No aceptes el token por un mecanismo diferente al establecido para cada tipo de operación.
- Aplica los permisos de `admin` y `manager` según la matriz exacta del PDF.
- No confíes en roles enviados por el cliente.
- No permitas que un usuario cambie los campos de auditoría para suplantar a otro usuario.
- Marca como públicas únicamente las rutas que el documento exija expresamente.

No cambies el funcionamiento de `/auth/login` ni de `POST /load`.

## 4. Validaciones y persistencia

- Usa DTOs con `class-validator` y `class-transformer`.
- Valida tipos, campos obligatorios, longitudes y formatos.
- Verifica que las categorías y subcategorías existan y correspondan entre sí.
- Conserva UPC como cadena de caracteres.
- Rechaza UPC duplicados con una respuesta controlada.
- Respeta las restricciones de PostgreSQL.
- No utilices `synchronize: true`.
- No modifiques la migración inicial ni reinicies la base de desarrollo.
- Utiliza transacciones cuando una operación requiera más de una escritura relacionada.
- Mantén la integridad de los campos de auditoría.

No agregues columnas ni nuevas migraciones salvo que el PDF lo exija expresamente. Si lo exige, detente y presenta primero la justificación y el impacto.

## 5. Pruebas obligatorias

Usa `node:test` y la base independiente `productos_upc_test`.

Cubre como mínimo:

- Listado de productos.
- Consulta por identificador.
- Producto inexistente.
- Creación correcta.
- Actualización correcta.
- Eliminación correcta.
- UPC duplicado.
- Categoría inexistente.
- Subcategoría inexistente.
- Subcategoría perteneciente a otra categoría.
- Campos obligatorios y longitudes inválidas.
- Token ausente, inválido y manipulado.
- Permisos de admin y manager.
- Protección de campos de auditoría.
- Categorías y subcategorías.
- Respuestas de error sin información interna sensible.

Verifica que las pruebas no modifiquen la base de desarrollo ni los datos originales de importación.

## 6. Calidad técnica

Mantén una separación clara entre:
- Controllers.
- DTOs.
- Services.
- Repositorios o acceso a datos, según la arquitectura existente.
- Entidades.
- Guards y autorización.

Evita duplicar validaciones que ya estén centralizadas. Mantén el estilo y las convenciones del proyecto.

## 7. Fuera de alcance

No implementar:
- Frontend Next.js.
- Componentes React.
- Pantallas de login.
- Tablas visuales.
- Cambios en el importador.
- Nuevos módulos no exigidos por el PDF.
- Funcionalidades adicionales no solicitadas.

## 8. Git y documentación

- Crea commits pequeños y descriptivos.
- Documenta los endpoints, permisos, validaciones y decisiones.
- Actualiza la bitácora y la matriz de decisiones en `ia/`.
- Ejecuta todas las pruebas, typecheck, ESLint, Prettier y build.
- Verifica que `.env` siga fuera de Git.
- No hagas push.
- No avances a la Etapa 6.

## 9. Informe final

Al terminar, entrega:
1. Matriz de endpoints implementados.
2. Permisos por rol.
3. Archivos creados y modificados.
4. Validaciones y reglas de negocio.
5. Pruebas ejecutadas y resultados.
6. Resultado de typecheck, ESLint, Prettier y build.
7. Commits creados.
8. Estado final de Git.
9. Requisitos del PDF que no se hayan podido implementar y sus razones.

Detente y espera autorización antes de comenzar la Etapa 6.
````
