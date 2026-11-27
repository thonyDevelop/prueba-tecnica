# 10: Front, autenticación y estructura (Etapa 6)

Las decisiones de referencia están en [02-matriz-decisiones.md](02-matriz-decisiones.md): D-S1, D-S2, D-S9, D-S10, D-A1, D-A4 y las nuevas D-F1 a D-F8. El contrato de la API está en [08-autenticacion.md](08-autenticacion.md) y [09-api-productos.md](09-api-productos.md).

> **Etapa 7:** el resumen provisional de `/products` y la ruta vacía `/products/new` de esta etapa se reemplazaron por el listado, el detalle y los formularios. Ver [11-frontend-crud.md](11-frontend-crud.md).

## Alcance de la etapa

| Incluido | Fuera (Etapa 7) |
|---|---|
| Login y logout | Tabla de productos |
| Layout autenticado y navegación por rol | Detalle de producto |
| Estructura del módulo de productos con datos reales | Formulario de alta y edición |
| Cliente de la API y manejo de errores | Eliminación con confirmación |

## Contratos usados (verificados contra la API en ejecución)

| Llamada | Transporte | Respuesta observada |
|---|---|---|
| `GET /auth/login?username=&password=` | Query, sin token ni `X-Jwt-Secret` | 200 `{ accessToken }`; 401 `"Contraseña incorrecta"` / `"El usuario no existe"`; 400 `["password es obligatorio"]` |
| `GET /products` | `Authorization: Bearer` | 200, 109 productos |
| `GET /categories` | `Authorization: Bearer` | 200, 5 categorías (`name: null`) |
| `GET /categories/:code/subcategories` | `Authorization: Bearer` | 200 |
| Cualquiera con un token inválido | — | 401 `"Token inválido"` |
| CORS | — | `Access-Control-Allow-Origin: *`; el navegador hace un preflight `OPTIONS` por cada GET con `Authorization` |

Payload del JWT: `{ sub, username, role, iat }`, `alg: HS256`, sin `exp`.

## Arquitectura

```
Navegador
 ├─ SessionProvider (app/layout.tsx)
 │   ├─ token ← localStorage, leído con useSyncExternalStore (sincroniza pestañas)
 │   ├─ user  ← claims del JWT, SIN verificar (solo para la interfaz)
 │   ├─ signIn → services/auth.service → GET /auth/login → writeToken
 │   └─ signOut / 401 de la API → clearToken
 ├─ /login            LoginForm
 └─ (app)/layout      RequireAuth → AppShell (navegación filtrada por permisos)
       └─ /products   ProductsOverview → useApiQuery → services → apiRequest
                                                         ├─ GET: Authorization: Bearer
                                                         └─ POST/PUT/PATCH/DELETE: body.token
```

| Capa | Responsabilidad | Archivos |
|---|---|---|
| Configuración | URL de la API | `lib/config.ts` |
| Transporte | Dónde va el token según el método; URL y query | `lib/api/request.ts` (puro) |
| Cliente | `fetch`, lectura del cuerpo, `ApiError`, 401 → cierra la sesión | `lib/api/client.ts` |
| Errores | Mensaje del backend o genérico por código; `errorId` solo en 5xx | `lib/api/errors.ts` (puro) |
| Servicios | Una función por endpoint | `services/*.service.ts` |
| Sesión | Estado, login, logout, sincronización entre pestañas | `lib/auth/session-context.tsx`, `token-storage.ts` |
| Claims | Lectura del payload para la interfaz | `lib/auth/token.ts` (puro) |
| Permisos | `products:read` (admin, manager), `products:write` (admin) | `lib/auth/permissions.ts` |
| Navegación | Rutas protegidas y por permiso | `components/auth/RequireAuth.tsx`, `RequirePermission.tsx`, `components/layout/navigation.ts` |
| Datos de pantalla | Carga cancelable con reintento | `lib/api/use-api-query.ts` |

**Por qué todo es cliente en las vistas autenticadas (D-A4):** el token vive en localStorage, que no existe en el servidor. Ni el middleware/proxy de Next ni un Server Component pueden leerlo. Las páginas se prerenderizan como cáscaras estáticas y el cliente decide.

## Pantallas

| Ruta | Acceso | Contenido |
|---|---|---|
| `/` | — | Redirige a `/products` o `/login` |
| `/login` | Público; con sesión válida redirige | Formulario, validación de obligatorios, errores de la API, mostrar/ocultar contraseña, avisos de "sesión terminada" y "cerraste sesión" |
| `/products` | admin y manager | Encabezado con acción según el rol, indicadores (productos, categorías, subcategorías), clasificación por categoría con el conteo por subcategoría y el espacio reservado de la tabla |
| `/products/new` | Solo admin; el manager ve "No tienes permisos" | Estructura de la ruta; el formulario es de la Etapa 7 |
| Otras | — | Página 404 |

| | admin | manager |
|---|---|---|
| Menú | Productos, Nuevo producto | Productos |
| Acción en `/products` | Botón "Nuevo producto" | Insignia "Modo solo consulta" |
| `/products/new` | Accede | "No tienes permisos para esta sección" |
| Cabecera de usuario | Insignia "Administrador" | Insignia "Manager" + "Solo consulta" |

## Diseño visual

- Tokens en `app/globals.css` (colores, radios, sombras, foco) y CSS Modules por componente. **Sin Tailwind ni librerías de UI.**
- Identidad: verde petróleo profundo con un acento ámbar; el símbolo es un código de barras estilizado y el panel del login usa franjas de código de barras como textura.
- Fuente del sistema (`system-ui`/Segoe UI) para no depender de Google Fonts durante el build; los códigos se muestran en monoespaciada y las cifras con `tabular-nums`.
- Responsive: barra lateral fija en escritorio; menú lateral con fondo en pantallas de hasta 960 px; el login oculta el panel de marca en móvil.
- Estados: skeleton de carga, vacío ("Todavía no hay productos"), error con reintento y `errorId` en los 5xx, sin permisos.
- Accesibilidad: `lang="es"`, enlace "Saltar al contenido", etiquetas asociadas, `aria-invalid` y `aria-describedby` en los errores de campo, `role="alert"` en los errores, `aria-current` en el menú, foco visible, `prefers-reduced-motion`.

## Seguridad

| Tema | Qué se hizo |
|---|---|
| `JWT_SECRET` | El Front no lo conoce. No existe `NEXT_PUBLIC_JWT_SECRET` y no se envía `X-Jwt-Secret` (D-S1, D-S2). Verificado: 0 coincidencias del valor del secreto, de `JWT_SECRET` y de `X-Jwt-Secret` en `web/.next/static` |
| Contraseña | Solo vive en el estado del formulario; se borra tras cada intento y nunca se persiste. Viaja en la query porque el contrato lo exige (riesgo R5) |
| Consola | El cliente no escribe en consola. El recorrido en navegador registró 0 líneas de consola |
| Rol | Se lee del token solo para decidir qué se muestra. La API valida firma, usuario y rol contra la base de datos en cada petición (D-S14). Un token alterado con `role: admin` muestra las opciones de admin un instante, la API responde 401 y la sesión se cierra (verificado) |
| Tokens inválidos | Mal formados, de otro algoritmo o con `exp` vencido → se descartan sin llamar a la API. Rechazados por la API (401) → se cierra la sesión y el login avisa "Tu sesión terminó" |
| Redirección tras el login | `next` solo acepta rutas internas (sin `//`, `\`, esquemas ni caracteres de control) |
| Errores | Se muestra el `message` del backend (ya saneado, D-S4) o un texto genérico; nunca el cuerpo crudo |
| Cabeceras | `poweredByHeader: false` |

### Limitaciones del token en localStorage (riesgo R9)

El PDF exige localStorage (§7, HU-03 #4). Consecuencias que **no** se pueden eliminar con este contrato:

1. **XSS.** Cualquier script que corra en el origen del Front puede leer el token. Mitigaciones: React escapa todo el contenido, no se usa `dangerouslySetInnerHTML`, no hay scripts de terceros y no se interpolan datos en URLs `javascript:`.
2. **El token no expira** (D-S5). Un token robado sirve hasta que se borre el usuario o cambie su rol, que es la única revocación (R3). El logout solo lo borra de este navegador.
3. **Persistencia.** Sobrevive al cierre del navegador y lo comparten todas las pestañas del mismo origen.

La alternativa (cookie `HttpOnly` + `SameSite`, emitida por la API) contradice el contrato del PDF y cambiaría el backend; se deja documentada para la defensa.

## Pruebas

```bash
cd web
npm test   # 34 pruebas, node:test, sin dependencias
```

| Archivo | Pruebas | Qué cubre |
|---|---|---|
| `test/token.test.ts` | 9 | Claims del payload real, UTF-8, roles, tipos, `alg: none`/RS256, textos que no son JWT, sin firma, `exp` |
| `test/request.test.ts` | 12 | Bearer en GET; `token` en el body de POST/PUT/PATCH/DELETE; nunca `X-Jwt-Secret`; GET sin body; codificación de la query del login |
| `test/errors.test.ts` | 8 | `message` string y arreglo, mensajes genéricos, sin filtrar otros campos, `errorId` solo en 5xx, error de red |
| `test/navigation.test.ts` | 5 | Permisos por rol, menú del manager, opción activa, `next` seguro |

Los componentes de React no tienen pruebas automatizadas: agregar Testing Library y jsdom eran dependencias nuevas, y el comportamiento se verificó con el recorrido en navegador de abajo.

### Recorrido en navegador (Chrome headless, API real)

Un script propio con Chrome DevTools Protocol (Node 22, sin dependencias, fuera del repositorio) recorrió el build de producción contra la API y la base de desarrollo. **32 de 32** comprobaciones:

- `/products` sin sesión → `/login?next=%2Fproducts`.
- Formulario vacío: mensajes en ambos campos y **0** peticiones a la API.
- Contraseña incorrecta y usuario inexistente: mensaje del backend, sin token guardado y con la contraseña borrada del campo.
- Login admin: GET `/auth/login` con la query, sin `Authorization`; token en localStorage; 109 productos; las 7 peticiones GET llevan `Authorization: Bearer`; ninguna lleva `X-Jwt-Secret`.
- `/products/new` como admin; la sesión sigue tras recargar.
- Logout: vuelve a `/login`, borra el token, muestra "Cerraste sesión" y `/products` vuelve a pedir login.
- Manager: no ve "Nuevo producto", ve "Modo solo consulta" y los mismos datos; en `/products/new` ve "No tienes permisos".
- Token alterado (`role: admin`, firma falsa): la API responde 401, se descarta y el login muestra "Tu sesión terminó".
- Token mal formado: se descarta sin llamar a la API.
- Vista móvil (390 px): menú lateral y logout.
- 0 líneas de consola con tokens o contraseñas.
