# Prompt 05: Etapa 2 (entidades y migración inicial)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Bitácora:** [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección Etapa 2)

```text
Autorizo comenzar la Etapa 2: diseño de entidades y migración inicial de PostgreSQL.

Antes de comenzar:

1. Verifica el estado de Git y confirma que el árbol de trabajo está limpio.
2. Revisa los documentos ia/planes/03-plan-implementacion.md, 02-matriz-decisiones.md, 05-criterios-terminado.md y 06-bitacora-implementacion.md.
3. Verifica la configuración actual de TypeORM y PostgreSQL.
4. No avances a la Etapa 3.

Objetivo:

Implementar el modelo de datos y la migración inicial de la base de datos de acuerdo con las decisiones previamente aprobadas.

Alcance:

1. Crear las entidades TypeORM necesarias para el modelo de datos de la prueba.
2. Crear las migraciones SQL o TypeORM necesarias para crear las tablas, restricciones, índices y relaciones.
3. Implementar las relaciones entre categorías y subcategorías, y entre productos y su catálogo.
4. Garantizar que los UPC se almacenen como VARCHAR y no como un tipo numérico.
5. Diseñar la tabla de productos considerando:
   - Identificador interno.
   - Source ID del CSV, sin asumir que es único.
   - UPC.
   - Descripción.
   - Categoría.
   - Subcategoría.
   - Fecha de creación del producto según el CSV.
   - Fecha de actualización según el CSV.
   - Campos de auditoría necesarios para la aplicación.
6. Implementar las restricciones de integridad que correspondan, especialmente:
   - UPC único en productos.
   - Integridad referencial entre categorías, subcategorías y productos.
   - Restricción que garantice que una subcategoría pertenece a la categoría correspondiente.
7. Implementar las tablas previstas en el diseño para usuarios y roles, importaciones, registros originales del CSV y control de UPC importados, si están definidas para esta etapa en el plan.
8. Mantener las decisiones de importación y auditoría documentadas, sin implementar todavía el proceso de importación.
9. Crear la migración inicial para materializar el modelo.
10. Garantizar que las migraciones se ejecuten mediante los scripts previstos, sin utilizar synchronize=true.
11. Preparar la migración para que sea reversible, implementando el método down cuando corresponda.
12. Corregir el manejo del error 404 para evitar que se expongan query strings o datos sensibles en el mensaje de respuesta, manteniendo el formato uniforme de errores.

Reglas:

- No implementar CRUD de productos.
- No implementar autenticación ni JWT.
- No implementar el importador CSV.
- No cargar datos iniciales.
- No implementar frontend.
- No implementar HU-E1, HU-E2 ni HU-E3.
- No modificar el CSV original.
- No modificar el PDF original.
- No modificar docker-compose.yml.
- No utilizar synchronize=true para crear o actualizar tablas.
- No crear datos ficticios para simular la importación.
- No instalar dependencias adicionales sin una justificación clara.
- No modificar las decisiones previamente aprobadas sin consultarme.
- Mantener el código compatible con Node.js 22 y TypeORM 0.3.

Verificaciones obligatorias:

1. Ejecutar el typecheck.
2. Ejecutar ESLint.
3. Ejecutar Prettier check.
4. Ejecutar el build.
5. Ejecutar la migración inicial contra la base de datos de desarrollo.
6. Verificar las tablas creadas en PostgreSQL.
7. Verificar las relaciones y restricciones mediante consultas SQL.
8. Verificar que las migraciones se puedan consultar mediante el comando npm previsto.
9. Verificar que la migración down pueda revertir los cambios, si es seguro hacerlo sobre la base de prueba.
10. Si ejecutas down, vuelve a ejecutar up y verifica que el estado final quede correctamente migrado.
11. Verificar que el 404 ya no exponga query strings sensibles.
12. Ejecutar git status.

Commits:

- Sigue la secuencia de commits definida en ia/planes/04-secuencia-commits.md.
- Realiza commits pequeños, coherentes y verificables.
- No hagas push.

Al finalizar:

- Informa las entidades creadas.
- Explica cada tabla y su propósito.
- Explica las relaciones y restricciones.
- Explica la migración y cómo ejecutarla.
- Informa los comandos de verificación y sus resultados.
- Informa los commits realizados.
- Informa cualquier problema o decisión pendiente.

Detente al finalizar la Etapa 2 y espera mi autorización para la Etapa 3.
```
