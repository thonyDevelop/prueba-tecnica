import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { productActions } from '../src/lib/auth/permissions.ts';
import {
  deleteReducer,
  initialDeleteState,
  type DeleteState,
} from '../src/lib/products/delete-reducer.ts';
import { emptyProductForm, productToForm } from '../src/lib/products/form.ts';
import {
  canSubmit,
  initialFormState,
  productFormReducer as reduce,
  type ProductFormState,
} from '../src/lib/products/form-reducer.ts';
import {
  resolveListView,
  upcIndex,
  withoutProduct,
} from '../src/lib/products/list-view.ts';
import type { Product } from '../src/types/api.ts';

const product = (id: number, upcCode: string): Product => ({
  id,
  sourceId: id,
  upcCode,
  upcDescription: `Producto ${id}`,
  categoryCode: 'BEB',
  subCategoryCode: 'BEB-AGU',
  dateAdded: '2026-01-15T14:30:00Z',
  updatedDate: '2026-01-15T14:30:00Z',
  addedBy: 'a',
  modifiedBy: 'a',
});

describe('formulario: categoría → subcategoría', () => {
  const start = () => initialFormState(emptyProductForm('admin'));

  it('el alta empieza sin categoría ni opciones', () => {
    assert.deepEqual(start().subcategories, {
      categoryCode: '',
      status: 'idle',
      codes: [],
    });
  });

  it('la edición carga las subcategorías de la categoría guardada', () => {
    const state = initialFormState(productToForm(product(1, '0'), 'admin'));
    assert.equal(state.subcategories.categoryCode, 'BEB');
    assert.equal(state.subcategories.status, 'loading');
  });

  it('cambiar la categoría limpia la subcategoría y recarga las opciones', () => {
    let state = reduce(start(), {
      type: 'categoryChanged',
      categoryCode: 'BEB',
    });
    state = reduce(state, {
      type: 'subcategoriesLoaded',
      categoryCode: 'BEB',
      codes: ['BEB-AGU', 'BEB-ENE'],
    });
    state = reduce(state, {
      type: 'fieldChanged',
      field: 'subCategoryCode',
      value: 'BEB-AGU',
    });
    assert.equal(state.values.subCategoryCode, 'BEB-AGU');

    state = reduce(state, { type: 'categoryChanged', categoryCode: 'LAC' });
    assert.equal(state.values.categoryCode, 'LAC');
    assert.equal(state.values.subCategoryCode, '');
    assert.deepEqual(state.subcategories, {
      categoryCode: 'LAC',
      status: 'loading',
      codes: [],
    });
  });

  it('elegir la misma categoría no borra la subcategoría', () => {
    let state = reduce(start(), {
      type: 'categoryChanged',
      categoryCode: 'BEB',
    });
    state = reduce(state, {
      type: 'fieldChanged',
      field: 'subCategoryCode',
      value: 'BEB-AGU',
    });
    const same = reduce(state, {
      type: 'categoryChanged',
      categoryCode: 'BEB',
    });
    assert.equal(same, state);
  });

  it('ignora la respuesta tardía de una categoría que ya no está elegida', () => {
    let state = reduce(start(), {
      type: 'categoryChanged',
      categoryCode: 'BEB',
    });
    state = reduce(state, { type: 'categoryChanged', categoryCode: 'LAC' });
    state = reduce(state, {
      type: 'subcategoriesLoaded',
      categoryCode: 'BEB',
      codes: ['BEB-AGU'],
    });
    assert.equal(state.subcategories.status, 'loading');
    assert.deepEqual(state.subcategories.codes, []);
  });

  it('un error al cargar opciones se puede reintentar', () => {
    let state = reduce(start(), {
      type: 'categoryChanged',
      categoryCode: 'BEB',
    });
    state = reduce(state, { type: 'subcategoriesFailed', categoryCode: 'BEB' });
    assert.equal(state.subcategories.status, 'error');
    state = reduce(state, { type: 'subcategoriesRetry' });
    assert.equal(state.subcategories.status, 'loading');
  });

  it('vaciar la categoría deja las opciones en reposo', () => {
    let state = reduce(start(), {
      type: 'categoryChanged',
      categoryCode: 'BEB',
    });
    state = reduce(state, { type: 'categoryChanged', categoryCode: '' });
    assert.equal(state.subcategories.status, 'idle');
  });

  it('cambiar un campo borra su error', () => {
    let state = reduce(start(), {
      type: 'validationFailed',
      errors: { upcCode: 'x', categoryCode: 'y' },
    });
    state = reduce(state, {
      type: 'fieldChanged',
      field: 'upcCode',
      value: '1',
    });
    assert.deepEqual(state.errors, { categoryCode: 'y' });
  });
});

describe('formulario: envíos duplicados', () => {
  const submitting = (): ProductFormState =>
    reduce(initialFormState(emptyProductForm('admin')), {
      type: 'submitStarted',
    });

  it('solo se puede enviar desde edición', () => {
    assert.ok(canSubmit(initialFormState(emptyProductForm('admin'))));
    assert.ok(!canSubmit(submitting()));
  });

  it('un segundo envío mientras se guarda no cambia el estado', () => {
    const state = submitting();
    assert.equal(reduce(state, { type: 'submitStarted' }), state);
  });

  it('mientras se guarda no se pueden editar los campos', () => {
    const state = submitting();
    assert.equal(
      reduce(state, { type: 'fieldChanged', field: 'upcCode', value: '1' }),
      state,
    );
    assert.equal(
      reduce(state, { type: 'categoryChanged', categoryCode: 'LAC' }),
      state,
    );
  });

  it('un error del servidor vuelve a edición con los errores', () => {
    const state = reduce(submitting(), {
      type: 'submitFailed',
      errors: { upcCode: 'El UPC 1 ya existe' },
      formError: null,
    });
    assert.equal(state.status, 'editing');
    assert.equal(state.errors.upcCode, 'El UPC 1 ya existe');
    assert.ok(canSubmit(state));
  });

  it('después de guardar ya no se puede volver a enviar', () => {
    const saved = reduce(submitting(), { type: 'submitSucceeded' });
    assert.equal(saved.status, 'saved');
    assert.ok(!canSubmit(saved));
    assert.equal(reduce(saved, { type: 'submitStarted' }), saved);
  });
});

describe('eliminación con confirmación', () => {
  const p = product(5, '000000000005');
  const confirming = (): DeleteState =>
    deleteReducer(initialDeleteState, { type: 'requested', product: p });

  it('pedir eliminar abre la confirmación sin borrar nada', () => {
    assert.equal(confirming().status, 'confirming');
    assert.equal(confirming().target, p);
  });

  it('cancelar cierra la confirmación', () => {
    assert.deepEqual(
      deleteReducer(confirming(), { type: 'cancelled' }),
      initialDeleteState,
    );
  });

  it('no se puede pedir otra eliminación mientras hay una pendiente', () => {
    const state = confirming();
    const other = deleteReducer(state, {
      type: 'requested',
      product: product(6, '000000000006'),
    });
    assert.equal(other, state);
  });

  it('mientras se elimina no se puede cancelar, repetir ni pedir otra', () => {
    const deleting = deleteReducer(confirming(), { type: 'started' });
    assert.equal(deleting.status, 'deleting');
    assert.equal(deleteReducer(deleting, { type: 'started' }), deleting);
    assert.equal(deleteReducer(deleting, { type: 'cancelled' }), deleting);
    assert.equal(
      deleteReducer(deleting, { type: 'requested', product: p }),
      deleting,
    );
  });

  it('un error vuelve a la confirmación con el mensaje; el éxito cierra', () => {
    const deleting = deleteReducer(confirming(), { type: 'started' });
    const failed = deleteReducer(deleting, {
      type: 'failed',
      message: 'No tiene permisos',
    });
    assert.equal(failed.status, 'confirming');
    assert.equal(failed.error, 'No tiene permisos');
    assert.deepEqual(
      deleteReducer(deleting, { type: 'finished' }),
      initialDeleteState,
    );
  });
});

describe('estados del listado', () => {
  it('carga, error, vacío y tabla', () => {
    assert.deepEqual(resolveListView({ status: 'loading' }), {
      kind: 'loading',
    });
    const error = new Error('x');
    assert.deepEqual(resolveListView({ status: 'error', error }), {
      kind: 'error',
      error,
    });
    assert.deepEqual(resolveListView({ status: 'success', data: [] }), {
      kind: 'empty',
    });
    const data = [product(1, '000000000001')];
    assert.deepEqual(resolveListView({ status: 'success', data }), {
      kind: 'table',
      products: data,
    });
  });

  it('quitar el último producto deja el listado vacío', () => {
    const remaining = withoutProduct([product(1, '000000000001')], 1);
    assert.deepEqual(resolveListView({ status: 'success', data: remaining }), {
      kind: 'empty',
    });
  });

  it('el índice de UPC conserva los ceros a la izquierda', () => {
    const index = upcIndex([product(7, '010433218194')]);
    assert.equal(index.get('010433218194'), 7);
    assert.equal(index.get('10433218194'), undefined);
  });
});

describe('acciones por rol', () => {
  it('admin: consultar, crear, editar y eliminar', () => {
    assert.deepEqual(productActions('admin'), {
      view: true,
      create: true,
      edit: true,
      delete: true,
    });
  });

  it('manager: solo consultar', () => {
    assert.deepEqual(productActions('manager'), {
      view: true,
      create: false,
      edit: false,
      delete: false,
    });
  });
});
