# Prompt 07: Corrección de cierre de la Etapa 3

**Herramienta:** Claude Code (Claude Opus 5.5)
**Bitácora:** [../planes/06-bitacora-implementacion.md](../planes/06-bitacora-implementacion.md) (sección "Corrección de cierre de la Etapa 3")

````text
Antes de iniciar la Etapa 4, realiza únicamente una corrección de cierre de la Etapa 3.

**Objetivo:** garantizar que una nueva importación nunca resucite un producto eliminado cuyo UPC estaba presente en el CSV.

1. Revisa `import_ledger` y el flujo actual de `ImportService`.
2. Asegúrate de registrar todos los UPC válidos del CSV procesado, incluso cuando el producto ya existía y no fue insertado por la importación.
3. La solución debe conservar estas garantías:
   - Una nueva importación no duplica productos.
   - No sobrescribe productos modificados por el CRUD.
   - No recrea productos eliminados cuyo UPC ya fue procesado.
   - No altera la trazabilidad de las filas originales.
4. Agrega pruebas de integración que cubran:
   - Un producto existente antes de la primera importación.
   - La importación registra su UPC en el ledger.
   - Se elimina el producto.
   - Se vuelve a ejecutar la importación.
   - El producto no reaparece.
5. Revisa también la validación de longitudes: los campos que superen los límites reales de la base de datos deben rechazarse por fila, con un motivo claro, sin abortar toda la carga.
6. Ejecuta todas las pruebas, typecheck, ESLint, Prettier y build.
7. Documenta los cambios y crea un commit específico de corrección.
8. No modifiques autenticación, CRUD, frontend ni otras funcionalidades.

No reinicies la base de desarrollo. No elimines datos. Si la solución requiere modificar el esquema, detente y explica el impacto antes de hacerlo.

Al terminar, entrega el resumen de cambios, pruebas, commit y estado de Git. **Detente y espera autorización para comenzar la Etapa 4.**
````
