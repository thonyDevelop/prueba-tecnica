import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  emptyProductForm,
  formToRequestBody,
  mapApiErrorToForm,
  productToForm,
} from '../src/lib/products/form.ts';
import type { Product } from '../src/types/api.ts';

const NOW = new Date(Date.UTC(2026, 10, 27, 18, 5, 9, 123));

const product: Product = {
  id: 21,
  sourceId: 102,
  upcCode: '010433218194',
  upcDescription: 'Agua Mineral 1.5L',
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
  dateAdded: '2026-03-10T15:20:00Z',
  updatedDate: '2026-04-02T18:45:00Z',
  addedBy: 'mrivera',
  modifiedBy: 'mrivera',
};

describe('formularios iniciales', () => {
  it('alta: fechas actuales en UTC y el usuario de la sesión', () => {
    assert.deepEqual(emptyProductForm('admin@prueba.local', NOW), {
      upcCode: '',
      upcDescription: '',
      categoryCode: '',
      subCategoryCode: '',
      dateAdded: '2026-11-27T18:05:09Z',
      updatedDate: '2026-11-27T18:05:09Z',
      addedBy: 'admin@prueba.local',
      modifiedBy: 'admin@prueba.local',
    });
  });

  it('edición: conserva dateAdded y addedBy; modifica a nombre de la sesión', () => {
    const values = productToForm(product, 'admin@prueba.local', NOW);
    assert.equal(values.upcCode, '010433218194');
    assert.equal(values.dateAdded, '2026-03-10T15:20:00Z');
    assert.equal(values.addedBy, 'mrivera');
    assert.equal(values.updatedDate, '2026-11-27T18:05:09Z');
    assert.equal(values.modifiedBy, 'admin@prueba.local');
  });

  it('edición: descripción null se muestra vacía', () => {
    const values = productToForm(
      { ...product, upcDescription: null },
      'admin',
      NOW,
    );
    assert.equal(values.upcDescription, '');
  });
});

describe('formToRequestBody', () => {
  it('produce el body que espera la API, con el UPC como texto', () => {
    const body = formToRequestBody(productToForm(product, 'admin', NOW));
    assert.deepEqual(body, {
      upcCode: '010433218194',
      upcDescription: 'Agua Mineral 1.5L',
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-AGU',
      dateAdded: '2026-03-10T15:20:00Z',
      updatedDate: '2026-11-27T18:05:09Z',
      addedBy: 'mrivera',
      modifiedBy: 'admin',
    });
    assert.equal(typeof body.upcCode, 'string');
    assert.equal(JSON.parse(JSON.stringify(body)).upcCode, '010433218194');
  });

  it('recorta espacios, pasa los códigos a mayúsculas y envía null sin descripción', () => {
    const body = formToRequestBody({
      ...emptyProductForm('admin', NOW),
      upcCode: ' 000000000001 ',
      upcDescription: '   ',
      categoryCode: ' beb ',
      subCategoryCode: 'beb-agu',
    });
    assert.equal(body.upcCode, '000000000001');
    assert.equal(body.upcDescription, null);
    assert.equal(body.categoryCode, 'BEB');
    assert.equal(body.subCategoryCode, 'BEB-AGU');
  });

  it('no incluye token, id ni rol', () => {
    const body = formToRequestBody(emptyProductForm('admin', NOW));
    for (const key of ['token', 'id', 'sourceId', 'role']) {
      assert.ok(!(key in body), key);
    }
  });
});

describe('mapApiErrorToForm', () => {
  it('ubica los 400 de validación en su campo', () => {
    const mapped = mapApiErrorToForm({
      status: 400,
      messages: [
        'upcCode debe tener exactamente 12 dígitos numéricos',
        'categoryCode es obligatorio',
        'updatedDate debe tener el formato YYYY-MM-DDTHH:mm:ssZ (UTC) y ser una fecha válida',
      ],
    });
    assert.deepEqual(Object.keys(mapped.fieldErrors).sort(), [
      'categoryCode',
      'upcCode',
      'updatedDate',
    ]);
    assert.equal(mapped.formError, null);
  });

  it('ubica los errores de clasificación del servicio', () => {
    assert.ok(
      mapApiErrorToForm({
        status: 400,
        messages: ['La subcategoría LAC-LEC no pertenece a la categoría BEB'],
      }).fieldErrors.subCategoryCode,
    );
    assert.ok(
      mapApiErrorToForm({
        status: 400,
        messages: ['La categoría XXX no existe'],
      }).fieldErrors.categoryCode,
    );
  });

  it('409 de UPC duplicado va al campo UPC', () => {
    const mapped = mapApiErrorToForm({
      status: 409,
      messages: ['El UPC 795106933306 ya existe'],
    });
    assert.equal(mapped.fieldErrors.upcCode, 'El UPC 795106933306 ya existe');
    assert.equal(mapped.formError, null);
  });

  it('409 genérico de la base de datos también va al UPC', () => {
    const mapped = mapApiErrorToForm({
      status: 409,
      messages: ['El registro ya existe'],
    });
    assert.equal(mapped.fieldErrors.upcCode, 'El registro ya existe');
  });

  it('403, 404 y 5xx quedan como error general', () => {
    for (const [status, message] of [
      [403, 'No tiene permisos para realizar esta operación'],
      [404, 'Producto 999 no existe'],
      [500, 'Error interno del servidor.'],
    ] as const) {
      const mapped = mapApiErrorToForm({ status, messages: [message] });
      assert.deepEqual(mapped.fieldErrors, {});
      assert.equal(mapped.formError, message);
    }
  });

  it('un 403 que menciona un campo no se ubica en el campo', () => {
    const mapped = mapApiErrorToForm({
      status: 403,
      messages: ['upcCode sin permiso'],
    });
    assert.deepEqual(mapped.fieldErrors, {});
  });
});
