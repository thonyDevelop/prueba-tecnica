import type { ImportRowStatus } from './import-row.entity';
import type { CsvSourceRow } from './csv-reader';
import {
  ImportWarning,
  REJECTION_REASONS,
  RejectionReason,
  ValidRowData,
  validateCsvRow,
} from './csv-row.validator';

/** Resultado de una fila después de aplicar todas las reglas. */
export interface PlannedRow {
  lineNumber: number;
  rawLine: string;
  /** Id del CSV tal como viene (texto), solo para los informes. */
  sourceIdText: string;
  status: ImportRowStatus;
  reasons: RejectionReason[];
  warnings: ImportWarning[];
  /** Presente en las filas válidas (accepted, duplicate o superseded). */
  data?: ValidRowData;
  /** En duplicate o superseded: línea de la fila que se conserva. */
  keptLineNumber?: number;
}

export interface ImportPlan {
  rows: PlannedRow[];
  /** Códigos de categoría presentes en filas válidas. */
  categoryCodes: string[];
  /** Subcategoría → categoría, tomadas de filas válidas. */
  subcategories: Map<string, string>;
  /** Un producto por UPC: el ganador de cada grupo (status = accepted). */
  products: ValidRowData[];
}

/**
 * Aplica las reglas que dependen de más de una fila. Es una función pura: no
 * accede a la base de datos, así se puede probar de forma aislada.
 *
 * 1. Validación individual de cada fila (csv-row.validator).
 * 2. Pertenencia subcategoría → categoría (D-I7): la categoría de una
 *    subcategoría la fija la base de datos si ya existe; si no, su primera
 *    aparición válida en el archivo. Las filas que la contradicen se rechazan con
 *    SUBCATEGORY_CATEGORY_MISMATCH. No se usan prefijos para corregir datos.
 * 3. Duplicados por UPC (D-I4, D-I5): gana la fila con UpdatedDate más reciente
 *    (en caso de empate, la primera). Las copias idénticas a la ganadora quedan
 *    como `duplicate`; las que difieren, como `superseded`.
 */
export function planImport(
  sourceRows: CsvSourceRow[],
  existingSubcategories: ReadonlyMap<string, string> = new Map(),
): ImportPlan {
  const subcategories = new Map(existingSubcategories);
  const newSubcategories = new Map<string, string>();

  // Pasos 1 y 2, en orden de archivo.
  const rows: PlannedRow[] = sourceRows.map((source) => {
    const base = {
      lineNumber: source.lineNumber,
      rawLine: source.rawLine,
      sourceIdText: (source.fields[0] ?? '').trim(),
    };
    const result = validateCsvRow(source.fields);
    if (!result.valid) {
      return {
        ...base,
        status: 'rejected',
        reasons: result.reasons,
        warnings: result.warnings,
      };
    }

    const { categoryCode, subCategoryCode } = result.data;
    const owner = subcategories.get(subCategoryCode);
    if (owner !== undefined && owner !== categoryCode) {
      return {
        ...base,
        status: 'rejected',
        reasons: [REJECTION_REASONS.SUBCATEGORY_CATEGORY_MISMATCH],
        warnings: result.warnings,
      };
    }
    if (owner === undefined) {
      subcategories.set(subCategoryCode, categoryCode);
      newSubcategories.set(subCategoryCode, categoryCode);
    }
    return {
      ...base,
      status: 'accepted',
      reasons: [],
      warnings: result.warnings,
      data: result.data,
    };
  });

  // Paso 3: agrupar por UPC las filas válidas.
  const byUpc = new Map<string, PlannedRow[]>();
  for (const row of rows) {
    if (!row.data) continue;
    const group = byUpc.get(row.data.upcCode) ?? [];
    group.push(row);
    byUpc.set(row.data.upcCode, group);
  }

  const products: ValidRowData[] = [];
  for (const group of byUpc.values()) {
    const winner = group.reduce((best, row) =>
      row.data!.updatedDate > best.data!.updatedDate ? row : best,
    );
    products.push(winner.data!);
    for (const row of group) {
      if (row === winner) continue;
      row.status = sameData(row.data!, winner.data!)
        ? 'duplicate'
        : 'superseded';
      row.keptLineNumber = winner.lineNumber;
    }
  }

  const validRows = rows.filter((r) => r.data);
  return {
    rows,
    categoryCodes: [...new Set(validRows.map((r) => r.data!.categoryCode))],
    subcategories: newSubcategories,
    products,
  };
}

function sameData(a: ValidRowData, b: ValidRowData): boolean {
  return (
    a.sourceId === b.sourceId &&
    a.upcDescription === b.upcDescription &&
    a.upcCode === b.upcCode &&
    a.categoryCode === b.categoryCode &&
    a.subCategoryCode === b.subCategoryCode &&
    a.dateAdded.getTime() === b.dateAdded.getTime() &&
    a.updatedDate.getTime() === b.updatedDate.getTime() &&
    a.addedBy === b.addedBy &&
    a.modifiedBy === b.modifiedBy
  );
}
