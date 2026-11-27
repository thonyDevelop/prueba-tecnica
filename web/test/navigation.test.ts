import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { activeHref, NAV_ITEMS } from '../src/components/layout/navigation.ts';
import { can } from '../src/lib/auth/permissions.ts';
import {
  DEFAULT_AUTHENTICATED_PATH,
  safeNextPath,
} from '../src/lib/auth/redirect.ts';

describe('permisos de la interfaz por rol', () => {
  it('admin consulta y escribe; manager solo consulta', () => {
    assert.ok(can('admin', 'products:read'));
    assert.ok(can('admin', 'products:write'));
    assert.ok(can('manager', 'products:read'));
    assert.ok(!can('manager', 'products:write'));
  });

  it('el menú del manager no incluye opciones de escritura', () => {
    const labels = (role: 'admin' | 'manager') =>
      NAV_ITEMS.filter((item) => can(role, item.permission)).map(
        (i) => i.label,
      );
    assert.deepEqual(labels('admin'), ['Productos', 'Nuevo producto']);
    assert.deepEqual(labels('manager'), ['Productos']);
  });
});

describe('activeHref', () => {
  it('marca la opción de ruta más específica', () => {
    assert.equal(activeHref('/products', NAV_ITEMS), '/products');
    assert.equal(activeHref('/products/new', NAV_ITEMS), '/products/new');
    assert.equal(activeHref('/products/15', NAV_ITEMS), '/products');
    assert.equal(activeHref('/productsx', NAV_ITEMS), null);
  });
});

describe('safeNextPath (sin redirecciones abiertas)', () => {
  it('acepta rutas internas', () => {
    assert.equal(safeNextPath('/products'), '/products');
    assert.equal(safeNextPath('/products/new?x=1'), '/products/new?x=1');
  });

  it('rechaza URLs externas o ambiguas', () => {
    for (const value of [
      null,
      '',
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      'javascript:alert(1)',
      '/login',
      '/login?next=/products',
      '/products\n',
    ]) {
      assert.equal(
        safeNextPath(value),
        DEFAULT_AUTHENTICATED_PATH,
        String(value),
      );
    }
  });
});
