# Prompt 02: Decisiones técnicas y plan definitivo

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** [../planes/02-matriz-decisiones.md](../planes/02-matriz-decisiones.md), [../planes/03-plan-implementacion.md](../planes/03-plan-implementacion.md), [../planes/04-secuencia-commits.md](../planes/04-secuencia-commits.md), [../planes/05-criterios-terminado.md](../planes/05-criterios-terminado.md)

```text
He revisado tu informe de análisis y apruebo el enfoque general con las siguientes decisiones técnicas definitivas:

1. SEGURIDAD:
- Aplicar la opción B.
- El JWT_SECRET será exclusivamente del backend.
- El servidor nunca utilizará X-Jwt-Secret enviado por el cliente como secreto de firma o validación.
- No exponer JWT_SECRET mediante variables NEXT_PUBLIC.
- Almacenar contraseñas con bcrypt.
- No devolver stack traces, consultas SQL ni detalles internos al frontend.
- Documentar las desviaciones frente al PDF y sus justificaciones.

2. UPC:
- Utilizar VARCHAR(12).
- Validar exactamente 12 dígitos numéricos.
- Preservar ceros a la izquierda.
- Aplicar una restricción UNIQUE en PostgreSQL.

3. IMPORTACIÓN:
- Utilizar un parser CSV real.
- Normalizar espacios y códigos de categoría/subcategoría a mayúsculas.
- Los UPC duplicados con distinta descripción se resolverán conservando el registro con UpdatedDate más reciente.
- Los registros idénticos no deben duplicarse.
- Rechazar registros con UPC inválido, fecha imposible, categoría o subcategoría faltante y relaciones inconsistentes.
- No inventar ni inferir datos.
- Registrar todas las filas originales, incluyendo las rechazadas, y explicar los motivos.
- La importación debe ser idempotente.
- Las siguientes importaciones no deben sobrescribir modificaciones realizadas mediante el CRUD.

4. ARQUITECTURA:
- Backend NestJS + TypeScript + TypeORM.
- Frontend Next.js + React + TypeScript.
- PostgreSQL 16.
- Mantener separados los proyectos api y web.
- Mantener el docker-compose.yml original y modificarlo únicamente si algún requisito lo exige.

5. CARGA:
- Implementar principalmente mediante CLI.
- El endpoint POST /load será opcional y deberá estar controlado.

6. PRIORIZACIÓN:
- HU-01, HU-02, HU-03 y HU-04 son prioritarias.
- Los extras se implementarán únicamente después de completar y validar las historias obligatorias.

TU TAREA ACTUAL:

Todavía no implementes la aplicación.

Prepara:
- El plan definitivo de implementación.
- La matriz de decisiones técnicas, indicando requisito original, decisión adoptada y justificación.
- La estructura definitiva de carpetas.
- La secuencia de commits propuesta.
- Los criterios verificables para considerar terminada cada historia de usuario.

Guarda estos documentos en una propuesta de estructura para la carpeta ia/, sin modificar los archivos originales ni ejecutar instalaciones.

Al finalizar, presenta el plan y espera mi autorización para comenzar la implementación.
```
