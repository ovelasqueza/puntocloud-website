/**
 * Generador_Sitemap: selección de las URL indexables y su serialización como
 * `sitemap.xml`.
 *
 * - `selectSitemapEntries` incluye la URL canónica de cada página indexable
 *   con su fecha de última modificación (Req. 16.1) y excluye la
 *   Pagina_Error_404, las páginas de confirmación, los borradores y toda
 *   página marcada como `noindex` (Req. 16.2). La URL de cada entrada es la
 *   misma que produce `canonicalUrl` para la página, de modo que coincide con
 *   su `<link rel="canonical">` (Req. 16.3).
 * - `renderSitemapXml` produce el documento XML según el protocolo
 *   sitemaps.org, con los valores escapados.
 *
 * Funciones puras, sin I/O, para poder probarlas de forma aislada.
 *
 * Requirements: 16.1, 16.2, 16.3
 */

import { canonicalUrl, normalizeRoutePath } from './seo';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

/**
 * Tipo de página según su papel en el sitio:
 * - `error`: Pagina_Error_404 (u otra página de error).
 * - `confirmacion`: páginas de confirmación, como `/contacto/gracias`.
 * - `pagina`: cualquier otra página pública.
 */
export type SitemapPageKind = 'pagina' | 'error' | 'confirmacion';

/** Página candidata a figurar en el sitemap. */
export interface SitemapPage {
  /** Ruta de la página (`/software-pos`) o URL absoluta del origen de producción. */
  path: string;
  /**
   * URL canónica declarada por la página, si difiere de la que se deriva de
   * `path`. Debe pertenecer a `https://puntocloud.com.co`.
   */
  canonical?: string;
  /** Fecha de última modificación: `Date` o texto ISO 8601 (`2025-03-01`). */
  lastmod: Date | string;
  /** Página marcada como no indexable (Req. 16.6). */
  noindex?: boolean;
  /** Papel de la página; por defecto se deduce de la ruta. */
  tipo?: SitemapPageKind;
  /** Contenido en estado borrador (Req. 8.6). */
  borrador?: boolean;
}

/** Entrada del sitemap. */
export interface SitemapEntry {
  /** URL canónica absoluta. */
  loc: string;
  /** Fecha de última modificación en formato W3C Datetime. */
  lastmod: string;
}

/** Error al construir el sitemap; detiene la compilación. */
export class SitemapError extends Error {
  readonly ruta: string;

  constructor(ruta: string, motivo: string) {
    super(`Sitemap: ${ruta}: ${motivo}`);
    this.name = 'SitemapError';
    this.ruta = ruta;
  }
}

// ---------------------------------------------------------------------------
// Exclusiones por ruta
// ---------------------------------------------------------------------------

/** Rutas de páginas de error, normalizadas. */
export const ERROR_PATHS: readonly string[] = ['/404', '/500'];

/** Rutas de páginas de confirmación, normalizadas. */
export const CONFIRMATION_PATHS: readonly string[] = ['/contacto/gracias'];

/** Papel de una página: el declarado o, si falta, el que se deduce de su ruta. */
function pageKind(page: SitemapPage, ruta: string): SitemapPageKind {
  if (page.tipo) return page.tipo;
  if (ERROR_PATHS.includes(ruta)) return 'error';
  if (CONFIRMATION_PATHS.includes(ruta)) return 'confirmacion';
  return 'pagina';
}

/** Ruta normalizada a partir de una ruta o de una URL absoluta. */
function routeOf(path: string): string {
  const value = path.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    try {
      return normalizeRoutePath(new URL(value).pathname);
    } catch {
      return value;
    }
  }
  return normalizeRoutePath(value);
}

/** `true` si la página debe figurar en el sitemap (Req. 16.2). */
export function isSitemapIndexable(page: SitemapPage): boolean {
  if (page.noindex === true || page.borrador === true) return false;
  return pageKind(page, routeOf(page.path)) === 'pagina';
}

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Convierte la fecha a W3C Datetime: `YYYY-MM-DD` si es medianoche UTC (las
 * fechas de contenido sin hora) y `YYYY-MM-DDThh:mm:ssZ` en otro caso.
 */
function toW3cDate(value: Date): string {
  const iso = value.toISOString();
  if (iso.endsWith('T00:00:00.000Z')) return iso.slice(0, 10);
  return iso.replace(/\.\d{3}Z$/, 'Z');
}

/** Interpreta `lastmod` o lanza `SitemapError` si no es una fecha válida. */
function parseLastmod(page: SitemapPage, ruta: string): Date {
  const raw = page.lastmod;
  let date: Date;
  if (raw instanceof Date) {
    date = new Date(raw.getTime());
  } else if (typeof raw === 'string' && raw.trim() !== '') {
    const text = raw.trim();
    // `Date` interpreta `YYYY-MM-DD` como UTC; se fuerza para evitar ambigüedad.
    date = new Date(ISO_DATE.test(text) ? `${text}T00:00:00.000Z` : text);
  } else {
    throw new SitemapError(ruta, 'falta la fecha de última modificación (lastmod).');
  }
  if (Number.isNaN(date.getTime())) {
    throw new SitemapError(ruta, `la fecha de última modificación no es válida: ${String(raw)}.`);
  }
  return date;
}

// ---------------------------------------------------------------------------
// Selección
// ---------------------------------------------------------------------------

/**
 * Entradas del sitemap: la URL canónica de cada página indexable con su fecha
 * de última modificación, sin duplicados y ordenadas por URL.
 *
 * Si varias páginas indexables comparten la misma canónica, se conserva una
 * sola entrada con la fecha de modificación más reciente.
 *
 * @throws {SitemapError} si una página indexable no tiene una fecha válida.
 * @throws {MetadatosError} si la ruta o la canónica no pertenecen al sitio.
 */
export function selectSitemapEntries(paginas: readonly SitemapPage[]): SitemapEntry[] {
  const porUrl = new Map<string, Date>();

  for (const page of paginas) {
    if (!isSitemapIndexable(page)) continue;

    const loc = canonicalUrl(page.canonical ?? page.path);
    const fecha = parseLastmod(page, loc);
    const previa = porUrl.get(loc);
    if (previa === undefined || fecha.getTime() > previa.getTime()) {
      porUrl.set(loc, fecha);
    }
  }

  return [...porUrl.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([loc, fecha]) => ({ loc, lastmod: toW3cDate(fecha) }));
}

// ---------------------------------------------------------------------------
// Serialización
// ---------------------------------------------------------------------------

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/**
 * Escapa un valor para texto o atributos XML y elimina los caracteres que XML
 * 1.0 no admite (controles distintos de tabulador y saltos de línea, sustitutos
 * sueltos, U+FFFE y U+FFFF).
 */
export function escapeXml(value: string): string {
  return value
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
    .replace(/[&<>"']/g, (ch) => XML_ESCAPES[ch] ?? ch);
}

/** Documento `sitemap.xml` (protocolo sitemaps.org 0.9). */
export function renderSitemapXml(entradas: readonly SitemapEntry[]): string {
  const urls = entradas
    .map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${escapeXml(e.lastmod)}</lastmod>\n  </url>\n`,
    )
    .join('');
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls +
    '</urlset>\n'
  );
}
