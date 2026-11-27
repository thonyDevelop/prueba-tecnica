/**
 * Pruebas unitarias de las reglas de productos (sin base de datos).
 *   npm run test:products
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AuthenticatedUser } from '../../src/auth/jwt-payload';
import { ParseIdPipe } from '../../src/common/pipes/parse-id.pipe';
import { CreateProductDto } from '../../src/products/dto/create-product.dto';
import { PatchProductDto } from '../../src/products/dto/patch-product.dto';
import {
  auditForCreate,
  auditForUpdate,
} from '../../src/products/product-audit';
import type { Product } from '../../src/products/product.entity';

const ADMIN: AuthenticatedUser = {
  id: 1,
  username: 'admin@prueba.local',
  role: 'admin',
};
const NOW = new Date('2026-11-27T10:00:00Z');

async function errorsOf(
  cls: new () => object,
  body: object,
): Promise<string[]> {
  const errors = await validate(plainToInstance(cls, body), {
    whitelist: true,
    stopAtFirstError: true,
  });
  return errors.flatMap((e) => Object.values(e.constraints ?? {}));
}

describe('auditForCreate', () => {
  it('usa el usuario autenticado y las fechas del formulario', () => {
    const a = auditForCreate(
      {
        dateAdded: '2026-01-15T14:30:00Z',
        updatedDate: '2026-01-16T14:30:00Z',
      },
      ADMIN,
      NOW,
    );
    assert.equal(a.addedBy, ADMIN.username);
    assert.equal(a.modifiedBy, ADMIN.username);
    assert.equal(a.dateAdded.toISOString(), '2026-01-15T14:30:00.000Z');
    assert.equal(a.updatedDate.toISOString(), '2026-01-16T14:30:00.000Z');
  });
  it('sin fechas usa la hora del servidor', () => {
    const a = auditForCreate({}, ADMIN, NOW);
    assert.equal(a.dateAdded, NOW);
    assert.equal(a.updatedDate, NOW);
  });
  it('rechaza registrar la operación a nombre de otro usuario', () => {
    assert.throws(
      () => auditForCreate({ addedBy: 'mrivera' }, ADMIN),
      BadRequestException,
    );
    assert.throws(
      () => auditForCreate({ modifiedBy: 'mrivera' }, ADMIN),
      BadRequestException,
    );
  });
});

describe('auditForUpdate', () => {
  const existing = {
    dateAdded: new Date('2025-01-01T00:00:00Z'),
    addedBy: 'mrivera',
  } as Product;

  it('conserva dateAdded y addedBy y fija modifiedBy al usuario autenticado', () => {
    const a = auditForUpdate({}, existing, ADMIN, NOW);
    assert.equal(a.dateAdded, existing.dateAdded);
    assert.equal(a.addedBy, 'mrivera');
    assert.equal(a.modifiedBy, ADMIN.username);
    assert.equal(a.updatedDate, NOW);
  });
  it('acepta dateAdded y addedBy iguales a los guardados (el formulario los reenvía)', () => {
    assert.doesNotThrow(() =>
      auditForUpdate(
        { dateAdded: '2025-01-01T00:00:00Z', addedBy: 'mrivera' },
        existing,
        ADMIN,
      ),
    );
  });
  it('rechaza cambiar dateAdded o addedBy, o poner a otro usuario en modifiedBy', () => {
    assert.throws(
      () =>
        auditForUpdate({ dateAdded: '2020-01-01T00:00:00Z' }, existing, ADMIN),
      /dateAdded/,
    );
    assert.throws(
      () => auditForUpdate({ addedBy: 'otro' }, existing, ADMIN),
      /addedBy/,
    );
    assert.throws(
      () => auditForUpdate({ modifiedBy: 'otro' }, existing, ADMIN),
      /modifiedBy/,
    );
  });
});

describe('ParseIdPipe', () => {
  const pipe = new ParseIdPipe('Producto');
  it('acepta enteros positivos', () => assert.equal(pipe.transform('42'), 42));
  it('400 si no es un entero positivo', () => {
    for (const v of ['abc', '0', '-1', '1.5', ' 1']) {
      assert.throws(() => pipe.transform(v), BadRequestException, v);
    }
  });
  it('404 si excede INTEGER (no puede existir)', () => {
    assert.throws(() => pipe.transform('2147483648'), NotFoundException);
  });
});

describe('CreateProductDto', () => {
  const valid = {
    upcCode: '012345678905',
    categoryCode: 'lac',
    subCategoryCode: ' lac-lec ',
  };

  it('un body mínimo válido no tiene errores y normaliza los códigos', async () => {
    assert.deepEqual(await errorsOf(CreateProductDto, valid), []);
    const dto = plainToInstance(CreateProductDto, valid);
    assert.equal(dto.categoryCode, 'LAC');
    assert.equal(dto.subCategoryCode, 'LAC-LEC');
  });
  it('indica cada campo obligatorio faltante (HU-02 #4)', async () => {
    assert.deepEqual(await errorsOf(CreateProductDto, {}), [
      'upcCode es obligatorio',
      'categoryCode es obligatorio',
      'subCategoryCode es obligatorio',
    ]);
  });
  it('valida formato de UPC, longitudes y fechas', async () => {
    const errors = await errorsOf(CreateProductDto, {
      upcCode: '01234567890',
      upcDescription: 'x'.repeat(256),
      categoryCode: 'C'.repeat(21),
      subCategoryCode: 'S'.repeat(31),
      dateAdded: '2026-02-30T10:00:00Z',
      updatedDate: '15/03/2026 10:00',
      addedBy: 'u'.repeat(101),
    });
    assert.equal(errors.length, 7);
    assert.ok(
      errors.includes('upcCode debe tener exactamente 12 dígitos numéricos'),
    );
    assert.ok(
      errors.includes('upcDescription no puede superar 255 caracteres'),
    );
  });
  it('el UPC numérico (no texto) se rechaza', async () => {
    assert.deepEqual(
      await errorsOf(CreateProductDto, { ...valid, upcCode: 12345678905 }),
      ['upcCode debe ser texto'],
    );
  });
});

describe('PatchProductDto', () => {
  it('un body vacío es válido (no cambia nada)', async () => {
    assert.deepEqual(await errorsOf(PatchProductDto, {}), []);
  });
  it('un obligatorio presente con null o vacío se rechaza', async () => {
    assert.deepEqual(
      await errorsOf(PatchProductDto, { upcCode: null, categoryCode: '' }),
      ['upcCode es obligatorio', 'categoryCode es obligatorio'],
    );
  });
  it('la descripción admite null para borrarla', async () => {
    assert.deepEqual(
      await errorsOf(PatchProductDto, { upcDescription: null }),
      [],
    );
  });
});
