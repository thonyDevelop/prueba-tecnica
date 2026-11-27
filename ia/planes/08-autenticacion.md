# 08: Autenticación y autorización (Etapa 4)

Este documento describe cómo funciona la autenticación de la API. Las decisiones de referencia están en [02-matriz-decisiones.md](02-matriz-decisiones.md): D-S1, D-S5 a D-S10 y D-S12.

## Contrato implementado

| Elemento | Qué pide el enunciado | Implementación |
|---|---|---|
| Login | `GET /auth/login?username=@username&password=@password` → `{ accessToken }` (§7, §9) | Igual. Responde 400 si falta un parámetro |
| Credenciales inválidas | 401 indicando si el usuario no existe o si la contraseña es incorrecta (HU-03 #2) | 401 `"El usuario no existe"` / `"Contraseña incorrecta"` |
| Token | JWT HS256 con el rol; **no expira** (§7) | Payload `{ sub, username, role, iat }`, HS256, **sin `exp`** |
| Secreto | La API usa el secreto que envía el Front en `X-Jwt-Secret` (§7) | **Desviación D-S1:** la API usa solo su `JWT_SECRET`; el header se ignora |
| Dónde va el token | Bearer en GET; campo `token` del body en crear, editar y eliminar (§7) | Igual y estricto: en una mutación no se acepta el header, ni en un GET el body |
| Sin token o token inválido | 401 en productos y categorías (HU-03 #3) | 401 en **todas** las rutas, salvo las públicas |
| Rol | Admin puede todo; manager, solo GET; si muta, 403 (§7, HU-04 #4) | `@Roles('admin')` + RolesGuard → 403 |
| Carga | `POST /load` sin token (§9) | `@Public()`; sigue desactivado por defecto (D-S12) |

Ejemplo:

```bash
curl -G http://localhost:3000/auth/login \
  --data-urlencode "username=admin@prueba.local" \
  --data-urlencode "password=Admin123!"
# {"accessToken":"eyJhbGciOiJIUzI1NiIs..."}
```

## Estrategia

```
Petición ──► JwtAuthGuard (global) ──► RolesGuard (global) ──► controlador
               │ @Public()? → pasa         │ ¿@Roles()? no → pasa
               │ extractToken(método)      │ ¿rol de la BD incluido? sí → pasa
               │ verify HS256 (secreto     │                          no → 403
               │   del servidor)           │
               │ usuario existe y          │
               │   username/rol coinciden  │
               │   con la BD → request.user│
               └ si algo falla → 401       │
```

| Pieza | Archivo |
|---|---|
| Login (bcryptjs, firma) | `src/auth/auth.service.ts`, `auth.controller.ts`, `dto/login-query.dto.ts` |
| Configuración JWT (HS256 fijo, sin expiración, JWT_SECRET obligatorio) | `src/auth/jwt.config.ts` |
| Extracción del token según el método | `src/auth/token-extractor.ts` |
| Autenticación global | `src/auth/jwt-auth.guard.ts` (APP_GUARD) |
| Autorización global | `src/auth/roles.guard.ts` (APP_GUARD, después del anterior) |
| Decoradores | `@Public()`, `@Roles(...)`, `@CurrentUser()` en `src/common/decorators/` |
| Usuarios (solo lectura) | `src/users/users.service.ts` |

**Decisiones de diseño:**
- **Protegido por defecto.** El guard es global y las excepciones se marcan con `@Public()`: solo `GET /auth/login` y `POST /load`. Una ruta nueva queda protegida aunque se olvide un decorador.
- **La base de datos es la autoridad.** En cada petición, el guard carga el usuario por `sub` y exige que su `username` y su `role` coincidan con los de la base. Un rol alterado en el token o en el body no tiene efecto, y un usuario borrado o con otro rol invalida sus tokens. Como el token no expira, esta comprobación es el **único mecanismo de revocación**. Cuesta una consulta por clave primaria en cada petición.
- **Solo HS256.** `verifyOptions.algorithms = ['HS256']` rechaza `alg: none` y cualquier confusión de algoritmos.
- **El CLI no depende del JWT.** `db:load` usa `LoadCliModule` (configuración, base de datos e importador), sin `AuthModule`. Funciona aunque `JWT_SECRET` no esté definida. La API, en cambio, no arranca sin ella.
- **Errores uniformes.** El formato es el del filtro global (`statusCode`, `error`, `message`, `errorId`, `path`, `timestamp`). Los mensajes no incluyen el token, el hash, el secreto ni la query string.

## Riesgos de seguridad (por el contrato del enunciado)

| # | Riesgo | Origen | Mitigación aplicada | Riesgo que queda |
|---|---|---|---|---|
| R1 | Firmar con un secreto elegido por el cliente permite falsificar tokens | §7 `X-Jwt-Secret` | **No se implementó:** se usa siempre el secreto del servidor (D-S1) | Ninguno. Es una desviación documentada |
| R2 | Secreto en `NEXT_PUBLIC_*` (visible en el navegador) | HU-03, notas | **Etapa 6:** el Front no conoce el secreto ni envía `X-Jwt-Secret` (D-S2). 0 coincidencias en `web/.next/static` | — |
| R3 | El token no expira y no se puede revocar | §7, HU-03 DoD | Comprobación contra la base de datos en cada petición (usuario y rol) | Un token robado sirve hasta que se borre el usuario o cambie su rol. `JWT_EXPIRES_IN` de `.env.example` se ignora a propósito |
| R5 | Credenciales en la query string de un GET | §7 | Los logs registran la ruta sin la query; los errores no la repiten | Siguen quedando en el historial del navegador, en proxies y en logs de infraestructura |
| R6 | Mensajes de login que permiten enumerar usuarios | HU-03 #2 | Ninguna (es un requisito explícito) | Un atacante puede averiguar qué usuarios existen |
| R7 | Exponer el detalle técnico de los errores | HU-02 #10 | Desviación D-S4: `errorId` + mensaje; el detalle va al log | — |
| R9 | Token en localStorage (robo por XSS) | §7, HU-03 #4 | **Etapa 6:** solo se guarda el token; React escapa el contenido, sin `dangerouslySetInnerHTML` ni scripts de terceros; un 401 descarta la sesión | Un XSS podría leer el token, que no expira. Detalle en 10-frontend.md |
| R12 | `POST /load` público | §9 | Desactivado por defecto; solo usa `CSV_PATH`; es idempotente | Si se habilita, cualquiera con acceso a la API puede disparar una carga |
| — | `JWT_SECRET` de ejemplo (`cambia-este-secreto`) | `.env.example` | Aviso en el log al arrancar | Hay que cambiarlo fuera de la evaluación |
| — | Fuerza bruta en el login | — | Ninguna; no está en el alcance | No hay límite de intentos |

## Pruebas

```bash
cd api
npm run test:auth    # 37 pruebas de autenticación (requiere PostgreSQL)
npm run test:node    # las 80 (importador + autenticación)
```

| Archivo | Tipo | Pruebas |
|---|---|---|
| `test/auth/auth.unit.test.ts` | Unitarias | 14: extracción del token, RolesGuard, `AuthService.login`, configuración JWT |
| `test/auth/auth.integration.test.ts` | Integración (HTTP, `AppModule` real, base de pruebas) | 23 |

**Qué cubre la integración:**
- login correcto (admin y manager);
- contraseña incorrecta, usuario inexistente y parámetros faltantes;
- respuestas sin secretos;
- `X-Jwt-Secret` ignorado;
- token válido en un GET (Bearer) y en un POST (`body.token`);
- token ausente en un GET y en un POST;
- contrato estricto entre header y body;
- tokens manipulados: rol cambiado, `alg: none`, otra clave, rol distinto al de la base, usuario inexistente, texto que no es un JWT;
- 403 del manager en GET, POST y DELETE;
- un rol enviado en el body no cambia los permisos;
- `POST /load` público.

Las rutas protegidas se prueban con un **controlador sonda** definido solo en el archivo de prueba, porque los endpoints de productos son de la Etapa 5. Los usuarios se crean con la carga real del CSV, así que se prueban los mismos usuarios iniciales y el mismo flujo de bcrypt que en desarrollo. Además, el login se verificó a mano con `curl` contra la base de desarrollo, con sus usuarios existentes y sin modificarlos.
