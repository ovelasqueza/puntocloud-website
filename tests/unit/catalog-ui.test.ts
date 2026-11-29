import { describe, expect, it } from 'vitest';
import {
  CATEGORY_ORDER,
  categoryLabel,
  countMessage,
  entriesToSearchParams,
  orderCategories,
} from '../../src/lib/catalog-ui';

import { HARDWARE_CATEGORIAS } from '../../src/content/schemas';

describe('catalog-ui', () => {
  it('mantiene el orden alineado con el esquema de contenido', () => {
    expect([...CATEGORY_ORDER]).toEqual([...HARDWARE_CATEGORIAS]);
  });

  it('etiqueta categorías conocidas y desconocidas', () => {
    expect(categoryLabel('impresora')).toBe('Impresoras');
    expect(categoryLabel('combo')).toBe('Combos');
    expect(categoryLabel('nueva-cosa')).toBe('Nueva cosa');
  });

  it('ordena por esquema, combos después y desconocidas al final sin duplicados', () => {
    expect(orderCategories(['combo', 'zeta', 'lector', 'impresora', 'lector'])).toEqual([
      'impresora',
      'lector',
      'combo',
      'zeta',
    ]);
  });

  it('pluraliza el conteo', () => {
    expect(countMessage(0)).toBe('0 productos');
    expect(countMessage(1)).toBe('1 producto');
    expect(countMessage(12)).toBe('12 productos');
  });

  it('convierte entradas de formulario ignorando valores no textuales', () => {
    const params = entriesToSearchParams([
      ['categoria', 'lector'],
      ['categoria', 'cajon'],
      ['tipo', 'combo'],
      ['archivo', new Blob(['x'])],
    ]);
    expect(params.getAll('categoria')).toEqual(['lector', 'cajon']);
    expect(params.get('tipo')).toBe('combo');
    expect(params.has('archivo')).toBe(false);
  });
});
