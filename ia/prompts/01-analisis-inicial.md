# Prompt 01: Análisis inicial

**Herramienta:** Claude Code (Claude Opus 5.5)
**Resultado:** [../planes/01-informe-analisis.md](../planes/01-informe-analisis.md)

```text
Actúa como arquitecto de software senior especializado en NestJS, Next.js, TypeScript y PostgreSQL.

Estoy desarrollando una prueba técnica para un catálogo de productos UPC.

Tu primera tarea es analizar exhaustivamente los documentos existentes en este directorio.

INSTRUCCIONES:

1. Identifica todos los archivos y carpetas existentes.
2. Lee completamente el PDF de la prueba técnica.
3. Analiza el README.md.
4. Examina docker-compose.yml y .env.example.
5. Inspecciona el archivo data/productos.csv.
6. Identifica requisitos funcionales y no funcionales.
7. Analiza las historias de usuario HU-01, HU-02, HU-03 y HU-04.
8. Identifica las reglas de negocio y validaciones.
9. Propón el modelo relacional de PostgreSQL.
10. Propón la arquitectura del backend NestJS.
11. Propón la arquitectura del frontend Next.js.
12. Define los endpoints y sus métodos HTTP según el documento.
13. Identifica inconsistencias en el CSV y posibles problemas de importación.
14. Identifica riesgos de seguridad y decisiones técnicas que debemos documentar.

ENTREGABLE:

Presenta un informe organizado con:

- Resumen ejecutivo.
- Requisitos funcionales y no funcionales.
- Análisis de cada historia de usuario.
- Modelo de datos propuesto.
- Arquitectura backend y frontend.
- Estructura de carpetas recomendada.
- Endpoints propuestos.
- Estrategia de importación del CSV.
- Riesgos técnicos.
- Plan de implementación por etapas.
- Matriz de cumplimiento de requisitos.

RESTRICCIONES:

- No crees archivos.
- No modifiques archivos.
- No elimines archivos.
- No instales dependencias.
- No ejecutes comandos que alteren el proyecto.
- No inventes información que no esté en los documentos.
- Distingue claramente los requisitos del documento de tus recomendaciones.
- Si encuentras ambigüedades, indícalas.

Al finalizar, presenta el informe y espera mi autorización antes de implementar cualquier cosa.
```
