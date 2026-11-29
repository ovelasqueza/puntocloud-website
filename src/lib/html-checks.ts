/**
 * Verificaciones sobre el HTML generado (funciones puras, sin I/O). Las usa la
 * integración `src/integrations/build-checks.ts` tras `astro build`.
 *
 * Comprueba por página: `lang="es-CO"`, un solo `h1`, jerarquía de encabezados
 * sin saltos, canónica presente y coherente con la ruta, forma de la URL
 * (Req. 14.10); y sobre el conjunto: metadatos presentes y sin duplicados
 * (Req. 14.8, 14.9) mediante `findMetaIssues` de `seo.ts`.
 *
 * La extracción usa expresiones regulares: el HTML lo produce Astro, con
 * atributos entre comillas dobles.
 *
 * Requirements: 14.6, 14.7, 14.8, 14.9, 14.10
 */
import { SITE_ORIGIN, findMetaIssues, isValidRoutePath, normalizeRoutePath } from './seo';

export interface PageInfo {
  lang: string | null;
  title: string | null;
  description: string | null;
  ogImage: string | null;
  canonical: string | null;
  noindex: boolean;
  /** Niveles de los encabezados (1–6) en orden de aparición. */
  headings: number[];
}

export interface HtmlPage {
  /** Ruta pública de la página (por ejemplo `/software-pos`). */
  ruta: string;
  html: string;
}

export interface HtmlIssue {
  ruta: string;
  motivo: string;
}

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
};

function decode(value: string): string {
  return value
    .replace(/&(?:amp|lt|gt|quot|#39|#x27);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)));
}

/** Etiquetas de apertura `<tag ...>` con sus atributos. */
function tags(html: string, tag: string): Map<string, string>[] {
  const result: Map<string, string>[] = [];
  const re = new RegExp(`<${tag}(?=[\\s/>])([^>]*)>`, 'gi');
  for (const m of html.matchAll(re)) {
    const attrs = new Map<string, string>();
    for (const a of (m[1] ?? '').matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*"([^"]*)"/g)) {
      attrs.set((a[1] ?? '').toLowerCase(), decode(a[2] ?? ''));
    }
    result.push(attrs);
  }
  return result;
}

function metaContent(html: string, attr: 'name' | 'property', key: string): string | null {
  for (const t of tags(html, 'meta')) {
    if (t.get(attr) === key) return t.get('content') ?? null;
  }
  return null;
}

/** Extrae los metadatos y encabezados relevantes de un documento HTML. */
export function extractPageInfo(html: string): PageInfo {
  const head = /<head[\s>][\s\S]*?<\/head>/i.exec(html)?.[0] ?? html;
  const body = html.replace(head, '');

  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  const canonical = tags(head, 'link').find((t) => t.get('rel') === 'canonical')?.get('href');
  const robots = metaContent(head, 'name', 'robots');

  const headings: number[] = [];
  for (const m of body.matchAll(/<h([1-6])(?=[\s>])/gi)) {
    headings.push(Number(m[1]));
  }

  return {
    lang: tags(html, 'html')[0]?.get('lang') ?? null,
    title: title === undefined ? null : decode(title),
    description: metaContent(head, 'name', 'description'),
    ogImage: metaContent(head, 'property', 'og:image'),
    canonical: canonical ?? null,
    noindex: robots !== null && /noindex/i.test(robots),
    headings,
  };
}

/** Ruta pública a partir de la ruta relativa de un archivo HTML de `dist/client`. */
export function routeFromHtmlFile(relativePath: string): string {
  const posix = relativePath.replace(/\\/g, '/');
  return normalizeRoutePath('/' + posix);
}

/** Problemas de una sola página (estructura, canónica y forma de la URL). */
export function checkPage(ruta: string, info: PageInfo): HtmlIssue[] {
  const issues: HtmlIssue[] = [];
  const add = (motivo: string) => issues.push({ ruta, motivo });

  if (!isValidRoutePath(ruta)) {
    add('La URL debe estar en minúsculas y separar las palabras con guiones.');
  }
  if (info.lang !== 'es-CO') {
    add(`El elemento html declara lang=${JSON.stringify(info.lang)}; debe ser "es-CO".`);
  }

  const h1 = info.headings.filter((h) => h === 1).length;
  if (h1 !== 1) add(`Tiene ${h1} elementos h1; debe tener exactamente uno.`);

  let previous = 0;
  for (const level of info.headings) {
    if (previous > 0 && level > previous + 1) {
      add(`Salto de encabezados: h${previous} seguido de h${level}.`);
      break;
    }
    previous = level;
  }

  if (info.canonical === null) {
    add('Falta <link rel="canonical">.');
  } else {
    const expected = SITE_ORIGIN + ruta;
    if (info.canonical !== expected) {
      add(`La canónica ${info.canonical} no coincide con la ruta (se esperaba ${expected}).`);
    }
  }
  return issues;
}

export interface CheckOptions {
  /** Rutas excluidas de la unicidad de metadatos (404, confirmaciones). */
  excludeFromUniqueness?: readonly string[];
}

/**
 * Revisa todas las páginas generadas y devuelve los problemas encontrados
 * (lista vacía si todo es correcto).
 */
export function checkHtmlPages(
  pages: readonly HtmlPage[],
  options: CheckOptions = {},
): string[] {
  const excluded = new Set(options.excludeFromUniqueness ?? []);
  const messages: string[] = [];
  const set: { ruta: string; title: string | null; description: string | null; ogImage: string | null }[] =
    [];

  for (const page of pages) {
    const info = extractPageInfo(page.html);
    for (const issue of checkPage(page.ruta, info)) {
      messages.push(`${issue.ruta}: ${issue.motivo}`);
    }
    // No se usa `noindex` del HTML para excluir: en vistas previas todas las
    // páginas lo llevan, y la unicidad debe verificarse igualmente.
    if (!excluded.has(page.ruta)) {
      set.push({ ruta: page.ruta, title: info.title, description: info.description, ogImage: info.ogImage });
    }
  }

  return [...messages, ...metaMessages(set)];
}

function metaMessages(set: Parameters<typeof findMetaIssues>[0]): string[] {
  return findMetaIssues(set).map((p) =>
    p.tipo === 'duplicado'
      ? `${p.campo} duplicado en "${p.rutas[0]}" y "${p.rutas[1]}": ${JSON.stringify(p.valor)}`
      : `${p.ruta}: falta ${p.campo}.`,
  );
}
