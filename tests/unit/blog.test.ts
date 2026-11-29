import { describe, expect, it } from 'vitest';
import { countWords, groupByCategory, paginate, readingTime, sortArticles } from '../../src/lib/blog';

const art = (id: string, fecha: string, categoria = 'pos') => ({
  id,
  fechaPublicacion: new Date(fecha),
  categoria,
});

describe('sortArticles', () => {
  it('ordena por fecha descendente sin modificar la entrada', () => {
    const input = [art('a', '2024-01-01'), art('b', '2024-03-01'), art('c', '2024-02-01')];
    expect(sortArticles(input).map((a) => a.id)).toEqual(['b', 'c', 'a']);
    expect(input.map((a) => a.id)).toEqual(['a', 'b', 'c']);
  });

  it('conserva el orden de entrada en fechas iguales', () => {
    const input = [art('a', '2024-01-01'), art('b', '2024-01-01'), art('c', '2024-05-01')];
    expect(sortArticles(input).map((a) => a.id)).toEqual(['c', 'a', 'b']);
  });

  it('acepta entradas de colección de Astro (data)', () => {
    const input = [{ data: art('a', '2023-01-01') }, { data: art('b', '2024-01-01') }];
    expect(sortArticles(input).map((e) => e.data.id)).toEqual(['b', 'a']);
  });
});

describe('paginate', () => {
  it('divide en bloques de 12 por defecto', () => {
    const pages = paginate(Array.from({ length: 25 }, (_, i) => i));
    expect(pages.map((p) => p.length)).toEqual([12, 12, 1]);
    expect(pages.flat()).toEqual(Array.from({ length: 25 }, (_, i) => i));
  });

  it('devuelve una página vacía para una lista vacía', () => {
    expect(paginate([])).toEqual([[]]);
  });

  it('rechaza tamaños de página no válidos', () => {
    expect(() => paginate([1], 0)).toThrow(RangeError);
    expect(() => paginate([1], 1.5)).toThrow(RangeError);
  });
});

describe('groupByCategory', () => {
  it('agrupa conservando el orden de entrada', () => {
    const input = [art('a', '2024-03-01', 'pos'), art('b', '2024-02-01', 'ia'), art('c', '2024-01-01', 'pos')];
    const groups = groupByCategory(input);
    expect([...groups.keys()]).toEqual(['pos', 'ia']);
    expect(groups.get('pos')?.map((a) => a.id)).toEqual(['a', 'c']);
  });
});

describe('readingTime', () => {
  it('cuenta palabras con tildes e ignora etiquetas y URL', () => {
    expect(countWords('Facturación <strong>electrónica</strong> en [Colombia](https://x.co/a-b).')).toBe(4);
  });

  it('redondea hacia arriba con un mínimo de 1 minuto', () => {
    expect(readingTime('')).toBe(1);
    expect(readingTime('palabra '.repeat(200))).toBe(1);
    expect(readingTime('palabra '.repeat(201))).toBe(2);
  });
});
