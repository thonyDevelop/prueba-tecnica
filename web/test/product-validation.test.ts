import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  firstInvalidField,
  hasErrors,
  isIsoUtcDate,
  toIsoUtc,
  validateProductForm,
  type ProductFormValues,
  type ValidationContext,
} from '../src/lib/products/validation.ts';

const valid: ProductFormValues = {
  upcCode: '010433218194',
  upcDescription: 'Agua Mineral 1.5L',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
  dateAdded: '2026-03-10T15:20:00Z',
  updatedDate: '2026-04-02T18:45:00Z',
  addedBy: 'admin@prueba.local',
  modifiedBy: 'admin@prueba.local',
};
const ctx: ValidationContext = {
  existingUpcs: new Map([['795106933306', 1]]),
  subcategoryCodes: ['BEB-AGU', 'BEB-ENE'],
};
const errorsFor = (patch: Partial<ProductFormValues>, c = ctx) =>
  validateProductForm({ ...valid, ...patch }, c);

describe('validateProductForm: UPC', () => {
  it('acepta 12 dígitos con ceros a la izquierda', () => {
    assert.deepEqual(errorsFor({}), {});
    assert.deepEqual(errorsFor({ upcCode: '000000000001' }), {});
  });

  it('acepta espacios alrededor (se recortan)', () => {
    assert.equal(errorsFor({ upcCode: ' 010433218194 ' }).upcCode, undefined);
  });

  it('exige el UPC', () => {
    assert.equal(errorsFor({ upcCode: '' }).upcCode, 'El UPC es obligatorio.');
    assert.equal(
      errorsFor({ upcCode: '   ' }).upcCode,
      'El UPC es obligatorio.',
    );
  });

  it('rechaza largos distintos de 12 y caracteres no numéricos', () => {
    for (const upc of [
      '12345',
      '01043321819',
      '0104332181945',
      '32871O122691', // letra O
      '0104 3321819',
      '-10433218194',
      '1.0433218194',
      '١٢٣٤٥٦٧٨٩٠١٢', // dígitos arábigos: no son ASCII
    ]) {
      assert.match(
        errorsFor({ upcCode: upc }).upcCode ?? '',
        /exactamente 12 dígitos/,
        upc,
      );
    }
  });

  it('avisa si el UPC ya existe en el listado (HU-02 #5)', () => {
    assert.equal(
      errorsFor({ upcCode: '795106933306' }).upcCode,
      'El UPC 795106933306 ya existe en el catálogo.',
    );
  });

  it('al editar, el UPC propio no cuenta como duplicado', () => {
    const editing = { ...ctx, currentId: 1 };
    assert.equal(
      errorsFor({ upcCode: '795106933306' }, editing).upcCode,
      undefined,
    );
    const other = { ...ctx, currentId: 2 };
    assert.match(
      errorsFor({ upcCode: '795106933306' }, other).upcCode ?? '',
      /ya existe/,
    );
  });
});

describe('validateProductForm: obligatorios y longitudes', () => {
  it('exige categoría y subcategoría', () => {
    const errors = errorsFor({ categoryCode: '', subCategoryCode: '' });
    assert.equal(errors.categoryCode, 'La categoría es obligatoria.');
    assert.equal(errors.subCategoryCode, 'La subcategoría es obligatoria.');
  });

  it('la descripción es opcional', () => {
    assert.equal(errorsFor({ upcDescription: '' }).upcDescription, undefined);
  });

  it('la descripción admite 255 caracteres y rechaza 256', () => {
    assert.equal(
      errorsFor({ upcDescription: 'a'.repeat(255) }).upcDescription,
      undefined,
    );
    assert.match(
      errorsFor({ upcDescription: 'a'.repeat(256) }).upcDescription ?? '',
      /255/,
    );
  });

  it('cuenta puntos de código, como PostgreSQL (un emoji = 1)', () => {
    assert.equal(
      errorsFor({ upcDescription: '🍎'.repeat(255) }).upcDescription,
      undefined,
    );
  });

  it('la subcategoría debe pertenecer a la categoría elegida', () => {
    assert.match(
      errorsFor({ subCategoryCode: 'LAC-LEC' }).subCategoryCode ?? '',
      /no pertenece a la categoría BEB/,
    );
  });

  it('sin opciones cargadas no se valida la pertenencia (lo hace la API)', () => {
    const noOptions = { existingUpcs: new Map<string, number>() };
    assert.equal(
      errorsFor({ subCategoryCode: 'LAC-LEC' }, noOptions).subCategoryCode,
      undefined,
    );
  });

  it('exige los usuarios de auditoría con un máximo de 100', () => {
    assert.match(errorsFor({ addedBy: '' }).addedBy ?? '', /obligatorio/);
    assert.match(
      errorsFor({ modifiedBy: 'u'.repeat(101) }).modifiedBy ?? '',
      /100/,
    );
  });

  it('informa el primer campo inválido en el orden de pantalla', () => {
    const errors = errorsFor({ subCategoryCode: '', upcCode: '' });
    assert.ok(hasErrors(errors));
    assert.equal(firstInvalidField(errors), 'upcCode');
    assert.equal(firstInvalidField({}), null);
  });
});

describe('fechas UTC ISO 8601', () => {
  it('acepta YYYY-MM-DDTHH:mm:ssZ válidas', () => {
    for (const d of [
      '2026-01-15T14:30:00Z',
      '2024-02-29T00:00:00Z',
      '2026-12-31T23:59:59Z',
    ]) {
      assert.ok(isIsoUtcDate(d), d);
    }
  });

  it('rechaza otros formatos y fechas inexistentes', () => {
    for (const d of [
      '',
      '2026-01-15',
      '2026-01-15T14:30:00',
      '2026-01-15T14:30:00.000Z',
      '2026-01-15T14:30:00+00:00',
      '2026-01-15 14:30:00Z',
      '15/01/2026',
      '2026-02-30T10:00:00Z',
      '2025-02-29T10:00:00Z',
      '2026-01-15T24:00:00Z',
      '2026-13-01T00:00:00Z',
    ]) {
      assert.ok(!isIsoUtcDate(d), d);
    }
  });

  it('el formulario marca la fecha obligatoria o inválida', () => {
    assert.match(errorsFor({ dateAdded: '' }).dateAdded ?? '', /obligatoria/);
    assert.match(
      errorsFor({ updatedDate: '2026-02-30T10:00:00Z' }).updatedDate ?? '',
      /YYYY-MM-DDTHH:mm:ssZ/,
    );
  });

  it('toIsoUtc quita los milisegundos y produce una fecha válida', () => {
    const iso = toIsoUtc(new Date(Date.UTC(2026, 0, 15, 14, 30, 0, 987)));
    assert.equal(iso, '2026-01-15T14:30:00Z');
    assert.ok(isIsoUtcDate(iso));
  });
});
