/**
 * Pruebas unitarias del lector CSV, el validador de filas y el planificador.
 * No usan base de datos. Se ejecutan con el test runner nativo de Node:
 *   npm run test:import
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { parseIsoUtc } from '../../src/common/utils/iso-date';
import { hasValidUpcCheckDigit } from '../../src/common/utils/upc';
import { readCatalogCsv } from '../../src/import/csv-reader';
import {
  FIELD_LIMITS,
  validateCsvRow,
} from '../../src/import/csv-row.validator';
import { planImport } from '../../src/import/import-planner';
import { ImportFailedError } from '../../src/import/import.errors';

const CSV_PATH = resolve(__dirname, '../../../data/productos.csv');
const HEADER =
  'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';
const row = (...fields: string[]) => fields;
const VALID = row(
  '1',
  'Leche',
  '012345678905',
  'lac',
  ' lac-lec ',
  '2026-01-15T14:30:00Z',
  '2026-01-16T14:30:00Z',
  'ana',
  'luis',
);

describe('parseIsoUtc', () => {
  it('acepta YYYY-MM-DDTHH:mm:ssZ', () => {
    assert.equal(
      parseIsoUtc('2026-01-15T14:30:00Z')?.toISOString(),
      '2026-01-15T14:30:00.000Z',
    );
  });
  it('rechaza fechas imposibles que JavaScript normalizaría', () => {
    assert.equal(parseIsoUtc('2026-02-30T10:00:00Z'), null);
    assert.equal(parseIsoUtc('2026-13-01T10:00:00Z'), null);
    assert.equal(parseIsoUtc('2026-01-01T24:00:00Z'), null);
  });
  it('rechaza otros formatos', () => {
    assert.equal(parseIsoUtc('15/03/2026 10:00'), null);
    assert.equal(parseIsoUtc('2026-01-15T14:30:00.000Z'), null);
    assert.equal(parseIsoUtc('2026-01-15T14:30:00+02:00'), null);
    assert.equal(parseIsoUtc(''), null);
  });
});

describe('validateCsvRow', () => {
  it('normaliza espacios y pasa los códigos a mayúsculas', () => {
    const r = validateCsvRow(VALID);
    assert.ok(r.valid);
    assert.equal(r.data.categoryCode, 'LAC');
    assert.equal(r.data.subCategoryCode, 'LAC-LEC');
  });
  it('conserva el UPC como texto, con el cero inicial', () => {
    const r = validateCsvRow(VALID);
    assert.ok(r.valid);
    assert.equal(r.data.upcCode, '012345678905');
  });
  it('rechaza UPC que no tienen exactamente 12 dígitos', () => {
    for (const upc of [
      '10433218194',
      '4.24E+11',
      '32871O122691',
      '',
      '0123456789012',
    ]) {
      const r = validateCsvRow(
        row(...VALID.slice(0, 2), upc, ...VALID.slice(3)),
      );
      assert.equal(r.valid, false, upc);
      assert.ok(!r.valid && r.reasons.includes('INVALID_UPC'), upc);
    }
  });
  it('acumula todos los motivos de rechazo', () => {
    const r = validateCsvRow(
      row('1', 'x', 'abc', '', '', 'mal', 'mal', '', ''),
    );
    assert.ok(!r.valid);
    assert.deepEqual(r.reasons, [
      'INVALID_UPC',
      'MISSING_CATEGORY',
      'MISSING_SUBCATEGORY',
      'INVALID_DATE_ADDED',
      'INVALID_UPDATED_DATE',
      'MISSING_AUDIT_USER',
    ]);
  });
  it('rechaza filas con una cantidad de columnas distinta de 9', () => {
    const r = validateCsvRow([...VALID, 'extra']);
    assert.ok(!r.valid);
    assert.deepEqual(r.reasons, ['INVALID_COLUMN_COUNT']);
  });
  it('emite advertencias sin rechazar', () => {
    const r = validateCsvRow(
      row(
        '1',
        '',
        '600133890832',
        'LAC',
        'LAC-YOG',
        '2026-06-20T10:00:00Z',
        '2026-01-05T09:00:00Z',
        'a',
        'b',
      ),
    );
    assert.ok(r.valid);
    assert.deepEqual(r.warnings, [
      'EMPTY_DESCRIPTION',
      'UPDATED_BEFORE_ADDED',
      'UPC_CHECK_DIGIT',
    ]);
    assert.equal(r.data.upcDescription, null);
  });
  it('dígito verificador UPC-A', () => {
    assert.equal(hasValidUpcCheckDigit('012345678905'), true);
    assert.equal(hasValidUpcCheckDigit('600133890832'), false);
  });
  it('rechaza campos que superan los límites de la base de datos', () => {
    const r = validateCsvRow(
      row(
        '1',
        'x'.repeat(FIELD_LIMITS.upcDescription + 1),
        '012345678905',
        'C'.repeat(FIELD_LIMITS.categoryCode + 1),
        'S'.repeat(FIELD_LIMITS.subCategoryCode + 1),
        '2026-01-01T00:00:00Z',
        '2026-01-01T00:00:00Z',
        'a',
        'u'.repeat(FIELD_LIMITS.auditUser + 1),
      ),
    );
    assert.ok(!r.valid);
    assert.deepEqual(r.reasons, [
      'DESCRIPTION_TOO_LONG',
      'CATEGORY_TOO_LONG',
      'SUBCATEGORY_TOO_LONG',
      'AUDIT_USER_TOO_LONG',
    ]);
  });
  it('acepta los límites exactos y cuenta caracteres como PostgreSQL (emojis = 1)', () => {
    const r = validateCsvRow(
      row(
        '1',
        '😀'.repeat(FIELD_LIMITS.upcDescription),
        '012345678905',
        'C'.repeat(FIELD_LIMITS.categoryCode),
        'S'.repeat(FIELD_LIMITS.subCategoryCode),
        '2026-01-01T00:00:00Z',
        '2026-01-01T00:00:00Z',
        'u'.repeat(FIELD_LIMITS.auditUser),
        'b',
      ),
    );
    assert.ok(r.valid);
  });
  it('guarda source_id NULL si el Id no cabe en INTEGER', () => {
    const r = validateCsvRow(['2147483648', ...VALID.slice(1)]);
    assert.ok(r.valid);
    assert.equal(r.data.sourceId, null);
    const ok = validateCsvRow(['2147483647', ...VALID.slice(1)]);
    assert.ok(ok.valid);
    assert.equal(ok.data.sourceId, 2147483647);
  });
});

describe('readCatalogCsv', () => {
  it('soporta comas dentro de comillas, comillas escapadas y campos vacíos', () => {
    const rows = readCatalogCsv(
      `${HEADER}\n1,"A, B",012345678905,X,X-Y,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,a,b\n2,"Agua ""P""",012345678905,X,X-Y,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,a,b\n3,,012345678905,,X-Y,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,a,b\n`,
    );
    assert.equal(rows[0].fields[1], 'A, B');
    assert.equal(rows[1].fields[1], 'Agua "P"');
    assert.equal(rows[2].fields[1], '');
    assert.equal(rows[2].fields[3], '');
    assert.deepEqual(
      rows.map((r) => r.lineNumber),
      [2, 3, 4],
    );
  });
  it('conserva el texto original de cada línea', () => {
    const rows = readCatalogCsv(`${HEADER}\r\n1,"A, B",x,y,z,a,b,c,d\r\n`);
    assert.equal(rows[0].rawLine, '1,"A, B",x,y,z,a,b,c,d');
  });
  it('falla con un encabezado distinto, un archivo vacío o comillas sin cerrar', () => {
    assert.throws(() => readCatalogCsv('a,b,c\n1,2,3\n'), ImportFailedError);
    assert.throws(() => readCatalogCsv(''), ImportFailedError);
    assert.throws(
      () => readCatalogCsv(`${HEADER}\n1,"sin cerrar,x,y,z,a,b,c,d\n`),
      ImportFailedError,
    );
  });
});

describe('planImport sobre data/productos.csv', () => {
  const plan = planImport(readCatalogCsv(readFileSync(CSV_PATH, 'utf8')));
  const byLine = (line: number) =>
    plan.rows.find((r) => r.lineNumber === line)!;
  const lines = (status: string) =>
    plan.rows.filter((r) => r.status === status).map((r) => r.lineNumber);

  it('procesa las 120 filas: 109 aceptadas, 1 duplicada, 1 reemplazada, 9 rechazadas', () => {
    assert.equal(plan.rows.length, 120);
    assert.equal(lines('accepted').length, 109);
    assert.deepEqual(lines('duplicate'), [17]);
    assert.deepEqual(lines('superseded'), [10]);
    assert.equal(lines('rejected').length, 9);
  });
  it('genera 109 productos, 5 categorías y 17 subcategorías', () => {
    assert.equal(plan.products.length, 109);
    assert.deepEqual([...plan.categoryCodes].sort(), [
      'BEB',
      'LAC',
      'LIM',
      'PAN',
      'SNK',
    ]);
    assert.equal(plan.subcategories.size, 17);
  });
  it('rechaza cada fila con el motivo esperado', () => {
    const rejected = Object.fromEntries(
      plan.rows
        .filter((r) => r.status === 'rejected')
        .map((r) => [r.sourceIdText, r.reasons.join('|')]),
    );
    assert.deepEqual(rejected, {
      '103': 'INVALID_UPC',
      '104': 'INVALID_UPC',
      '105': 'INVALID_UPC',
      '112': 'SUBCATEGORY_CATEGORY_MISMATCH',
      '113': 'MISSING_CATEGORY',
      '114': 'MISSING_SUBCATEGORY',
      '115': 'INVALID_DATE_ADDED',
      '116': 'INVALID_DATE_ADDED',
      '118': 'INVALID_COLUMN_COUNT',
    });
  });
  it('registra las advertencias de las filas 106, 111 y 117', () => {
    const warned = Object.fromEntries(
      plan.rows
        .filter((r) => r.warnings.length)
        .map((r) => [r.sourceIdText, r.warnings.join('|')]),
    );
    assert.deepEqual(warned, {
      '106': 'UPC_CHECK_DIGIT',
      '111': 'EMPTY_DESCRIPTION',
      '117': 'UPDATED_BEFORE_ADDED',
    });
  });
  it('Id 2 duplicado: la segunda copia (línea 17) es duplicate de la línea 3', () => {
    assert.equal(byLine(17).status, 'duplicate');
    assert.equal(byLine(17).keptLineNumber, 3);
    assert.equal(byLine(3).status, 'accepted');
  });
  it('UPC 731135748917: gana el Id 101 (UpdatedDate más reciente) sobre el Id 9', () => {
    assert.equal(byLine(10).sourceIdText, '9');
    assert.equal(byLine(10).status, 'superseded');
    assert.equal(byLine(10).keptLineNumber, 11);
    const product = plan.products.find((p) => p.upcCode === '731135748917');
    assert.equal(product?.sourceId, 101);
    assert.equal(product?.upcDescription, 'Jugo de Naranja Natural 1L');
  });
  it('conserva el cero inicial del UPC 010433218194 (Id 102)', () => {
    assert.equal(
      plan.products.find((p) => p.sourceId === 102)?.upcCode,
      '010433218194',
    );
  });
  it('la fila 118 (columna desplazada) se rechaza pero conserva su línea original', () => {
    const r = plan.rows.find((x) => x.sourceIdText === '118')!;
    assert.equal(r.lineNumber, 116);
    assert.match(
      r.rawLine,
      /^118,Cereal Maíz Azucarado 500g, Pack 2,930103105183/,
    );
  });
  it('la fila 112 contradice la categoría de LAC-LEC y no crea la combinación BEB/LAC-LEC', () => {
    assert.equal(plan.subcategories.get('LAC-LEC'), 'LAC');
    assert.ok(!plan.products.some((p) => p.upcCode === '166978480180'));
  });
  it('respeta la categoría de una subcategoría que ya existe en la base de datos', () => {
    const p = planImport(
      readCatalogCsv(
        `${HEADER}\n1,x,012345678905,BEB,LAC-LEC,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,a,b\n`,
      ),
      new Map([['LAC-LEC', 'LAC']]),
    );
    assert.deepEqual(p.rows[0].reasons, ['SUBCATEGORY_CATEGORY_MISMATCH']);
    assert.equal(p.subcategories.size, 0);
  });
});
