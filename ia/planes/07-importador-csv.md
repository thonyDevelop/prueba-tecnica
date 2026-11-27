# 07: Importador CSV (Etapa 3)

Este documento describe cómo funciona la carga inicial de `data/productos.csv`. Las decisiones de referencia están en [02-matriz-decisiones.md](02-matriz-decisiones.md) (D-I1 a D-I12, D-S3 y D-S12).

## Arquitectura

```
cli/load.ts ──┐                      (npm run db:load [ruta])
              ├──► ImportService.importFile(ruta)
import.controller.ts (POST /load) ┘   (desactivado por defecto)
                                    │
     ┌──────────────────────────────┼──────────────────────────────┐
     ▼                              ▼                              ▼
 csv-reader.ts               csv-row.validator.ts            import-planner.ts
 (csv-parse: comillas,       (una fila aislada: trim,        (reglas entre filas:
  escapes, campos vacíos,     mayúsculas, UPC, fechas,        pertenencia de la subcategoría,
  encabezado, línea y         obligatorios, advertencias)     duplicados por UPC)
  texto originales)
                    └────── funciones puras, se prueban sin base de datos ──────┘
                                    │
                                    ▼
                 ImportService.persist (UNA transacción + advisory lock)
   import_runs → categories → subcategories → products + import_ledger → import_rows → users
```

| Archivo | Responsabilidad |
|---|---|
| `src/import/csv-reader.ts` | Parsea con `csv-parse` (`relax_column_count`, `raw`, `info`). Valida el encabezado y devuelve, por fila, `{ lineNumber, rawLine, fields }` |
| `src/import/csv-row.validator.ts` | Normaliza y valida una fila. Devuelve los datos tipados o los motivos de rechazo, junto con las advertencias |
| `src/import/import-planner.ts` | Aplica las reglas que involucran varias filas. Decide el estado de cada fila y el conjunto de categorías, subcategorías y productos |
| `src/import/import.service.ts` | Lectura y SHA-256, transacción, inserts idempotentes, resumen y registro de las ejecuciones fallidas |
| `src/import/initial-users.ts` | Usuarios del enunciado (§7) y costo de bcrypt |
| `src/cli/load.ts` | Comando `db:load`: resumen legible y código de salida 0 o 1 |
| `src/import/import.controller.ts` | `POST /load`, solo si `LOAD_ENDPOINT_ENABLED=true` |
| `src/common/utils/iso-date.ts`, `upc.ts` | Validación estricta de fechas ISO UTC y de UPC; se reutilizarán en el CRUD |

## Flujo de procesamiento

1. **Lectura:** se lee el archivo como bytes y se calcula su SHA-256. Si no existe, la carga falla con `ImportFailedError`.
2. **Parseo:** `csv-parse` interpreta las comillas y los escapes. Una fila con un número de columnas distinto de 9 no aborta el archivo: llega al validador. Un encabezado distinto, unas comillas sin cerrar o un archivo vacío **sí** abortan la carga.
3. **Transacción:** empieza una única transacción y se toma un `pg_advisory_xact_lock`, para que dos cargas no puedan correr a la vez.
4. **Planificación:** se cargan las subcategorías que ya existen y se aplican las reglas en orden de archivo.
5. **Inserción:** se registra la ejecución en `import_runs`. Después se insertan, todos con `ON CONFLICT DO NOTHING`:
   - categorías;
   - subcategorías;
   - productos nuevos, junto con su registro en `import_ledger`;
   - filas originales (`import_rows`);
   - usuarios.
6. **Cierre:** se guarda `finished_at` y el resumen (`summary`, jsonb), y se confirma la transacción.
7. **Si algo falla:** se revierte la transacción **completa**. Aparte, se registra en `import_runs` una fila sin `finished_at` con `summary = { status: 'failed', error }`. El CLI termina con código 1.

## Reglas de validación (por fila)

| Regla | Resultado |
|---|---|
| Número de columnas distinto de 9 | Rechazo `INVALID_COLUMN_COUNT` |
| `trim` en todos los campos; códigos de categoría y subcategoría en mayúsculas | Normalización (D-I3) |
| UPC distinto de `^\d{12}$` (se trata siempre como texto y conserva los ceros a la izquierda) | Rechazo `INVALID_UPC` |
| CategoryCode vacío / SubCategoryCode vacío | Rechazo `MISSING_CATEGORY` / `MISSING_SUBCATEGORY` |
| DateAdded / UpdatedDate que no son `YYYY-MM-DDTHH:mm:ssZ` o que no existen (validación de ida y vuelta: `2026-02-30` se rechaza) | Rechazo `INVALID_DATE_ADDED` / `INVALID_UPDATED_DATE` |
| AddedBy o ModifiedBy vacíos | Rechazo `MISSING_AUDIT_USER` (D-I6) |
| Descripción > 255, CategoryCode > 20, SubCategoryCode > 30, AddedBy/ModifiedBy > 100 caracteres (los límites reales de las columnas, contados como en PostgreSQL) | Rechazo `DESCRIPTION_TOO_LONG` / `CATEGORY_TOO_LONG` / `SUBCATEGORY_TOO_LONG` / `AUDIT_USER_TOO_LONG` |
| Descripción vacía | Advertencia `EMPTY_DESCRIPTION`; se guarda NULL |
| UpdatedDate anterior a DateAdded | Advertencia `UPDATED_BEFORE_ADDED` |
| Dígito verificador UPC-A inválido | Advertencia `UPC_CHECK_DIGIT` |
| Id que no es un entero o no cabe en INTEGER (> 2 147 483 647) | `source_id` NULL. El Id no es obligatorio según §6; no ocurre en el CSV |

Una fila rechazada acumula **todos** sus motivos.

## Reglas entre filas

- **Pertenencia (D-I7):** la categoría de una subcategoría la fija la base de datos, si la subcategoría ya existe. Si no existe, la fija su primera aparición válida en el archivo. Las filas que la contradicen se rechazan con `SUBCATEGORY_CATEGORY_MISMATCH`. No se usan prefijos para corregir datos.
- **Duplicados (D-I4, D-I5):** las filas válidas se agrupan por UPC. Gana la de `UpdatedDate` más reciente; si hay empate, la primera. Las demás quedan como `duplicate` si son idénticas a la ganadora en los 9 campos normalizados, o como `superseded` si difieren. En ambos casos se guarda `keptLine`, la línea de la fila que se conservó.

## Idempotencia

| Elemento | Mecanismo |
|---|---|
| Categorías, subcategorías | PK y `ON CONFLICT DO NOTHING` |
| Productos | Solo se insertan los UPC que no están en `import_ledger`. Además, `ON CONFLICT (upc_code) DO NOTHING` protege los que ya existen en `products` (por ejemplo, creados desde el CRUD) |
| Ediciones del CRUD | Nunca se ejecuta un UPDATE sobre `products` |
| Productos eliminados | El ledger registra **todos** los UPC válidos procesados, también los que ya existían y no se insertaron. Un producto eliminado nunca se vuelve a crear desde el CSV |
| Filas originales | `UNIQUE (file_sha256, line_number)`: el mismo archivo no duplica filas |
| Usuarios | `UNIQUE (username)`: si ya existen, no se vuelve a calcular el hash ni se insertan |
| Ejecuciones | Cada ejecución crea su propia fila en `import_runs`. `alreadyProcessed = true` indica que ese SHA-256 ya tenía una carga terminada |

## Resultado de la carga inicial (base de desarrollo)

| Concepto | Valor |
|---|---|
| Filas leídas / registradas en `import_rows` | 120 / 120 |
| Aceptadas / duplicadas / reemplazadas / rechazadas | 109 / 1 / 1 / 9 |
| Productos / categorías / subcategorías / usuarios | 109 / 5 / 17 / 2 |
| SHA-256 de `productos.csv` | `7166e20c50f729b7c8cf03555314595ecd7868bce2a4fae5e12738db9669fe49` |

**Filas rechazadas:**

| Línea | Id | Motivo |
|---|---|---|
| 32 | 103 | `INVALID_UPC` |
| 39 | 104 | `INVALID_UPC` |
| 45 | 105 | `INVALID_UPC` |
| 81 | 112 | `SUBCATEGORY_CATEGORY_MISMATCH` |
| 86 | 113 | `MISSING_CATEGORY` |
| 91 | 114 | `MISSING_SUBCATEGORY` |
| 101 | 115 | `INVALID_DATE_ADDED` |
| 106 | 116 | `INVALID_DATE_ADDED` |
| 116 | 118 | `INVALID_COLUMN_COUNT` |

**Advertencias (las filas se aceptan):**

| Línea | Id | Advertencia |
|---|---|---|
| 49 | 106 | `UPC_CHECK_DIGIT` |
| 76 | 111 | `EMPTY_DESCRIPTION` |
| 111 | 117 | `UPDATED_BEFORE_ADDED` |

**Duplicados:**
- Línea 17 (Id 2): copia idéntica de la línea 3.
- Línea 10 (Id 9): reemplazada por la línea 11 (Id 101).

## Pruebas

**Jest sigue sin poder ejecutarse en esta máquina:** falta el Visual C++ Redistributable, como se explica en la bitácora. Las pruebas se escribieron con el **test runner nativo de Node** (`node:test` + `node:assert`), que no necesita dependencias nuevas:

```bash
cd api && npm run test:import     # requiere PostgreSQL levantado
```

| Archivo | Tipo | Pruebas |
|---|---|---|
| `test/import/import-planner.test.ts` | Unitarias, sin base de datos | 26 |
| `test/import/import.integration.test.ts` | Integración, contra `productos_upc_test` (base aparte, creada automáticamente) | 17 |

Resultado: **43 de 43** pasan con Node 22.23.5 (después de la corrección de cierre; antes, 37 de 37 con Node 22 y con Node 26). Cubren los 17 puntos que pidió el prompt de la etapa:
- totales;
- productos, categorías y subcategorías;
- rechazos y advertencias;
- el Id 2;
- los Ids 9 y 101;
- el cero inicial;
- la columna desplazada;
- la fecha imposible;
- la categoría o subcategoría faltante;
- la pertenencia;
- la recarga;
- una edición que se mantiene;
- un borrado que no reaparece;
- archivos con errores (encabezado inválido y fallo de base de datos a mitad de la transacción).

Las pruebas no tocan la base de desarrollo, y el código de producción no se modificó para que pasaran.
