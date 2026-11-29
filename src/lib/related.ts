/**
 * Selección de elementos relacionados por categoría (Req. 7.6, 17.4).
 *
 * La Ficha_Producto muestra hasta cuatro productos relacionados y el Articulo
 * hasta tres artículos relacionados, siempre de la misma categoría y sin
 * incluir el propio elemento.
 */

/** Forma mínima que necesita la selección: identificador y categoría. */
export interface Categorizable {
  id: string;
  categoria: string;
}

/** Máximo de productos relacionados en la Ficha_Producto (Req. 7.6). */
export const MAX_RELATED_PRODUCTS = 4;

/** Máximo de artículos relacionados en el Articulo (Req. 17.4). */
export const MAX_RELATED_ARTICLES = 3;

/**
 * Devuelve hasta `max` elementos de `items` con la misma categoría que `item`,
 * excluyendo cualquier elemento con el mismo `id` que `item`.
 *
 * Conserva el orden de `items`, de modo que quien llama decide la prioridad
 * (por ejemplo, artículos ya ordenados por fecha). Un `max` no positivo o `NaN`
 * devuelve una lista vacía; uno no entero se trunca; `Infinity` no limita.
 */
export function relatedByCategory<T extends Categorizable>(
  item: Categorizable,
  items: readonly T[],
  max: number,
): T[] {
  const limit = Number.isNaN(max) ? 0 : Math.floor(max);
  if (limit <= 0) return [];

  const related: T[] = [];
  for (const candidate of items) {
    if (candidate.id === item.id || candidate.categoria !== item.categoria) continue;
    related.push(candidate);
    if (related.length === limit) break;
  }
  return related;
}
