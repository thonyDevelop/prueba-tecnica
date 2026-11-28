# Prompt 12: Etapa 9 (HU-E2, healthcheck de la API y PostgreSQL)

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** commits `503868c`, `08a8ac0`, `1e2db30` y `9e55d22` · Decisiones: [../planes/02-matriz-decisiones.md](../planes/02-matriz-decisiones.md) (D-H1 a D-H5) · Bitácora: [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección Etapa 9) · Cumplimiento: [../planes/05-criterios-terminado.md](../planes/05-criterios-terminado.md) (criterio E2)

Texto exacto del prompt, recuperado del historial de la sesión de trabajo.

````text
# Etapa 9 – Implementación HU-E2: Healthcheck de API y PostgreSQL

Autorizo la implementación del extra HU-E2 de la prueba técnica Catálogo UPC.

El diagnóstico previo está aprobado y las decisiones técnicas son las siguientes.

## 1. Decisiones aprobadas

- Implementación propia en NestJS, sin utilizar @nestjs/terminus.
- No agregar dependencias.
- Crear un endpoint GET /health público.
- Comprobar realmente la conexión con PostgreSQL mediante SELECT 1.
- Implementar un timeout para la comprobación.
- Devolver HTTP 503 cuando la comprobación de PostgreSQL falle o exceda el timeout.
- Agregar un servicio api en docker-compose.yml utilizando el perfil app.
- Crear api/Dockerfile y api/.dockerignore si son necesarios.
- Utilizar el healthcheck de Docker Compose para comprobar GET /health.
- Mantener el flujo actual de desarrollo fuera de Docker.
- No iniciar automáticamente el servicio api de Docker Compose.
- No detener PostgreSQL durante esta etapa.
- No realizar push.

## 2. Endpoint /health

Implementar:

GET /health

El endpoint debe ser público y no requerir autenticación ni autorización.

Debe verificar el estado real de PostgreSQL mediante una consulta SELECT 1.

### Estado saludable

Debe devolver HTTP 200 y una estructura compatible con el criterio E2 del proyecto:

{
  "status": "ok",
  "info": {
    "database": {
      "status": "up"
    }
  },
  "error": {},
  "details": {
    "database": {
      "status": "up"
    }
  }
}

### Estado no saludable

Si PostgreSQL no responde, la consulta falla o el timeout se cumple, debe devolver HTTP 503 y una estructura que identifique la base de datos como down.

No exponer:

- Credenciales.
- DATABASE_URL.
- Host de conexión.
- Detalles internos de PostgreSQL.
- Stack traces.
- Información sensible de infraestructura.

El mensaje público debe ser genérico.

Los detalles técnicos del error pueden registrarse en logs, siempre evitando exponer secretos.

## 3. Arquitectura

Implementar el endpoint respetando la arquitectura existente de NestJS.

Crear, si corresponde:

- api/src/health/health.module.ts
- api/src/health/health.controller.ts
- api/src/health/health.service.ts

Integrar HealthModule en AppModule.

Utilizar el DataSource existente de TypeORM, evitando crear conexiones adicionales.

Respetar los guards globales actuales y utilizar el mecanismo existente para declarar rutas públicas.

No alterar la autenticación ni los permisos de los endpoints existentes.

El timeout debe permitir que el endpoint responda de manera acotada cuando PostgreSQL no esté disponible.

No modificar el comportamiento global del pool de PostgreSQL ni los parámetros de conexión de toda la aplicación para resolver exclusivamente este requerimiento.

## 4. Pruebas

Crear pruebas unitarias y de integración específicas para HU-E2.

### Pruebas unitarias

Comprobar:

1. Consulta exitosa: PostgreSQL up.
2. Consulta con error: PostgreSQL down.
3. Consulta que excede el timeout: PostgreSQL down.
4. Respuesta HTTP 200 en estado saludable.
5. Respuesta HTTP 503 en estado no saludable.
6. Ausencia de información sensible en las respuestas.

Utilizar mocks cuando corresponda para no depender de PostgreSQL en las pruebas unitarias.

### Pruebas de integración

Utilizar exclusivamente la base de pruebas productos_upc_test.

Comprobar:

- GET /health sin token.
- Respuesta 200 cuando la base está disponible.
- Formato de respuesta.
- Ausencia de información sensible.
- Respuesta 503 simulada mediante una sustitución controlada del comportamiento del DataSource.

No detener PostgreSQL para simular fallos.

No utilizar la base de desarrollo para las pruebas de integración.

## 5. Docker

Crear api/Dockerfile.

La imagen debe:

- Utilizar Node.js 22.
- Implementar una construcción multietapa cuando sea apropiado.
- Compilar la API.
- Ejecutar la aplicación compilada.
- Utilizar dependencias de producción en la etapa final cuando sea viable.
- No copiar secretos ni archivos .env.
- Mantener una configuración razonable de seguridad y tamaño.

Crear api/.dockerignore para excluir archivos innecesarios, incluyendo:

- node_modules.
- dist.
- .env.
- archivos temporales.
- archivos de desarrollo que no se necesiten para la imagen.

### docker-compose.yml

Agregar el servicio api utilizando el perfil app.

Requisitos:

- Construir desde api/.
- Exponer el puerto 3000 del contenedor.
- Utilizar la configuración de entorno necesaria.
- Configurar DATABASE_URL para que el contenedor se conecte a db y no a localhost.
- Utilizar las variables PostgreSQL existentes sin duplicar innecesariamente configuraciones.
- Utilizar depends_on con condition: service_healthy para PostgreSQL.
- Configurar restart de forma razonable.
- Configurar el healthcheck utilizando Node y fetch, sin agregar curl ni otras dependencias.
- Utilizar GET /health como verificación.
- Definir interval, timeout, retries y start_period apropiados.

El servicio api debe quedar bajo un perfil llamado app.

El flujo habitual de desarrollo no debe verse afectado cuando se ejecuta Docker Compose sin activar ese perfil.

No cambiar el servicio PostgreSQL existente ni su volumen.

No cambiar Adminer.

## 6. Precauciones con los puertos

Actualmente existen procesos previamente iniciados en el entorno de desarrollo, incluido uno en el puerto 3000.

No detener, finalizar ni reiniciar procesos del host.

No iniciar el servicio api del perfil app si existe un conflicto de puerto.

Puedes validar la configuración de Compose y construir la imagen, siempre que no sea necesario detener procesos existentes ni interrumpir servicios.

Si la verificación real del healthcheck en Docker requiere liberar el puerto 3000, detente y solicita autorización antes de hacerlo.

## 7. Documentación

Actualizar exclusivamente la documentación necesaria para incorporar HU-E2:

- README.md raíz.
- api/README.md.
- ia/planificación, criterios de aceptación, decisiones técnicas y bitácora, según corresponda.

Documentar:

- GET /health.
- Respuestas saludables y no saludables.
- Cómo ejecutar la API dentro de Docker Compose utilizando el perfil app.
- Cómo consultar el estado del servicio.
- Diferencias entre el flujo de desarrollo actual y la modalidad Docker.
- Limitaciones de verificación que queden pendientes.

No modificar web/ porque el endpoint no requiere cambios en el Front.

## 8. Restricciones estrictas

- No modificar funcionalidades existentes.
- No modificar esquemas de base de datos.
- No modificar migraciones.
- No modificar los 109 productos de desarrollo.
- No realizar cargas de datos.
- No ejecutar operaciones destructivas.
- No detener PostgreSQL.
- No detener procesos del host.
- No modificar el servicio db salvo que sea absolutamente indispensable; si lo consideras necesario, detente y solicita autorización.
- No modificar Adminer.
- No instalar dependencias.
- No modificar el Front.
- No realizar push.
- No alterar commits anteriores.

## 9. Verificaciones

Ejecutar, cuando corresponda:

- Typecheck.
- ESLint.
- Prettier.
- Build.
- Pruebas unitarias.
- Pruebas de integración utilizando productos_upc_test.
- Verificación de regresión de las pruebas existentes.
- docker compose config.
- Construcción de la imagen Docker, si no afecta procesos ni servicios existentes.

Verificar también:

- Que el endpoint sea público.
- Que el 503 sea realmente HTTP 503.
- Que el timeout funcione.
- Que la respuesta no exponga secretos.
- Que el healthcheck de Compose utilice GET /health.
- Que el perfil app no altere el flujo habitual.
- Que el árbol Git solo contenga cambios autorizados.

La prueba de pérdida real de PostgreSQL queda pendiente de autorización expresa.

## 10. Commits

Organizar los cambios en commits independientes, siguiendo una separación lógica:

1. Implementación del endpoint.
2. Pruebas.
3. Docker y Compose.
4. Documentación.

Si la cantidad de cambios permite una separación razonable, mantener esa estructura.

No realizar push.

## 11. Informe final

Al finalizar, entregar:

- Resumen de implementación.
- Archivos creados.
- Archivos modificados.
- Arquitectura implementada.
- Respuestas del endpoint.
- Pruebas ejecutadas y resultados.
- Verificaciones de Docker.
- Limitaciones o pruebas pendientes.
- Resultado de git status.
- Hashes de los commits.
- Confirmación de que la base de desarrollo no fue modificada.
- Confirmación de que no se detuvieron procesos ni PostgreSQL.

Detente al finalizar y espera mi autorización para cualquier prueba adicional o siguiente etapa.

No iniciar la auditoría final todavía.
````
