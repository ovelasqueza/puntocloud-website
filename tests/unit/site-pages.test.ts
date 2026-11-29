import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { features } from '../../src/config/site';
import { buildRobotsTxt } from '../../src/lib/robots';
import {
  buildSitemapPages,
  DYNAMIC_PAGE_SOURCES,
  NON_PAGE_SOURCES,
  STATIC_PAGES,
} from '../../src/lib/site-pages';
import { renderSitemapXml, selectSitemapEntries } from '../../src/lib/sitemap';

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
}

describe('registro de páginas', () => {
  it('cubre exactamente los archivos de src/pages', () => {
    const root = join(process.cwd(), 'src', 'pages');
    const files = walk(root)
      .map((f) => relative(root, f).split('\\').join('/'))
      .sort();
    const registrados = [
      ...STATIC_PAGES.map((p) => p.source),
      ...DYNAMIC_PAGE_SOURCES,
      ...NON_PAGE_SOURCES,
    ].sort();
    // Un archivo nuevo en src/pages debe registrarse en site-pages.ts.
    expect(registrados.filter((s) => !files.includes(s) && !NON_PAGE_SOURCES.includes(s))).toEqual(
      [],
    );
    expect(files.filter((f) => !registrados.includes(f))).toEqual([]);
  });
});

describe('buildSitemapPages', () => {
  const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
  const art = (id: string, categoria: string, pub: string, mod?: string) => ({
    id,
    data: {
      categoria,
      fechaPublicacion: d(pub),
      fechaModificacion: mod ? d(mod) : undefined,
    },
  });
  const content = {
    hardware: [{ data: { id: 'impresora-1' } }],
    combos: [{ data: { id: 'combo-1' } }],
    blog: [art('a', 'software-pos', '2025-01-01', '2025-02-01'), art('b', 'hardware-pos', '2025-03-01')],
  };
  const build = (incluirBlog?: boolean) =>
    renderSitemapXml(
      selectSitemapEntries(
        buildSitemapPages(content, () => d('2025-04-01'), d('2025-05-01'), incluirBlog),
      ),
    );
  // Sin argumento sigue el flag `features.blog` (hoy `false`: blog oculto).
  const xml = build(true);

  it('incluye páginas indexables, fichas y blog (si está activo) con su lastmod', () => {
    expect(xml).toContain('<loc>https://puntocloud.com.co/software-pos</loc>');
    expect(xml).toContain('<loc>https://puntocloud.com.co/hardware-pos/combo-1</loc>');
    expect(xml).toContain('<loc>https://puntocloud.com.co/blog/a</loc>\n    <lastmod>2025-02-01');
    expect(xml).toContain('<loc>https://puntocloud.com.co/blog</loc>\n    <lastmod>2025-03-01');
    expect(xml).toContain('/blog/categoria/hardware-pos</loc>');
  });

  it('con el blog oculto no incluye ninguna URL del blog', () => {
    const oculto = build(false);
    expect(oculto).toContain('<loc>https://puntocloud.com.co/software-pos</loc>');
    expect(oculto).not.toContain('/blog');
    expect(oculto).not.toContain('rss');
  });

  it('por defecto sigue el flag features.blog', () => {
    expect(build()).toBe(build(features.blog));
  });

  it('excluye 404 y confirmación', () => {
    expect(xml).not.toContain('/404');
    expect(xml).not.toContain('gracias');
  });
});

describe('buildRobotsTxt', () => {
  it('producción: permite y apunta al sitemap', () => {
    const t = buildRobotsTxt('puntocloud.com.co');
    expect(t).toContain('Allow: /');
    expect(t).toContain('Sitemap: https://puntocloud.com.co/sitemap.xml');
  });
  it('otros hosts: prohíbe todo', () => {
    for (const h of ['', 'x.workers.dev']) {
      expect(buildRobotsTxt(h)).toBe('User-agent: *\nDisallow: /\n');
    }
  });
});
