/**
 * Orden, paginación, agrupación y tiempo de lectura de los Articulos de la
 * Seccion_Blog (Req. 17.1, 17.2, 17.3, 17.5).
 *
 * Funciones puras, sin dependencias de Astro, para usarse desde las rutas
 * estáticas del blog y verificarse de forma aislada.
 *
 * Los Articulos se describen con una forma estructural mínima para no depender
 * de las content collections. Se aceptan dos formas:
 * - Plana: `{ fechaPublicacion, categoria }`.
 * - Entrada de colección de Astro: `{ data: { fechaPublicacion, categoria } }`.
 */

/** Campos del Articulo que usa este módulo. */
export interface ArticleFields {
  fechaPublicacion: Date;
  categoria: string;
}

/** Articulo plano o entrada de colección de Astro (`entry.data`). */
export type ArticleLike = ArticleFields | { data: ArticleFields };

/** Tamaño de página del listado del blog (Req. 17.5). */
export const ARTICLES_PER_PAGE = 12;

/** Velocidad de lectura media usada para estimar el tiempo de lectura. */
export const WORDS_PER_MINUTE = 200;

function fieldsOf(item: ArticleLike): ArticleFields {
  return 'data' in item ? item.data : item;
}

/** Marca de tiempo de la fecha; las fechas inválidas se ordenan al final. */
function timeOf(item: ArticleLike): number {
  const t = fieldsOf(item).fechaPublicacion.getTime();
  return Number.isNaN(t) ? Number.NEGATIVE_INFINITY : t;
}

/**
 * Devuelve una copia ordenada por fecha de publicación descendente (más
 * reciente primero). Los Articulos con la misma fecha conservan su orden
 * relativo de entrada (orden estable). No modifica la lista original.
 */
export function sortArticles<T extends ArticleLike>(items: readonly T[]): T[] {
  return items
    .map((item, index) => ({ item, index, time: timeOf(item) }))
    .sort((a, b) => (a.time === b.time ? a.index - b.index : a.time > b.time ? -1 : 1))
    .map(({ item }) => item);
}

/**
 * Divide la lista en páginas consecutivas de a lo sumo `pageSize` elementos,
 * conservando el orden. La concatenación de las páginas es igual a la lista.
 *
 * Una lista vacía produce una sola página vacía, para que la primera página
 * del listado exista siempre.
 *
 * @throws {RangeError} si `pageSize` no es un entero positivo.
 */
export function paginate<T>(items: readonly T[], pageSize: number = ARTICLES_PER_PAGE): T[][] {
  if (!Number.isInteger(pageSize) || pageSize <= 0) {
    throw new RangeError(`El tamaño de página debe ser un entero positivo: ${pageSize}`);
  }
  if (items.length === 0) return [[]];
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += pageSize) {
    pages.push(items.slice(i, i + pageSize));
  }
  return pages;
}

/**
 * Agrupa los Articulos por categoría. Las categorías aparecen en el orden de
 * su primera aparición y, dentro de cada grupo, los Articulos conservan el
 * orden de entrada; si la entrada viene de `sortArticles`, cada grupo queda
 * ordenado por fecha descendente.
 */
export function groupByCategory<T extends ArticleLike>(items: readonly T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const categoria = fieldsOf(item).categoria;
    const group = groups.get(categoria);
    if (group) group.push(item);
    else groups.set(categoria, [item]);
  }
  return groups;
}

/**
 * Cuenta las palabras de un texto (Markdown, MDX o HTML). Ignora etiquetas
 * HTML/JSX, URL de enlaces e imágenes Markdown y signos de puntuación; una
 * palabra es una secuencia de letras o dígitos (incluye tildes y ñ).
 */
export function countWords(texto: string): number {
  const limpio = texto
    .replace(/<[^>]*>/g, ' ') // etiquetas HTML/JSX
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1'); // [texto](url) → texto
  return limpio.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/**
 * Tiempo estimado de lectura en minutos enteros, redondeado hacia arriba y
 * con un mínimo de 1 minuto.
 */
export function readingTime(texto: string, wordsPerMinute: number = WORDS_PER_MINUTE): number {
  if (!Number.isFinite(wordsPerMinute) || wordsPerMinute <= 0) {
    throw new RangeError(`La velocidad de lectura debe ser positiva: ${wordsPerMinute}`);
  }
  return Math.max(1, Math.ceil(countWords(texto) / wordsPerMinute));
}
