import { describe, expect, it } from 'vitest';
import { buildRssItems } from '../../src/lib/rss';

const art = (id: string, fecha: string) => ({
  id,
  data: {
    titulo: `T ${id}`,
    extracto: `E ${id}`,
    categoria: 'pos',
    fechaPublicacion: new Date(fecha),
  },
});

describe('buildRssItems', () => {
  it('ordena por fecha descendente y usa enlaces canónicos absolutos', () => {
    const items = buildRssItems([art('a', '2024-01-01'), art('b', '2025-01-01')]);
    expect(items.map((i) => i.title)).toEqual(['T b', 'T a']);
    expect(items[0]!.link).toBe('https://puntocloud.com.co/blog/b');
  });

  it('devuelve lista vacía sin artículos', () => {
    expect(buildRssItems([])).toEqual([]);
  });
});
