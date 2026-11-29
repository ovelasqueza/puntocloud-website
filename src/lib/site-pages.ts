/**
 * Registro de páginas del sitio y construcción de la lista de páginas del
 * sitemap (Req. 16.1, 16.2, 16.3, 8.6).
 *
 * - `STATIC_PAGES` enumera las rutas fijas con su archivo fuente. Un test
 *   (`tests/unit/site-pages.test.ts`) compara este registro con los archivos de
 *   `src/pages` para que una ruta nueva no pueda quedar fuera del sitemap sin
 *   que falle la prueba. La integración de validación de compilación (14.4)
 *   puede reutilizarlo.
 * - `DYNAMIC_PAGE_SOURCES` lista las rutas dinámicas; sus URL salen del
 *   contenido publicado en `buildSitemapPages`.
 * - `NON_PAGE_SOURCES` lista los endpoints que no son páginas HTML.
 *
 * Política de `lastmod`:
 * - Páginas estáticas: fecha del último commit que tocó su archivo fuente
 *   (la resuelve `src/lib/lastmod.ts`); si no hay historial git, fecha de
 *   compilación.
 * - Artículos: `fechaModificacion` o, si falta, `fechaPublicacion`.
 * - Listados del blog: la fecha más reciente de los artículos que listan.
 * - Productos y combos (el esquema no tiene fecha): fecha de compilación.
 *
 * Política de paginación: todas las páginas de un listado (`/blog/2`, ...)
 * son indexables, tienen canónica propia y se incluyen en el sitemap.
 *
 * Con el blog oculto (`features.blog = false`) el sitemap no incluye ninguna URL del
 * blog; sus rutas dinámicas siguen registradas porque los archivos existen.
 *
 * Funciones puras, sin I/O.
 */
import { ARTICLES_PER_PAGE, groupByCategory, paginate, sortArticles } from './blog';
import { blogCategoryPageUrl, blogPageUrl } from './blog-listing';
import { features } from '../config/site';
import { productPath } from './content-integrity';
import type { SitemapPage, SitemapPageKind } from './sitemap';

export interface StaticPageDef {
  /** Ruta pública (política sin barra final). */
  path: string;
  /** Archivo fuente relativo a `src/pages`. */
  source: string;
  /** Página marcada como no indexable. */
  noindex?: boolean;
  /** Papel de la página (error, confirmación). */
  tipo?: SitemapPageKind;
}

export const STATIC_PAGES: readonly StaticPageDef[] = [
  { path: '/', source: 'index.astro' },
  { path: '/software-pos', source: 'software-pos.astro' },
  { path: '/desarrollo-web', source: 'desarrollo-web.astro' },
  { path: '/soluciones-ia', source: 'soluciones-ia.astro' },
  { path: '/hardware-pos', source: 'hardware-pos/index.astro' },
  { path: '/contacto', source: 'contacto.astro' },
  { path: '/contacto/gracias', source: 'contacto/gracias.astro', noindex: true, tipo: 'confirmacion' },
  { path: '/legal/politica-de-datos', source: 'legal/politica-de-datos.astro' },
  { path: '/legal/terminos', source: 'legal/terminos.astro' },
  { path: '/404', source: '404.astro', noindex: true, tipo: 'error' },
];

/** Rutas dinámicas: sus URL se derivan del contenido publicado. */
export const DYNAMIC_PAGE_SOURCES: readonly string[] = [
  'blog/[...page].astro',
  'blog/[slug].astro',
  'blog/categoria/[categoria]/[...page].astro',
  'hardware-pos/[slug].astro',
];

/** Archivos de `src/pages` que no son páginas HTML. */
export const NON_PAGE_SOURCES: readonly string[] = [
  'api/leads.ts',
  // Con el blog oculto el feed se desactiva con el prefijo "_" (Astro no lo publica).
  features.blog ? 'rss.xml.ts' : '_rss.xml.ts',
  'sitemap.xml.ts',
  'robots.txt.ts',
];

export interface SitemapContentInput {
  hardware: readonly { data: { id: string } }[];
  combos: readonly { data: { id: string } }[];
  blog: readonly {
    id: string;
    data: { categoria: string; fechaPublicacion: Date; fechaModificacion?: Date };
  }[];
}

/**
 * Páginas candidatas del sitemap. El contenido debe venir ya filtrado a
 * `publicado` (Req. 8.6).
 *
 * @param lastmodOf fecha de última modificación de un archivo fuente de `src/pages`.
 * @param buildDate fecha de compilación, para contenido sin fecha propia.
 */
export function buildSitemapPages(
  content: SitemapContentInput,
  lastmodOf: (source: string) => Date,
  buildDate: Date,
  /** Incluir las URL del blog; por defecto sigue a `features.blog`. */
  incluirBlog: boolean = features.blog,
): SitemapPage[] {
  const paginas: SitemapPage[] = STATIC_PAGES.map((p) => ({
    path: p.path,
    lastmod: lastmodOf(p.source),
    noindex: p.noindex,
    tipo: p.tipo,
  }));

  for (const e of [...content.hardware, ...content.combos]) {
    paginas.push({ path: productPath(e.data.id), lastmod: buildDate });
  }

  if (!incluirBlog) return paginas;

  const fechaDe = (a: SitemapContentInput['blog'][number]): Date =>
    a.data.fechaModificacion ?? a.data.fechaPublicacion;
  const masReciente = (items: readonly SitemapContentInput['blog'][number][]): Date =>
    new Date(Math.max(...items.map((a) => fechaDe(a).getTime())));

  for (const a of content.blog) {
    paginas.push({ path: `/blog/${a.id}`, lastmod: fechaDe(a) });
  }

  const ordenados = sortArticles(content.blog);
  const totalPaginas = paginate(ordenados, ARTICLES_PER_PAGE).length;
  for (let n = 1; n <= totalPaginas; n++) {
    paginas.push({ path: blogPageUrl(n), lastmod: masReciente(ordenados) });
  }

  for (const [categoria, articulos] of groupByCategory(ordenados)) {
    const total = paginate(articulos, ARTICLES_PER_PAGE).length;
    for (let n = 1; n <= total; n++) {
      paginas.push({ path: blogCategoryPageUrl(categoria, n), lastmod: masReciente(articulos) });
    }
  }

  return paginas;
}
