# 04: Secuencia de commits propuesta

Se usa Conventional Commits; los scopes son `repo`, `api`, `db`, `import`, `auth`, `products`, `catalog`, `web` y `docs`. Cada commit deja el proyecto en un estado que funciona.

| # | Etapa | Commit |
|---|---|---|
| 1 | 0 | `chore(repo): agregar archivos base de la prueba técnica` |
| 2 | 0 | `docs(ia): documentar análisis inicial, decisiones y plan de implementación` |
| 3 | 0 | `chore(repo): agregar .gitignore y .env para la evaluación` |
| 4 | 1 | `chore(api): crear proyecto NestJS` |
| 5 | 1 | `feat(api): configurar variables de entorno con validación y conexión TypeORM` |
| 6 | 1 | `feat(api): agregar filtro global de errores sin exponer detalles internos` |
| 7 | 2 | `feat(db): crear entidades de categorías, subcategorías, productos y usuarios` |
| 8 | 2 | `feat(db): agregar migración inicial con FK compuesta y UPC VARCHAR(12) único` |
| 9 | 3 | `feat(import): validar y normalizar filas del CSV` |
| 10 | 3 | `feat(import): cargar catálogo de forma idempotente con registro de filas y ledger de UPC` |
| 11 | 3 | `feat(import): crear usuarios iniciales con contraseña bcrypt` |
| 12 | 3 | `feat(import): agregar comando CLI db:load con resumen de la carga` |
| 13 | 3 | `feat(import): exponer POST /load habilitable por variable de entorno` |
| 14 | 4 | `feat(auth): agregar login GET /auth/login con JWT HS256 firmado con secreto del servidor` |
| 15 | 4 | `feat(auth): proteger endpoints con guard JWT (Bearer en GET, token en body en mutaciones)` |
| 16 | 4 | `feat(auth): restringir mutaciones al rol admin con RolesGuard` |
| 17 | 5 | `feat(catalog): exponer categorías y subcategorías de solo lectura` |
| 18 | 5 | `feat(products): listar y consultar productos con fechas ISO UTC` |
| 19 | 5 | `feat(products): crear producto con validación de obligatorios, UPC único y pertenencia` |
| 20 | 5 | `feat(products): actualizar producto con PUT y PATCH` |
| 21 | 5 | `feat(products): eliminar producto con GET /products/:id/delete y DELETE` |
| 22 | 6 | `chore(web): crear proyecto Next.js` |
| 23 | 6 | `feat(web): agregar cliente API y contexto de sesión con localStorage` |
| 24 | 6 | `feat(web): agregar pantalla de login y logout` |
| 25 | 7 | `feat(web): mostrar tabla de productos` |
| 26 | 7 | `feat(web): mostrar detalle de producto` |
| 27 | 7 | `feat(web): agregar formulario de producto con validaciones y selects dependientes` |
| 28 | 7 | `feat(web): eliminar producto con confirmación` |
| 29 | 7 | `feat(web): ocultar acciones de escritura al rol manager` |
| 30 | 8 | `docs: documentar arranque, carga, credenciales y supuestos y decisiones` |
| 31 | 9 | `feat(api): agregar endpoint /health` _(extra; en la ejecución, seguido de `test(api)` con sus pruebas)_ |
| 32 | 9 | `chore(docker): agregar servicio api con healthcheck en docker-compose` _(extra)_ |
| 33 | 9 | `test(api): agregar pruebas de reglas de productos, importación, login y roles` _(extra)_ |
| 34 | 10 | `docs(ia): registrar prompts de implementación y decisiones aceptadas/descartadas` |

Si aparecen errores durante la validación, se corrigen con commits `fix(scope): ...` independientes. Nunca se reescribe el historial.
