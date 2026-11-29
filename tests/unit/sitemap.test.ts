import { describe, expect, it } from 'vitest';
import {
  SitemapError,
  escapeXml,
  renderSitemapXml,
  selectSitemapEntries,
} from '../../src/lib/sitemap';

describe('selectSitemapEntries', () => {
  it('incluye la canónica de las páginas indexables con su lastmod', () => {
    const entradas = selectSitemapEntries([
      { path: '/software-pos/', lastmod: '2025-03-01' },
      { path: '/', lastmod: new Date('2025-02-10T15:30:00.123Z') },
    ]);
    expect(entradas).toEqual([
      { loc: 'https://puntocloud.com.co/', lastmod: '2025-02-10T15:30:00Z' },
      { loc: 'https://puntocloud.com.co/software-pos', lastmod: '2025-03-01' },
    ]);
  });

  it('excluye 404, confirmaciones, borradores y páginas noindex', () => {
    const entradas = selectSitemapEntries([
      { path: '/404', lastmod: '2025-01-01' },
      { path: '/contacto/gracias', lastmod: '2025-01-01' },
      { path: '/otra-confirmacion', lastmod: '2025-01-01', tipo: 'confirmacion' },
      { path: '/legal/privada', lastmod: '2025-01-01', noindex: true },
      { path: '/blog/borrador', lastmod: '2025-01-01', borrador: true },
      { path: '/contacto', lastmod: '2025-01-01' },
    ]);
    expect(entradas.map((e) => e.loc)).toEqual(['https://puntocloud.com.co/contacto']);
  });

  it('usa la canónica declarada y deduplica conservando la fecha más reciente', () => {
    const entradas = selectSitemapEntries([
      { path: '/blog', lastmod: '2025-01-01' },
      { path: '/blog/1', canonical: '/blog', lastmod: '2025-04-01' },
      { path: '/blog?page=1', lastmod: '2025-02-01' },
    ]);
    expect(entradas).toEqual([{ loc: 'https://puntocloud.com.co/blog', lastmod: '2025-04-01' }]);
  });

  it('lanza SitemapError si una página indexable tiene una fecha inválida', () => {
    expect(() => selectSitemapEntries([{ path: '/contacto', lastmod: 'ayer' }])).toThrow(
      SitemapError,
    );
  });
});

describe('renderSitemapXml', () => {
  it('produce un urlset válido con los valores escapados', () => {
    const xml = renderSitemapXml([
      { loc: 'https://puntocloud.com.co/a?x=1&y=<2>', lastmod: '2025-01-01' },
    ]);
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n')).toBe(true);
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml).toContain('<loc>https://puntocloud.com.co/a?x=1&amp;y=&lt;2&gt;</loc>');
    expect(xml).toContain('<lastmod>2025-01-01</lastmod>');
  });

  it('produce un urlset vacío sin entradas', () => {
    expect(renderSitemapXml([])).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n</urlset>',
    );
  });
});

describe('escapeXml', () => {
  it('escapa los caracteres especiales y elimina los de control', () => {
    expect(escapeXml(`a&b<c>"d'\u0001e`)).toBe('a&amp;b&lt;c&gt;&quot;d&apos;e');
  });
});
