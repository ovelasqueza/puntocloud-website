import { describe, expect, it } from 'vitest';
import { FormatoPrecioError, formatCOP, parseCOP } from '../../src/lib/price';

describe('formatCOP', () => {
  it.each([
    [0, '$ 0'],
    [999, '$ 999'],
    [1000, '$ 1.000'],
    [1250000, '$ 1.250.000'],
    [100000000, '$ 100.000.000'],
  ])('formatea %d como %s', (value, expected) => {
    expect(formatCOP(value)).toBe(expected);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'rechaza %d',
    (value) => {
      expect(() => formatCOP(value)).toThrow(RangeError);
    },
  );
});

describe('parseCOP', () => {
  it('interpreta un texto con el formato definido', () => {
    expect(parseCOP('$ 1.250.000')).toBe(1250000);
    expect(parseCOP('$ 0')).toBe(0);
  });

  it.each(['1.250.000', '$1.250.000', '$ 1250000', '$ 01.000', '$ 1.25.000', '$ 1.250,00', ' $ 1.000', '$ ', '$ -1'])(
    'lanza FormatoPrecioError con el texto inválido %j',
    (text) => {
      expect(() => parseCOP(text)).toThrow(FormatoPrecioError);
      try {
        parseCOP(text);
      } catch (error) {
        expect((error as FormatoPrecioError).texto).toBe(text);
        expect((error as Error).message).toContain(JSON.stringify(text));
      }
    },
  );
});
