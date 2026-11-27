# Prompt 08: Etapa 4 (autenticación y autorización)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** [../planes/08-autenticacion.md](../planes/08-autenticacion.md) · Bitácora: [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección Etapa 4)

````text
Inicia la **Etapa 4: autenticación y autorización** del proyecto UPC Product Catalog.

## Contexto obligatorio

- Etapas 0, 1, 2 y 3 están terminadas y aprobadas.
- Último commit: `cb22c17`.
- Backend: NestJS + TypeScript + TypeORM.
- Base de datos: PostgreSQL 16.
- Usuarios existentes: 2, creados durante la importación inicial.
- Contraseñas almacenadas con bcryptjs.
- Roles permitidos: `admin` y `manager`.
- Node.js oficial del proyecto: 22.23.5.
- No modificar el importador ni reiniciar la base de desarrollo.

Antes de escribir código:
1. Verifica `git status` y el último commit.
2. Lee el PDF de requisitos y las decisiones de `ia/`.
3. Inspecciona las entidades, migraciones, usuarios iniciales y estructura actual.
4. Identifica exactamente el contrato de autenticación exigido por la prueba.

## Alcance

Implementa exclusivamente:

1. Autenticación mediante JWT.
2. Endpoint de login según el contrato del PDF.
3. Validación de credenciales mediante bcryptjs.
4. Generación y validación de JWT.
5. Extracción del rol del usuario.
6. Guards de autenticación y autorización por roles.
7. Decoradores necesarios para proteger endpoints.
8. Manejo uniforme de errores de autenticación y autorización.
9. Pruebas unitarias y de integración con `node:test`.

## Requisitos importantes

- Respeta el contrato del PDF, incluso si contiene decisiones poco convencionales, pero documenta los riesgos de seguridad.
- No almacenes contraseñas en texto plano.
- No registres contraseñas, hashes ni tokens en logs.
- No expongas detalles internos cuando el login falle.
- No permitas que un usuario modifique su rol enviándolo desde el frontend.
- El backend debe ser la autoridad para validar tokens y permisos.
- No introduzcas secretos JWT en variables `NEXT_PUBLIC_`.
- No agregues expiración al JWT si el PDF no la exige; documenta esta decisión y su riesgo.
- No cambies los usuarios existentes ni sus contraseñas.
- No crees usuarios adicionales.
- No cambies el esquema de base de datos salvo que el PDF lo exija y justifiques el cambio.
- Mantén `POST /load` accesible sin JWT únicamente si el contrato del importador lo requiere; documenta expresamente que es una excepción pública y su riesgo. No lo dejes protegido accidentalmente por un guard global.
- El CLI `db:load` debe continuar funcionando independientemente de JWT.

## Pruebas obligatorias

Comprueba como mínimo:
- Login correcto.
- Contraseña incorrecta.
- Usuario inexistente.
- Token válido.
- Token manipulado.
- Token ausente.
- Token con rol no autorizado.
- Acceso permitido y denegado según rol.
- Respuestas sin exposición de secretos.
- Compatibilidad con los usuarios iniciales ya existentes.

Usa `node:test`, no intentes ocultar el problema de Jest modificando código de producción.

## Fuera de alcance

No implementar CRUD de productos, frontend, cambios en el importador ni funcionalidades adicionales.

## Git y documentación

- Trabaja con commits pequeños y descriptivos.
- Actualiza la documentación de `ia/` y el README técnico.
- Ejecuta pruebas, typecheck, ESLint, Prettier y build.
- Verifica que `.env` siga fuera de Git.
- No hagas push.
- No avances a la Etapa 5.

Al terminar, entrega:
1. Archivos creados y modificados.
2. Contrato de login implementado.
3. Estrategia JWT y roles.
4. Pruebas ejecutadas y resultados.
5. Riesgos de seguridad documentados.
6. Commits creados.
7. Estado final de Git.

Detente y espera autorización antes de comenzar la Etapa 5.
````
