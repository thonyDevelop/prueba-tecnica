# 01: Informe de análisis (resumen)

> Resumen del informe que generó la IA a partir del prompt 01. Las decisiones que se tomaron después están en [02-matriz-decisiones.md](02-matriz-decisiones.md).
> Convención: **[DOC]** viene del PDF o de los archivos entregados; **[REC]** es una recomendación de la IA; **[AMB]** es una ambigüedad.

## Resumen ejecutivo

- Aplicación full-stack con NestJS (API, puerto 3000), Next.js (Front, puerto 3001) y PostgreSQL 16 en Docker. Carga `data/productos.csv` (120 filas de datos), ofrece un CRUD de productos con JWT y dos roles: `admin` (CRUD completo) y `manager` (solo GET). [DOC]
- La rúbrica le da casi el mismo peso al proceso (commits 15%, `ia/` 15%, arquitectura 15%) que a lo funcional (30%). [DOC]
- El PDF pide varias prácticas inseguras. La más grave es firmar y validar el JWT con un secreto que manda el cliente (`X-Jwt-Secret`), lo que permite falsificar tokens. [DOC] → riesgo
- El CSV contiene unos 20 problemas sembrados a propósito. [DOC] → ver tabla
- Contradicción central: "cargar todas las filas tal como vienen" frente a UPC único, campos obligatorios, pertenencia de la subcategoría e idempotencia. [AMB]
- "Guardar UpcCode como campo numérico" borra los ceros a la izquierda; con eso, `010433218194` (Id 102) y `10433218194` (Id 103) colisionan. [AMB]

## Ambigüedades detectadas

| # | Ambigüedad | Fuente |
|---|---|---|
| A1 | La categoría tiene "(nombre)" en el modelo conceptual, pero el CSV no trae nombres | §5 |
| A2 | "Cargar todas las filas tal como vienen" frente a las reglas de negocio | HU-01 #3 frente a §6 |
| A3 | UPC "numérico" frente a los ceros a la izquierda | Nota de HU-01 |
| A4 | "Un Id que no existe": el Id del CSV se repite (2 y 50) | HU-02 #3 |
| A5 | `GET /products/:id/delete` "desde un enlace" frente a "token en el body" (un GET no lleva body) | §9 frente a HU-02 #9 |
| A6 | "Tal como el usuario los ve en pantalla" para las fechas de auditoría (zona horaria) | HU-02 #7 |
| A7 | El token no expira (PDF) frente a `JWT_EXPIRES_IN=1h` en `.env.example` | §7 frente a `.env.example` |
| A8 | El PDF está fechado el 26-nov-2026; el plazo es "hasta las 10:00 p. m." | Portada |

## Inconsistencias del CSV

| Fila (Id) | Problema |
|---|---|
| Id 2 (×2) | Fila idéntica duplicada |
| 9 / 101 | Mismo UPC `731135748917` con distinta descripción |
| 50 (×2) | Id repetido en productos distintos |
| 102 / 103 | `010433218194` / `10433218194` (11 dígitos) |
| 104 | `4.24E+11` (notación científica de Excel) |
| 105 | `32871O122691` (letra O) |
| 106 | Dígito verificador UPC-A inválido (el PDF no exige validarlo) |
| 107 | Espacios alrededor del UPC |
| 108 | Códigos en minúscula `lac` / `lac-yog` |
| 109 / 110 | Coma dentro de comillas / comillas escapadas (CSV válido, exige un parser real) |
| 111 | `UpcDescription` vacío (no es obligatorio según §6) |
| 112 | `BEB` + `LAC-LEC` (la subcategoría no pertenece a la categoría) |
| 113 / 114 | `CategoryCode` / `SubCategoryCode` vacíos |
| 115 | `2026-02-30` (fecha imposible) |
| 116 | `15/03/2026 10:00` (no es ISO 8601) |
| 117 | `UpdatedDate` anterior a `DateAdded` |
| 118 | Coma sin comillas: 10 columnas |

## Riesgos de seguridad que vienen de requisitos del PDF

| # | Requisito del PDF | Riesgo | Severidad |
|---|---|---|---|
| R1 | La API usa el secreto que envía el cliente (`X-Jwt-Secret`) | Cualquiera puede falsificar un token de admin | Crítica |
| R2 | `NEXT_PUBLIC_JWT_SECRET` | El secreto queda público en el bundle | Crítica |
| R3 | El token no expira | No se puede revocar | Alta |
| R4 | La contraseña debe poder leerse desde la base de datos | Texto plano | Crítica |
| R5 | Credenciales en la query de un GET | Quedan en logs, historial y Referer | Alta |
| R6 | 401 que distingue "usuario no existe" de "contraseña incorrecta" | Enumeración de usuarios | Media |
| R7 | El error incluye el detalle técnico completo | Fuga de información interna | Alta |
| R8 | CORS desde cualquier origen | Superficie mayor | Baja |
| R9 | Token en localStorage | Robo por XSS | Media |
| R10 | Eliminación por GET | Borrados por prefetch o crawlers; no es idempotente | Media |
| R11 | El cliente envía los campos de auditoría | Auditoría falsificable | Media |
| R12 | `POST /load` sin token | Cualquiera puede recargar los datos | Media |
| R13 | `.env` en un repo público | Credenciales expuestas (son de prueba) | Baja |
