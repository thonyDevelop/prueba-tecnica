# Uso de IA en la prueba técnica

## Herramientas

| Herramienta | Modelo | Uso |
|---|---|---|
| Claude Code (CLI) | Claude Opus 5.5 | Análisis de los documentos, diseño de la arquitectura, plan de implementación y, después de que lo autorice, generación de código |

## Cómo se usó

1. **Análisis** ([prompts/01-analisis-inicial.md](prompts/01-analisis-inicial.md)). La IA leyó el PDF, el README, `docker-compose.yml`, `.env.example` y el CSV. Con eso elaboró un informe con requisitos, riesgos, inconsistencias del CSV y preguntas abiertas ([planes/01-informe-analisis.md](planes/01-informe-analisis.md)). En esta etapa no se escribió código.
2. **Decisiones** ([prompts/02-decisiones-tecnicas.md](prompts/02-decisiones-tecnicas.md)). Revisé el informe y tomé las decisiones definitivas. La IA las convirtió en:
   - [planes/02-matriz-decisiones.md](planes/02-matriz-decisiones.md): qué pide el PDF, qué se decidió y por qué.
   - [planes/03-plan-implementacion.md](planes/03-plan-implementacion.md): etapas, modelo de datos y estructura de carpetas.
   - [planes/04-secuencia-commits.md](planes/04-secuencia-commits.md)
   - [planes/05-criterios-terminado.md](planes/05-criterios-terminado.md): criterios verificables por historia de usuario.
3. **Implementación por etapas.** Hay un prompt por etapa en `prompts/` (03: repositorio, 04: base del backend…). Lo que se decidió durante la ejecución y los cambios respecto al plan están en [planes/06-bitacora-implementacion.md](planes/06-bitacora-implementacion.md).

## Qué acepté, modifiqué y descarté

| Propuesta de la IA | Resultado | Motivo |
|---|---|---|
| "Opción B": respetar la interfaz del PDF y endurecer los puntos críticos de seguridad | **Aceptada** | Muestra criterio sin romper el contrato de endpoints que se va a evaluar |
| UPC como `bigint` con relleno a 12 dígitos en la salida | **Modificada**: se usa `VARCHAR(12)` + CHECK de 12 dígitos + UNIQUE | Preserva los ceros a la izquierda sin transformaciones. Evita que `010433218194` y `10433218194` colisionen |
| Corregir filas "reparables" del CSV (inferir la categoría a partir del prefijo, parsear `dd/MM/yyyy`) | **Descartada** | La política es no inventar ni inferir datos. Esas filas se rechazan con su motivo |
| UPC duplicado: conservar el registro con `UpdatedDate` más reciente | **Aceptada** | Es el criterio objetivo disponible en los datos |
| Que una recarga no pise las ediciones del CRUD | **Aceptada** (`ON CONFLICT DO NOTHING` + registro de UPC importados) | El CRUD es la operación diaria; el CSV es la carga inicial |
| Carga mediante CLI y `POST /load` opcional y controlado | **Aceptada** | Más seguro y reproducible |
| TypeORM | **Aceptada** | Idiomático en NestJS y con migraciones nativas |
| Versionar `.env` porque lo exige el PDF (§10) | **Descartada** después de aceptarla | Decidí no subir archivos `.env` al repositorio; queda `.env.example` |
| Implementar `GET /health` en la Etapa 1 | **Descartada** | En el plan pertenece al extra HU-E2 |
| `bcryptjs` (JavaScript puro) en lugar de `bcrypt` (nativo) | **Aceptada** | Mismo algoritmo y formato `$2b$`, sin depender del runtime de Visual C++ que falta en este equipo |
| Pruebas del importador con `node:test` en lugar de Jest | **Aceptada** | Jest 30 no corre en este equipo; no hay que ocultar el problema ni alterar el código de producción |
| `relax_column_count: false` (D-I2 original) | **Modificada** a `true` + validación por fila | Con `false`, una fila mal formada abortaba la carga entera |
| `returning(['upc_code'])` en el código generado por la IA | **Corregida** | TypeORM omitía el `RETURNING` y el ledger quedaba vacío; se detectó revisando el resumen de la primera carga |
| Ledger solo con los UPC insertados por la carga (diseño inicial de la IA) | **Corregida** a pedido mío | Un producto que ya existía, al borrarse, reaparecía en la siguiente recarga. Ahora se registran todos los UPC válidos procesados |
| Dejar que la base de datos rechace los textos demasiado largos | **Corregida** a pedido mío | Un solo campo largo revertía la carga entera. Ahora se rechaza por fila con un motivo claro |
| Hacer configurable la expiración del JWT con `JWT_EXPIRES_IN` (D-S5 original) | **Descartada** | El PDF exige que el token no expire y `.env.example` trae `1h`. La variable se ignora y el riesgo se mitiga validando usuario y rol contra la base de datos |
| Guards globales con `@Public()` y el rol tomado de la base de datos en cada petición | **Aceptada** | Las rutas quedan protegidas por defecto y el backend es la autoridad de los permisos |
| Probar los guards con un controlador sonda solo en `test/` | **Aceptada** | No agrega endpoints fuera del contrato ni adelanta el CRUD |
| Aceptar `addedBy`/`modifiedBy` del formulario (D-S11 original) | **Modificada** a pedido mío | Ahora son siempre el usuario autenticado (400 si el body intenta registrar a otro); `dateAdded` y `addedBy` no cambian al editar |
| Comprobación de que la base de desarrollo no cambia, en su primera versión | **Corregida** | Comparaba por error la base de pruebas consigo misma; se detectó porque la suite completa fallaba |
| Guardar el usuario o el rol en un estado de React aparte del token | **Descartada** | El token de localStorage es la única fuente; el rol se deriva de él con `useSyncExternalStore` y se sincroniza entre pestañas |
| Leer el rol del JWT sin verificar en el Front | **Aceptada** con su límite documentado | Solo decide qué se muestra; la API valida firma, usuario y rol en cada petición. No hizo falta agregar `/auth/me` al backend |
| Tailwind (opción por defecto de `create-next-app`) | **Descartada** | CSS Modules con tokens propios: sin dependencias nuevas y con identidad visual propia |
| Mostrar las credenciales de prueba en la pantalla de login | **Descartada** | Quedan en el README; exponerlas en la interfaz es una mala práctica |
| Pruebas del Front con `node:test` y type stripping | **Aceptada** | Mismo criterio que en la API: sin Jest ni dependencias nuevas |
| Script de verificación en navegador que contaba los preflight `OPTIONS` | **Corregido** | Daba un falso fallo de "GET sin Authorization"; se filtró por método |
| Editar con `PATCH` enviando solo lo cambiado | **Descartada** | El formulario tiene todos los campos; `PUT` valida igual que el alta y la API acepta reenviar `dateAdded`/`addedBy` sin cambios |
| Eliminar con `DELETE /products/:id` (más REST) | **Descartada** | El PDF exige `GET /products/:id/delete`; se llama con `fetch` tras confirmar |
| `datetime-local` para las fechas de auditoría | **Descartada** | Trabaja en hora local y sin `Z`; el PDF exige UTC ISO exacto |
| Probar el 401 al eliminar cambiando el token en localStorage desde la misma pestaña | **Corregida** | No avisa a la app y la eliminación salió con el token válido (borró un producto de prueba en la base de pruebas). Se reemplazó por una respuesta simulada con CDP |
| `/health` con `@nestjs/terminus` (plan original) | **Modificada** a pedido mío | Implementación propia con el mismo formato y sin dependencias nuevas (D-H1) |
| Registrar en el log el mensaje del error de PostgreSQL tal cual | **Corregida** | Una URL con credenciales dentro del mensaje habría llegado al log; ahora se ocultan |

_Tabla final al cierre de la Etapa 9: el desarrollo está cerrado._
