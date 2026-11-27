# Prompt 04: Etapa 1 (base técnica del backend)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Bitácora:** [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md)

```text
Autorizo comenzar la Etapa 1 del plan de implementación.

Antes de comenzar:
1. Verifica si .env sigue rastreado por Git. Si sigue rastreado, retíralo del seguimiento y asegúrate de que .gitignore lo excluya, sin eliminar el archivo local. Conserva .env.example.
2. Verifica que PostgreSQL esté healthy.
3. Revisa nuevamente los documentos de ia/planes/, especialmente 03-plan-implementacion.md y 05-criterios-terminado.md.

Objetivo de esta etapa:
Crear la base técnica del backend NestJS, sin implementar todavía todas las historias de usuario.

Alcance:

1. Crear el proyecto NestJS dentro de api/.
2. Configurar TypeScript y las dependencias necesarias.
3. Configurar variables de entorno mediante ConfigModule.
4. Configurar la conexión a PostgreSQL utilizando la configuración acordada y TypeORM.
5. Crear la estructura modular y las carpetas previstas en el plan.
6. Implementar la configuración base de manejo de errores y validación global, si corresponde a esta etapa.
7. Preparar la estructura de migraciones de base de datos, pero no crear todavía todas las tablas de negocio si corresponden a la siguiente etapa.
8. Crear scripts npm para ejecutar el backend en desarrollo y para las operaciones básicas previstas.
9. Crear un endpoint básico GET /health si está previsto para esta etapa, sin modificar docker-compose.yml ni implementar todavía el extra HU-E2.
10. Crear los archivos de configuración necesarios y actualizar la documentación de desarrollo.

Reglas:

- No implementes aún CRUD de productos.
- No implementes autenticación.
- No implementes importación del CSV.
- No implementes frontend.
- No implementes extras.
- No modifiques los archivos originales de la prueba, salvo que el plan aprobado indique expresamente lo contrario.
- No inventes requisitos.
- No instales dependencias innecesarias.
- Utiliza versiones compatibles con Node.js 22.
- Mantén la arquitectura clara y defendible.
- Evita sobreingeniería.
- Explica las decisiones técnicas relevantes en ia/.
- Si encuentras una contradicción en el plan, detente y consúltame en lugar de tomar decisiones que alteren el alcance.

Al terminar:

1. Ejecuta las comprobaciones que correspondan.
2. Verifica que el backend compile.
3. Verifica que se pueda iniciar.
4. Comprueba la conexión a PostgreSQL.
5. Comprueba el endpoint /health si fue implementado.
6. Ejecuta git status.
7. Informa los archivos creados y modificados.
8. Informa los comandos ejecutados y sus resultados.
9. Informa cualquier decisión técnica pendiente.

No ejecutes git push.

No avances a la Etapa 2. Espera mi autorización.
```
