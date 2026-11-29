/**
 * Estado de filtros del Catálogo_Hardware y su sincronización con la URL.
 *
 * Funciones puras, sin acceso al DOM ni a `window`, para poder usarse tanto en
 * la generación estática como en un cliente y verificarse de forma aislada.
 * El catálogo `/hardware-pos` ya no usa filtros; el módulo se conserva.
 *
 * Semántica de los filtros (Req. 6.3):
 * - Dentro de la dimensión "categoría", las categorías seleccionadas se
 *   combinan con O (un elemento tiene una sola categoría).
 * - Entre dimensiones (categoría y tipo) se combinan con Y: un elemento visible
 *   cumple todos los filtros seleccionados a la vez.
 * - Una dimensión sin selección (`categorias: []` o `tipo: 'todos'`) no filtra.
 *
 * Forma en la URL (Req. 6.4, 6.5):
 *   `?categoria=impresora&categoria=lector&tipo=combo`
 * Se usan claves repetidas, igual que un formulario GET con casillas. Al leer
 * también se aceptan listas separadas por comas (`?categoria=impresora,lector`).
 */

/** Tipo de elemento del catálogo. */
export type CatalogItemTipo = 'producto' | 'combo';

/** Valor del filtro de tipo; `'todos'` significa "sin filtrar por tipo". */
export type FilterTipo = CatalogItemTipo | 'todos';

/**
 * Forma estructural mínima de un elemento del catálogo. Los Productos_Hardware
 * y Combos_POS de las content collections la satisfacen añadiendo `tipo`.
 */
export interface CatalogItem {
  id: string;
  categoria: string;
  tipo: CatalogItemTipo;
}

export interface FilterState {
  categorias: string[];
  tipo: FilterTipo;
}

export interface CatalogView<T extends CatalogItem> {
  visibles: T[];
  conteo: number;
}

export interface ParseOptions {
  /**
   * Categorías existentes en el catálogo. Si se indica, las categorías de la
   * URL que no estén en la lista se descartan.
   */
  categoriasConocidas?: readonly string[];
}

/** Nombres de los parámetros de consulta. */
export const PARAM_CATEGORIA = 'categoria';
export const PARAM_TIPO = 'tipo';

const TIPOS_VALIDOS: readonly FilterTipo[] = ['producto', 'combo', 'todos'];

/** Identificador en minúsculas con palabras separadas por guiones. */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Estado sin filtros: muestra todo el catálogo. */
export function emptyFilterState(): FilterState {
  return { categorias: [], tipo: 'todos' };
}

function normalizeCategoria(value: string): string | null {
  const v = value.trim().toLowerCase();
  return SLUG_RE.test(v) ? v : null;
}

function isFilterTipo(value: string): value is FilterTipo {
  return (TIPOS_VALIDOS as readonly string[]).includes(value);
}

/**
 * Devuelve la forma canónica de un estado: categorías válidas en minúsculas,
 * sin duplicados y ordenadas; tipo desconocido → `'todos'`.
 */
export function normalizeFilterState(state: FilterState, options: ParseOptions = {}): FilterState {
  const conocidas = options.categoriasConocidas
    ? new Set(options.categoriasConocidas.map((c) => c.trim().toLowerCase()))
    : null;

  const categorias = new Set<string>();
  for (const raw of state.categorias) {
    const c = normalizeCategoria(raw);
    if (c !== null && (conocidas === null || conocidas.has(c))) categorias.add(c);
  }

  const tipoRaw = String(state.tipo).trim().toLowerCase();
  const tipo: FilterTipo = isFilterTipo(tipoRaw) ? tipoRaw : 'todos';

  return { categorias: [...categorias].sort(), tipo };
}

/**
 * Convierte el estado en parámetros de consulta. Omite las dimensiones sin
 * selección para que el catálogo sin filtros tenga una URL limpia.
 */
export function filterStateToSearchParams(state: FilterState): URLSearchParams {
  const { categorias, tipo } = normalizeFilterState(state);
  const params = new URLSearchParams();
  for (const c of categorias) params.append(PARAM_CATEGORIA, c);
  if (tipo !== 'todos') params.set(PARAM_TIPO, tipo);
  return params;
}

/**
 * Lee el estado desde los parámetros de consulta. Normaliza los valores e
 * ignora los desconocidos o mal formados; los demás parámetros se ignoran.
 */
export function searchParamsToFilterState(
  params: URLSearchParams,
  options: ParseOptions = {},
): FilterState {
  const categorias = params.getAll(PARAM_CATEGORIA).flatMap((v) => v.split(','));
  // Si el tipo aparece varias veces, se toma el primero.
  const tipo = (params.get(PARAM_TIPO) ?? 'todos') as FilterTipo;
  return normalizeFilterState({ categorias, tipo }, options);
}

/** Indica si un elemento cumple todos los filtros del estado. */
export function matchesFilters(item: CatalogItem, state: FilterState): boolean {
  const { categorias, tipo } = normalizeFilterState(state);
  return matchesNormalized(item, categorias, tipo);
}

function matchesNormalized(item: CatalogItem, categorias: readonly string[], tipo: FilterTipo): boolean {
  if (tipo !== 'todos' && item.tipo !== tipo) return false;
  if (categorias.length > 0 && !categorias.includes(item.categoria.trim().toLowerCase())) return false;
  return true;
}

/**
 * Devuelve los elementos que cumplen todos los filtros, conservando el orden
 * original.
 */
export function applyFilters<T extends CatalogItem>(items: readonly T[], state: FilterState): T[] {
  const { categorias, tipo } = normalizeFilterState(state);
  return items.filter((item) => matchesNormalized(item, categorias, tipo));
}

/** Elementos visibles y su número (Req. 6.7); `conteo === 0` → "sin resultados". */
export function catalogView<T extends CatalogItem>(items: readonly T[], state: FilterState): CatalogView<T> {
  const visibles = applyFilters(items, state);
  return { visibles, conteo: visibles.length };
}
