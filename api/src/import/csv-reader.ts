import { CsvError, parse } from 'csv-parse/sync';
import { ImportFailedError } from './import.errors';

/** Encabezado exacto del archivo (§4 del enunciado). */
export const EXPECTED_HEADER = [
  'Id',
  'UpcDescription',
  'UpcCode',
  'CategoryCode',
  'SubCategoryCode',
  'DateAdded',
  'UpdatedDate',
  'AddedBy',
  'ModifiedBy',
] as const;

/** Fila del CSV tal como viene en el archivo, todavía sin validar. */
export interface CsvSourceRow {
  /** Número de línea en el archivo (el encabezado es la línea 1). */
  lineNumber: number;
  /** Texto original de la línea, sin el salto de línea final. */
  rawLine: string;
  /** Campos después de interpretar comillas y escapes, sin normalizar. */
  fields: string[];
}

interface CsvParseResult {
  record: string[];
  raw: string;
  info: { lines: number };
}

/**
 * Lee el CSV con csv-parse, que maneja comillas, comas dentro de comillas,
 * comillas escapadas ("") y campos vacíos.
 *
 * `relax_column_count: true` hace que una fila con una cantidad de columnas
 * distinta de 9 (por ejemplo, la fila 118 tiene una coma sin comillas) no aborte
 * todo el archivo. Esa fila llega igual y el validador la rechaza con
 * INVALID_COLUMN_COUNT, así que no se pierde ningún registro (decisiones D-I1 y D-I2).
 *
 * Errores que sí abortan la carga, porque no permiten interpretar el archivo de
 * forma confiable: encabezado distinto del esperado, comillas sin cerrar y
 * archivo vacío.
 */
export function readCatalogCsv(content: string): CsvSourceRow[] {
  let parsed: CsvParseResult[];
  try {
    // csv-parse/sync tipa el resultado como any; con raw+info cada elemento es { record, raw, info }.
    const result: unknown = parse(content, {
      bom: true,
      relax_column_count: true,
      skip_empty_lines: true,
      raw: true,
      info: true,
    });
    parsed = result as CsvParseResult[];
  } catch (error) {
    const detail = error instanceof CsvError ? error.message : String(error);
    throw new ImportFailedError(`El archivo CSV está mal formado: ${detail}`);
  }

  if (parsed.length === 0) {
    throw new ImportFailedError('El archivo CSV está vacío');
  }

  const [header, ...rows] = parsed;
  const headerOk =
    header.record.length === EXPECTED_HEADER.length &&
    EXPECTED_HEADER.every((name, i) => header.record[i]?.trim() === name);
  if (!headerOk) {
    throw new ImportFailedError(
      `El encabezado del CSV no es el esperado. Se esperaba: ${EXPECTED_HEADER.join(',')}`,
    );
  }

  return rows.map(({ record, raw, info }) => ({
    lineNumber: info.lines,
    // csv-parse puede dejar el \r de un fin de línea CRLF dentro de `raw`.
    rawLine: raw.replace(/[\r\n]+$/, ''),
    fields: record,
  }));
}
