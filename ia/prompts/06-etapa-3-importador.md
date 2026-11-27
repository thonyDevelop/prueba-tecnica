# Prompt 06: Etapa 3 (importación del CSV y datos iniciales)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** [../planes/07-importador-csv.md](../planes/07-importador-csv.md) · Bitácora: [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección Etapa 3)

````text
Autorizo comenzar la Etapa 3: importación del CSV y preparación de los datos iniciales.

Antes de comenzar:

1. Verifica que Git esté limpio.
2. Revisa los planes, la matriz de decisiones, los criterios de terminado y la bitácora.
3. Revisa el CSV original, sus columnas, sus 120 registros, las entidades, la migración y las restricciones existentes.
4. Verifica la conexión a PostgreSQL.
5. No avances a la Etapa 4.

Objetivo:

Implementar el importador del archivo productos.csv, garantizando validación, trazabilidad, idempotencia, integridad de los datos y preservación de los registros originales.

### A. Importador

1. Implementa el parser de CSV utilizando una biblioteca adecuada, que soporte:
   - Comas dentro de campos entrecomillados.
   - Comillas escapadas.
   - Campos vacíos.
   - Encabezados.
   - Registros malformados.
   - Registro de errores sin perder la trazabilidad del registro original.
2. Evita implementar un parser CSV manual si una biblioteca confiable resuelve correctamente estos casos.
3. No conviertas los UPC a números.
4. Conserva los ceros a la izquierda.
5. Valida el formato de UPC definido en la matriz de decisiones.
6. Valida fechas reales, sin permitir que JavaScript normalice automáticamente fechas imposibles.
7. Normaliza los campos de categoría y subcategoría según las reglas aprobadas.
8. Valida la relación categoría-subcategoría.
9. Aplica las reglas de duplicados definidas en ia/planes/02-matriz-decisiones.md.
10. Aplica las reglas de importación y advertencias aprobadas, sin inventar criterios adicionales.

### B. Trazabilidad de la importación

1. Implementa el registro de cada ejecución de importación en import_runs.
2. Registra el hash SHA-256 del archivo.
3. Conserva las 120 filas originales en import_rows, incluyendo las rechazadas.
4. Registra el número de línea original.
5. Registra los datos originales y el resultado de validación de cada fila.
6. Registra los motivos de rechazo y las advertencias cuando corresponda.
7. Utiliza los estados definidos en la entidad y en la matriz de decisiones.
8. No pierdas los registros originales por errores de validación.
9. Evita que una importación fallida deje un estado inconsistente en productos, categorías, subcategorías, import_runs, import_rows e import_ledger.

### C. Productos, categorías y subcategorías

1. Crea las categorías necesarias a partir de los datos válidos.
2. Crea las subcategorías respetando la relación con su categoría.
3. No inventes nombres para categorías si el CSV no los contiene.
4. Importa únicamente las filas válidas.
5. Aplica la regla aprobada de selección del producto cuando existan UPC duplicados.
6. Evita duplicar productos por UPC.
7. No sobrescribas productos que hayan sido editados mediante el CRUD posteriormente.
8. No vuelvas a crear productos que fueron eliminados por el CRUD y que figuren en import_ledger.
9. Utiliza transacciones cuando corresponda, evitando inconsistencias.
10. Respeta las restricciones de PostgreSQL; no desactives ni evites las restricciones de integridad.

### D. Idempotencia

La importación debe ser idempotente.

Al ejecutar el mismo archivo varias veces:

- No deben duplicarse productos.
- No deben duplicarse categorías ni subcategorías.
- No deben sobrescribirse cambios realizados por el CRUD.
- No deben reaparecer productos eliminados.
- Debe conservarse la trazabilidad de las ejecuciones y filas según el diseño aprobado.
- Debe poder distinguirse una nueva ejecución de una importación que ya fue procesada.

Si una regla del diseño actual no permite cumplir lo anterior, detente y explica el problema antes de modificar el modelo de datos.

### E. Comando de carga

Implementa el comando previsto para cargar los datos iniciales:

npm run db:load

El comando debe:

1. Utilizar el CSV original definido en la configuración.
2. Permitir una ruta configurable, si el plan contempla esta opción.
3. Validar que el archivo exista y sea accesible.
4. Informar el hash del archivo.
5. Informar el resultado de la importación.
6. Informar filas procesadas, productos creados, filas rechazadas, advertencias, duplicados y reemplazos.
7. Manejar correctamente los errores.
8. No mostrar secretos ni contraseñas.
9. No finalizar con código de éxito si la carga falló.

Implementa el endpoint POST /load únicamente si el plan aprobado lo requiere para esta etapa y puede implementarse sin comprometer la seguridad. Si depende de autenticación todavía no implementada, deja el endpoint pendiente para la etapa de autenticación y documenta la decisión. El comando CLI es obligatorio.

### F. Usuarios iniciales

Implementa la creación del usuario de prueba administrador y/o manager únicamente según los requisitos del PDF y el plan aprobado.

- Utiliza bcrypt para almacenar hashes de contraseñas.
- No almacenes contraseñas en texto plano.
- No imprimas contraseñas ni hashes en los logs.
- No crees usuarios duplicados al repetir la carga.
- Utiliza credenciales ficticias de evaluación, documentadas de manera segura.
- Si las credenciales iniciales no están definidas, detente y consulta antes de inventarlas.

### G. Pruebas

Implementa pruebas del importador, sin depender de que Jest funcione en este entorno si la dependencia del Visual C++ Redistributable sigue pendiente.

Si Jest funciona, utiliza Jest.

Si Jest no funciona:

- No ocultes el problema.
- No alteres el código de producción para simular que las pruebas pasan.
- Realiza las verificaciones manuales o automatizadas alternativas que sean posibles.
- Documenta claramente qué pruebas no pudieron ejecutarse.

Verifica como mínimo:

1. La cantidad total de filas procesadas.
2. La cantidad de productos importados.
3. La cantidad de categorías.
4. La cantidad de subcategorías.
5. Las filas rechazadas.
6. Las advertencias.
7. El duplicado de Id 2.
8. La selección entre los UPC duplicados de las filas 9 y 101.
9. El UPC con cero inicial.
10. El registro con columna desplazada.
11. El registro con fecha imposible.
12. Los registros con categoría o subcategoría faltante.
13. La subcategoría que contradice su categoría.
14. La importación repetida.
15. Que una edición manual no sea sobrescrita por la recarga.
16. Que un producto eliminado no reaparezca al recargar.
17. Que un archivo con errores no genere datos inconsistentes.

### H. Seguridad y calidad

- No utilices synchronize=true.
- No desactives restricciones de PostgreSQL.
- No modifiques el CSV original.
- No modifiques el PDF original.
- No modifiques docker-compose.yml.
- No implementes CRUD.
- No implementes autenticación JWT.
- No implementes frontend.
- No implementes extras.
- No avances a la Etapa 4.
- No ejecutes git push.
- No instales dependencias adicionales sin justificación.
- Mantén el código compatible con Node.js 22.
- No cambies las decisiones aprobadas sin consultarme.

### I. Documentación y commits

Documenta en ia/:

- Arquitectura del importador.
- Flujo de procesamiento.
- Reglas de validación.
- Reglas de duplicados.
- Idempotencia.
- Tratamiento de advertencias.
- Tratamiento de rechazos.
- Resultados de la carga.
- Pruebas ejecutadas.
- Problemas encontrados.
- Decisiones pendientes.

Sigue la secuencia de commits definida en el plan. Realiza commits pequeños, coherentes y verificables.

### J. Informe final

Al terminar, informa:

1. Archivos creados y modificados.
2. Arquitectura del importador.
3. Flujo completo de importación.
4. Resultados de la carga inicial.
5. Resultado de cada verificación.
6. Comandos ejecutados.
7. Estado de Git.
8. Commits realizados.
9. Problemas encontrados.
10. Decisiones pendientes.

Detente al finalizar la Etapa 3 y espera mi autorización para la Etapa 4.
````
