# Prompt 10: Etapa 6 (Front Next.js y autenticación)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** [../planes/10-frontend.md](../planes/10-frontend.md) · Bitácora: [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección Etapa 6)

````text
Inicia la **Etapa 6: frontend Next.js y autenticación** del proyecto UPC Product Catalog.

## 1. Contexto

Las etapas 0 a 5 están terminadas y aprobadas.

Último commit de la Etapa 5: `bed2683`.

Stack definido:
- Backend: NestJS + TypeScript.
- Frontend: Next.js + React + TypeScript.
- Base de datos: PostgreSQL 16.
- Autenticación: JWT HS256.
- Roles: admin y manager.
- Node.js: 22.23.5, rama 22 LTS.
- Pruebas backend: node:test.

Antes de implementar:
1. Comprueba `git status` y el último commit.
2. Revisa el PDF completo y los requisitos de HU-01 a HU-04 relacionados con el frontend.
3. Revisa `ia/`, especialmente la matriz de decisiones y las bitácoras.
4. Inspecciona los endpoints reales del backend y sus DTOs.
5. Confirma los contratos de login, consulta de productos, categorías y subcategorías.
6. Presenta un resumen de la arquitectura propuesta antes de comenzar.

## 2. Estructura

Crea el frontend dentro de `web/`, manteniendo los proyectos frontend y backend separados.

No conviertas el proyecto en monorepo con herramientas adicionales ni modifiques la estructura de `api/`.

Utiliza:
- Next.js.
- React.
- TypeScript.
- App Router, si es compatible con el proyecto y los requisitos.
- Una estructura modular y mantenible.
- Componentes reutilizables.

No agregues dependencias innecesarias.

## 3. Diseño visual

Implementa una interfaz profesional, moderna y limpia, apropiada para un sistema empresarial de gestión de productos.

Prioriza:
- Diseño responsive.
- Buena jerarquía visual.
- Tipografía legible.
- Espaciado consistente.
- Estados de carga.
- Estados vacíos.
- Mensajes de error claros.
- Formularios intuitivos.
- Accesibilidad básica.

Evita interfaces genéricas sin identidad visual y evita sobrecargar la pantalla.

## 4. Autenticación

Implementa la pantalla de inicio de sesión conforme al contrato real de `/auth/login`.

- Enviar username y password según el contrato GET exigido.
- Guardar y utilizar el accessToken según lo definido en la prueba.
- No almacenar la contraseña.
- No exponer JWT_SECRET al navegador.
- Implementar cierre de sesión.
- Gestionar errores de autenticación.
- Gestionar tokens inválidos o ausentes.
- Restringir la navegación según el estado de autenticación.
- Respetar los roles admin y manager.

Recuerda: el backend es la autoridad para validar permisos. La protección de rutas del frontend es una medida de navegación, no un reemplazo de los guards del backend.

## 5. Estructura inicial de pantallas

Implementa únicamente lo correspondiente a esta etapa:

- Login.
- Layout principal autenticado.
- Navegación principal.
- Estructura visual del módulo de productos.
- Configuración de comunicación con la API.

No implementes todavía el CRUD completo ni las operaciones de eliminación. Eso corresponde a la Etapa 7.

## 6. Comunicación con backend

- Centraliza la configuración de la API.
- Utiliza variables de entorno del frontend para la URL pública de la API, sin secretos.
- Centraliza el manejo de respuestas y errores HTTP.
- Respeta el mecanismo de envío del JWT establecido en el backend.
- Evita duplicar lógica de autenticación.
- No utilices datos simulados cuando el backend esté disponible.

## 7. Seguridad

- No incluir secretos privados en variables `NEXT_PUBLIC_`.
- No imprimir contraseñas ni tokens en consola.
- No confiar en el rol enviado por el cliente.
- Evitar exponer información sensible en mensajes de error.
- Documentar las limitaciones de almacenamiento del token en el navegador.
- No cambiar el contrato del backend para facilitar el frontend.

## 8. Pruebas y calidad

Ejecuta:
- Instalación limpia de dependencias.
- Typecheck.
- ESLint.
- Prettier.
- Build de producción.
- Pruebas disponibles.

Comprueba manualmente:
- Login exitoso.
- Login fallido.
- Navegación sin sesión.
- Cierre de sesión.
- Diferencias de navegación entre admin y manager.
- Comunicación real con el backend.

## 9. Fuera de alcance

No implementar:
- CRUD completo.
- Edición de productos.
- Eliminación de productos.
- Funcionalidades adicionales no solicitadas.
- Cambios en el backend salvo que sean imprescindibles y estén justificados.

No modificar el importador, la autenticación del backend ni el esquema de PostgreSQL.

## 10. Git y documentación

- Realiza commits pequeños y descriptivos.
- Actualiza la documentación de `ia/`.
- Documenta la estructura, componentes, variables de entorno y decisiones.
- Verifica que `.env` siga fuera de Git.
- No hagas push.
- No avances a la Etapa 7.

Al finalizar, entrega un informe con archivos, arquitectura, pantallas, pruebas, build, commits y estado de Git.

Detente y espera autorización antes de comenzar la Etapa 7.
````

## Nota sobre la ejecución

El resumen de la arquitectura se presentó en el informe final, no en una pausa previa: el prompt no pedía esperar aprobación antes de implementar, solo antes de la Etapa 7.
