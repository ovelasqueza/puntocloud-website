/**
 * sitemap.xml estático (Req. 16.1, 16.2, 16.3, 8.6). Incluye la canónica de
 * cada página indexable (páginas fijas, fichas, artículos y listados
 * paginados del blog); `assertContentIntegrity` solo devuelve contenido
 * publicado, así que los borradores quedan fuera. Las páginas 404 y de
 * confirmación se excluyen en `selectSitemapEntries`.
 */
import { assertContentIntegrity } from '../lib/content-loader';
import { createLastmodResolver } from '../lib/lastmod';
import { buildSitemapPages } from '../lib/site-pages';
import { renderSitemapXml, selectSitemapEntries } from '../lib/sitemap';

export async function GET() {
  const content = await assertContentIntegrity();
  const buildDate = new Date();
  const lastmodOf = await createLastmodResolver(buildDate);
  const xml = renderSitemapXml(
    selectSitemapEntries(buildSitemapPages(content, lastmodOf, buildDate)),
  );
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
