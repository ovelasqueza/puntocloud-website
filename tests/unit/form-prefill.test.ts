import { describe, expect, it } from 'vitest';
import { PRODUCT_PARAM_MAX_LENGTH, readPrefill } from '../../src/lib/form-prefill';

describe('readPrefill', () => {
  it('devuelve un objeto vacío sin parámetros', () => {
    expect(readPrefill(new URLSearchParams())).toEqual({});
    expect(readPrefill('')).toEqual({});
  });

  it.each(['software-pos', 'hardware-pos', 'desarrollo-web', 'soluciones-ia', 'otro'])(
    'acepta el interés %s',
    (interes) => {
      expect(readPrefill(`?interes=${interes}`)).toEqual({ interes });
    },
  );

  it('normaliza espacios y mayúsculas del interés', () => {
    expect(readPrefill('?interes=%20Software-POS%20')).toEqual({ interes: 'software-pos' });
  });

  it('descarta un interés desconocido', () => {
    expect(readPrefill('?interes=marketing')).toEqual({});
  });

  it('lee interés y producto juntos, por slug o por nombre', () => {
    expect(readPrefill('?interes=hardware-pos&producto=impresora-termica-80mm')).toEqual({
      interes: 'hardware-pos',
      producto: 'impresora-termica-80mm',
    });
    expect(
      readPrefill(new URLSearchParams({ interes: 'hardware-pos', producto: 'Impresora térmica 80 mm' })),
    ).toEqual({ interes: 'hardware-pos', producto: 'Impresora térmica 80 mm' });
  });

  it('colapsa los espacios del producto', () => {
    expect(readPrefill(new URLSearchParams({ producto: '  Lector   2D  ' }))).toEqual({ producto: 'Lector 2D' });
  });

  it.each([
    '<script>alert(1)</script>',
    'Lector "2D"',
    'Cajón\u0000monedero',
    'javascript:alert(1)',
    '-empieza-con-guion',
    '   ',
    'a'.repeat(PRODUCT_PARAM_MAX_LENGTH + 1),
  ])('descarta el producto inválido %j', (producto) => {
    expect(readPrefill(new URLSearchParams({ interes: 'hardware-pos', producto }))).toEqual({
      interes: 'hardware-pos',
    });
  });

  it('acepta un producto en el límite de longitud', () => {
    const producto = 'a'.repeat(PRODUCT_PARAM_MAX_LENGTH);
    expect(readPrefill(new URLSearchParams({ producto }))).toEqual({ producto });
  });

  it('usa el primer valor si un parámetro se repite', () => {
    expect(readPrefill('?interes=otro&interes=software-pos')).toEqual({ interes: 'otro' });
  });

  describe('con lista de productos conocidos', () => {
    const productos = [
      { id: 'impresora-termica-80mm', nombre: 'Impresora térmica 80 mm' },
      { id: 'combo-tienda', nombre: 'Combo Tienda' },
    ];

    it('resuelve el id al nombre canónico', () => {
      expect(readPrefill('?producto=impresora-termica-80mm', { productos })).toEqual({
        producto: 'Impresora térmica 80 mm',
      });
    });

    it('acepta el nombre sin distinguir mayúsculas', () => {
      expect(readPrefill(new URLSearchParams({ producto: 'combo tienda' }), { productos })).toEqual({
        producto: 'Combo Tienda',
      });
    });

    it('descarta un producto que no está en la lista', () => {
      expect(readPrefill('?interes=hardware-pos&producto=lector-2d', { productos })).toEqual({
        interes: 'hardware-pos',
      });
    });
  });
});
