import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ApiError,
  describeError,
  networkError,
  toApiError,
} from '../src/lib/api/errors.ts';

describe('toApiError', () => {
  it('usa el message del formato de error del backend', () => {
    const error = toApiError(401, {
      statusCode: 401,
      error: 'Unauthorized',
      message: 'Contraseña incorrecta',
      errorId: 'abc',
    });
    assert.equal(error.status, 401);
    assert.equal(error.message, 'Contraseña incorrecta');
    assert.equal(error.errorId, 'abc');
  });

  it('conserva los mensajes de validación en arreglo', () => {
    const error = toApiError(400, {
      message: ['upcCode es obligatorio', 'categoryCode es obligatorio'],
    });
    assert.deepEqual(error.messages, [
      'upcCode es obligatorio',
      'categoryCode es obligatorio',
    ]);
  });

  it('usa un mensaje genérico si el cuerpo no es el esperado', () => {
    assert.equal(
      toApiError(403, null).message,
      'No tienes permisos para realizar esta acción.',
    );
    assert.equal(
      toApiError(404, '<html>').message,
      'El recurso solicitado no existe.',
    );
    assert.equal(
      toApiError(502, { message: '' }).message,
      'Error interno del servidor.',
    );
    assert.equal(toApiError(418, {}).message, 'Ocurrió un error inesperado.');
  });

  it('no copia otros campos del cuerpo al mensaje', () => {
    const error = toApiError(500, {
      stack: 'Error at db.ts:10',
      detail: 'SQL...',
    });
    assert.ok(!error.message.includes('SQL'));
    assert.ok(!error.message.includes('db.ts'));
  });
});

describe('describeError', () => {
  it('agrega el errorId solo en errores 5xx', () => {
    const server = toApiError(500, {
      message: 'Error interno del servidor.',
      errorId: 'id-1',
    });
    assert.match(describeError(server), /id-1/);
    const client = toApiError(401, {
      message: 'Contraseña incorrecta',
      errorId: 'id-2',
    });
    assert.equal(describeError(client), 'Contraseña incorrecta');
  });

  it('describe la falta de conexión', () => {
    const error = networkError();
    assert.ok(error.isNetworkError);
    assert.match(describeError(error), /No se pudo conectar con la API/);
  });

  it('no expone errores que no vienen de la API', () => {
    assert.equal(
      describeError(new Error('TypeError interno')),
      'Ocurrió un error inesperado.',
    );
    assert.equal(describeError('x'), 'Ocurrió un error inesperado.');
  });

  it('ApiError es un Error', () => {
    assert.ok(new ApiError(400, ['x']) instanceof Error);
  });
});
