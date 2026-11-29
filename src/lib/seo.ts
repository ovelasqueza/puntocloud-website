/**
 * Generador_Metadatos: título, meta descripción, URL canónica, Open Graph y
 * Twitter Card de cada página, más las reglas de indexación.
 *
 * - `buildMeta` valida una página y lanza `MetadatosError` (con ruta, campo y
 *   motivo) si falta un campo o no cumple su regla. Se ejecuta en compilación,
 *   así que el error detiene `astro build` (Req. 14.8).
 * - `validateMetaSet` revisa el conjunto de páginas: presencia de los campos y
 *   unicidad de `title` y meta descripción, informando ambas rutas (Req. 14.9).
 * - `canonicalUrl` aplica la política de barra final de `astro.config.mjs`
 *   (`trailingSlash: 'never'`, `build.format: 'file'`): sin barra final salvo
 *   en la raíz, sin parámetros de consulta ni fragmento.
 *
 * Las longitudes se cuentan en puntos de código Unicode, después de recortar
 * los extremos y reducir los espacios repetidos a uno.
 *
 * Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.8, 14.9, 14.10, 16.5, 16.6
 */

import { site } from '../config/site';

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

/** Origen de producción, sin barra final. */
export const SITE_ORIGIN = site.url;

/** Host de producción; cualquier otro host recibe `noindex` (Req. 16.5). */
export const PRODUCTION_HOST = site.dominio;

/** Política de barra final; debe coincidir con `trailingSlash` de `astro.config.mjs`. */
export const TRAILING_SLASH = 'never' as const;

export const TITLE_MIN = 30;
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 70;
export const DESCRIPTION_MAX = 160;
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
export const OG_LOCALE = 'es_CO' as const;
export const TWITTER_CARD = 'summary_large_image' as const;

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type OgType = 'website' | 'article';

/** Imagen Open Graph. Compatible con el `ImageMetadata` de una imagen importada en Astro. */
export interface OgImageInput {
  /** Ruta absoluta del sitio (`/og/inicio.png`) o URL absoluta `https://`. */
  src: string;
  width: number;
  height: number;
  /** Texto alternativo; si falta se usa el título de la página. */
  alt?: string;
}

/** Definición de metadatos de una página. */
export interface PageMetaInput {
  /** Ruta de la página (por ejemplo `Astro.url.pathname`). */
  path: string;
  title?: string | null;
  description?: string | null;
  ogImage?: OgImageInput | null;
  type?: OgType;
  /** Página marcada como no indexable (Req. 16.6). */
  noindex?: boolean;
}

/** Metadatos validados de una página, listos para el layout. */
export interface PageMeta {
  title: string;
  description: string;
  /** URL canónica absoluta en `https://puntocloud.com.co`. */
  canonical: string;
  /** URL absoluta de la imagen Open Graph. */
  ogImage: string;
  ogImageWidth: typeof OG_IMAGE_WIDTH;
  ogImageHeight: typeof OG_IMAGE_HEIGHT;
  ogImageAlt: string;
  type: OgType;
  locale: typeof OG_LOCALE;
  twitterCard: typeof TWITTER_CARD;
  siteName: string;
  noindex: boolean;
}

export type MetaField = 'path' | 'title' | 'description' | 'ogImage';

/** Problema detectado en los metadatos. */
export type MetaIssue =
  | {
      tipo: 'faltante' | 'invalido';
      ruta: string;
      campo: MetaField;
      motivo: string;
    }
  | {
      tipo: 'duplicado';
      campo: 'title' | 'description';
      /** Ruta de la primera página con el valor y ruta de la página que lo repite. */
      rutas: [string, string];
      valor: string;
    };

/** Error de metadatos; detiene la compilación. */
export class MetadatosError extends Error {
  readonly problemas: readonly MetaIssue[];

  constructor(problemas: readonly MetaIssue[]) {
    super(
      'Metadatos SEO inválidos:\n' + problemas.map((p) => `  - ${describeIssue(p)}`).join('\n'),
    );
    this.name = 'MetadatosError';
    this.problemas = problemas;
  }
}

/** Entrada para `validateMetaSet`: los metadatos de una página tal como se publicaron. */
export interface MetaSetEntry {
  ruta: string;
  title?: string | null;
  description?: string | null;
  ogImage?: string | null;
}

// ---------------------------------------------------------------------------
// Utilidades internas
// ---------------------------------------------------------------------------

const FIELD_LABEL: Record<MetaField, string> = {
  path: 'ruta',
  title: 'title',
  description: 'meta descripción',
  ogImage: 'imagen Open Graph',
};

function describeIssue(p: MetaIssue): string {
  if (p.tipo === 'duplicado') {
    return (
      `${FIELD_LABEL[p.campo]} duplicado en "${p.rutas[0]}" y "${p.rutas[1]}": ` +
      JSON.stringify(p.valor)
    );
  }
  const estado = p.tipo === 'faltante' ? 'falta' : 'inválido';
  return `${p.ruta}: ${FIELD_LABEL[p.campo]} ${estado}. ${p.motivo}`;
}

/** Recorta los extremos y reduce los espacios repetidos a uno. */
function normalizeText(value: string | null | undefined): string {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

/** Longitud en puntos de código Unicode. */
function charLength(value: string): number {
  return Array.from(value).length;
}

function checkLength(
  ruta: string,
  campo: 'title' | 'description',
  value: string,
  min: number,
  max: number,
): MetaIssue | null {
  if (value === '') {
    return { tipo: 'faltante', ruta, campo, motivo: `Defina un texto de ${min} a ${max} caracteres.` };
  }
  const len = charLength(value);
  if (len < min || len > max) {
    return {
      tipo: 'invalido',
      ruta,
      campo,
      motivo: `Tiene ${len} caracteres; debe tener entre ${min} y ${max}.`,
    };
  }
  return null;
}

/** Convierte la `src` de la imagen OG en URL absoluta, o devuelve `null` si no es válida. */
function absoluteImageUrl(src: string): string | null {
  const value = src.trim();
  if (value.startsWith('/') && !value.startsWith('//')) {
    return new URL(value, SITE_ORIGIN).href;
  }
  if (/^https:\/\//i.test(value)) {
    try {
      return new URL(value).href;
    } catch {
      return null;
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Rutas y URL canónica
// ---------------------------------------------------------------------------

/**
 * Normaliza una ruta según la política del sitio: sin consulta ni fragmento,
 * sin barras repetidas, sin sufijo `.html` ni `/index` (salida de
 * `build.format: 'file'`) y sin barra final salvo en la raíz.
 */
export function normalizeRoutePath(path: string): string {
  const withoutQuery = path.split(/[?#]/, 1)[0] ?? '';
  const collapsed = ('/' + withoutQuery).replace(/\/{2,}/g, '/');
  // Resuelve segmentos `.`/`..` y codifica caracteres como lo haría el navegador.
  let pathname = new URL(collapsed, SITE_ORIGIN).pathname;

  pathname = pathname.replace(/\.html$/i, '');
  pathname = pathname.replace(/\/index$/i, '/');
  if (pathname.length > 1) {
    pathname = pathname.replace(/\/+$/, '');
  }
  return pathname === '' ? '/' : pathname;
}

/**
 * URL canónica absoluta en `https://puntocloud.com.co`, sin parámetros y sin
 * barra final (la raíz es `https://puntocloud.com.co/`).
 *
 * Acepta una ruta (`/software-pos?x=1`) o una URL absoluta del origen de
 * producción.
 *
 * @throws {MetadatosError} si recibe una URL absoluta de otro origen o una
 *   ruta que no empieza por `/`.
 */
export function canonicalUrl(path: string): string {
  let pathname = path.trim();

  if (/^[a-z][a-z0-9+.-]*:/i.test(pathname)) {
    let url: URL;
    try {
      url = new URL(pathname);
    } catch {
      throw new MetadatosError([
        { tipo: 'invalido', ruta: path, campo: 'path', motivo: 'No es una URL válida.' },
      ]);
    }
    if (url.origin !== SITE_ORIGIN) {
      throw new MetadatosError([
        {
          tipo: 'invalido',
          ruta: path,
          campo: 'path',
          motivo: `La URL canónica debe pertenecer a ${SITE_ORIGIN}.`,
        },
      ]);
    }
    pathname = url.pathname;
  } else if (!pathname.startsWith('/')) {
    throw new MetadatosError([
      { tipo: 'invalido', ruta: path, campo: 'path', motivo: 'La ruta debe empezar por "/".' },
    ]);
  }

  return SITE_ORIGIN + normalizeRoutePath(pathname);
}

const ROUTE_SEGMENT = '[a-z0-9]+(?:-[a-z0-9]+)*';
const ROUTE_PATTERN = new RegExp(`^(?:/${ROUTE_SEGMENT})+$`);

/**
 * `true` si la ruta de una página cumple la forma del sitio (Req. 14.10):
 * empieza por `/`, segmentos en minúsculas ASCII y dígitos separados por un
 * solo guion, sin barra final, sin extensión y sin parámetros. La raíz `/` es
 * válida.
 */
export function isValidRoutePath(path: string): boolean {
  return path === '/' || ROUTE_PATTERN.test(path);
}

// ---------------------------------------------------------------------------
// Indexación
// ---------------------------------------------------------------------------

/** Extrae el nombre de host en minúsculas, sin puerto ni punto final. */
function normalizeHost(host: string): string {
  let value = host.trim().toLowerCase();
  if (value.includes('://')) {
    try {
      value = new URL(value).hostname;
    } catch {
      return '';
    }
  }
  value = value.split('/', 1)[0] ?? '';
  value = value.replace(/:\d+$/, '');
  return value.replace(/\.$/, '');
}

/**
 * `true` si la página debe llevar `<meta name="robots" content="noindex">`:
 * cuando se sirve desde un host distinto de `puntocloud.com.co` (vistas
 * previas, `*.workers.dev`, `localhost`; Req. 16.5) o cuando está marcada como
 * no indexable (Req. 16.6). Un host vacío se trata como no productivo.
 */
export function shouldNoindex({ host, noindex }: { host: string; noindex?: boolean }): boolean {
  if (noindex === true) return true;
  return normalizeHost(host) !== PRODUCTION_HOST;
}

// ---------------------------------------------------------------------------
// Construcción y validación de metadatos
// ---------------------------------------------------------------------------

/**
 * Valida la definición de metadatos de una página y produce los valores para
 * el layout.
 *
 * @throws {MetadatosError} con la ruta, el campo y el motivo de cada problema.
 */
export function buildMeta(input: PageMetaInput): PageMeta {
  const ruta = normalizeRoutePath(input.path);
  const problemas: MetaIssue[] = [];

  if (!isValidRoutePath(ruta)) {
    problemas.push({
      tipo: 'invalido',
      ruta,
      campo: 'path',
      motivo: 'Use minúsculas y separe las palabras con guiones (por ejemplo, "/software-pos").',
    });
  }

  const title = normalizeText(input.title);
  const titleIssue = checkLength(ruta, 'title', title, TITLE_MIN, TITLE_MAX);
  if (titleIssue) problemas.push(titleIssue);

  const description = normalizeText(input.description);
  const descriptionIssue = checkLength(
    ruta,
    'description',
    description,
    DESCRIPTION_MIN,
    DESCRIPTION_MAX,
  );
  if (descriptionIssue) problemas.push(descriptionIssue);

  let ogImage: string | null = null;
  const image = input.ogImage;
  if (!image || normalizeText(image.src) === '') {
    problemas.push({
      tipo: 'faltante',
      ruta,
      campo: 'ogImage',
      motivo: `Defina una imagen de ${OG_IMAGE_WIDTH} × ${OG_IMAGE_HEIGHT} px.`,
    });
  } else {
    ogImage = absoluteImageUrl(image.src);
    if (ogImage === null) {
      problemas.push({
        tipo: 'invalido',
        ruta,
        campo: 'ogImage',
        motivo: 'La imagen debe ser una ruta absoluta del sitio ("/…") o una URL "https://".',
      });
    }
    if (image.width !== OG_IMAGE_WIDTH || image.height !== OG_IMAGE_HEIGHT) {
      problemas.push({
        tipo: 'invalido',
        ruta,
        campo: 'ogImage',
        motivo:
          `Mide ${String(image.width)} × ${String(image.height)} px; ` +
          `debe medir ${OG_IMAGE_WIDTH} × ${OG_IMAGE_HEIGHT} px.`,
      });
    }
  }

  if (problemas.length > 0 || ogImage === null) {
    throw new MetadatosError(problemas);
  }

  return {
    title,
    description,
    canonical: SITE_ORIGIN + ruta,
    ogImage,
    ogImageWidth: OG_IMAGE_WIDTH,
    ogImageHeight: OG_IMAGE_HEIGHT,
    ogImageAlt: normalizeText(image?.alt) || title,
    type: input.type ?? 'website',
    locale: OG_LOCALE,
    twitterCard: TWITTER_CARD,
    siteName: site.nombre,
    noindex: input.noindex === true,
  };
}

/**
 * Problemas del conjunto de páginas: campos faltantes (title, meta descripción
 * o imagen Open Graph) y valores de `title` o meta descripción repetidos entre
 * páginas. No valida longitudes; eso lo hace `buildMeta` por página.
 */
export function findMetaIssues(paginas: readonly MetaSetEntry[]): MetaIssue[] {
  const problemas: MetaIssue[] = [];
  const vistos: Record<'title' | 'description', Map<string, string>> = {
    title: new Map(),
    description: new Map(),
  };

  for (const pagina of paginas) {
    const campos = {
      title: normalizeText(pagina.title),
      description: normalizeText(pagina.description),
      ogImage: normalizeText(pagina.ogImage),
    };

    for (const campo of ['title', 'description', 'ogImage'] as const) {
      if (campos[campo] === '') {
        problemas.push({
          tipo: 'faltante',
          ruta: pagina.ruta,
          campo,
          motivo: 'La página no declara este metadato.',
        });
      }
    }

    for (const campo of ['title', 'description'] as const) {
      const valor = campos[campo];
      if (valor === '') continue;
      const primera = vistos[campo].get(valor);
      if (primera === undefined) {
        vistos[campo].set(valor, pagina.ruta);
      } else {
        problemas.push({ tipo: 'duplicado', campo, rutas: [primera, pagina.ruta], valor });
      }
    }
  }

  return problemas;
}

/**
 * Detiene la compilación si a alguna página le falta un metadato o si dos
 * páginas comparten `title` o meta descripción (informa ambas rutas).
 *
 * @throws {MetadatosError}
 */
export function validateMetaSet(paginas: readonly MetaSetEntry[]): void {
  const problemas = findMetaIssues(paginas);
  if (problemas.length > 0) {
    throw new MetadatosError(problemas);
  }
}

// ---------------------------------------------------------------------------
// Etiquetas <meta>
// ---------------------------------------------------------------------------

export interface MetaTag {
  /** Atributo que identifica la etiqueta: `name` o `property`. */
  attr: 'name' | 'property';
  key: string;
  content: string;
}

/**
 * Etiquetas `<meta>` de descripción, Open Graph y Twitter Card (Req. 14.4,
 * 14.5). El `title`, el `<link rel="canonical">` y `robots` los emite el layout.
 */
export function buildMetaTags(meta: PageMeta): MetaTag[] {
  return [
    { attr: 'name', key: 'description', content: meta.description },
    { attr: 'property', key: 'og:title', content: meta.title },
    { attr: 'property', key: 'og:description', content: meta.description },
    { attr: 'property', key: 'og:url', content: meta.canonical },
    { attr: 'property', key: 'og:image', content: meta.ogImage },
    { attr: 'property', key: 'og:image:width', content: String(meta.ogImageWidth) },
    { attr: 'property', key: 'og:image:height', content: String(meta.ogImageHeight) },
    { attr: 'property', key: 'og:image:alt', content: meta.ogImageAlt },
    { attr: 'property', key: 'og:type', content: meta.type },
    { attr: 'property', key: 'og:locale', content: meta.locale },
    { attr: 'property', key: 'og:site_name', content: meta.siteName },
    { attr: 'name', key: 'twitter:card', content: meta.twitterCard },
    { attr: 'name', key: 'twitter:title', content: meta.title },
    { attr: 'name', key: 'twitter:description', content: meta.description },
    { attr: 'name', key: 'twitter:image', content: meta.ogImage },
    { attr: 'name', key: 'twitter:image:alt', content: meta.ogImageAlt },
  ];
}
