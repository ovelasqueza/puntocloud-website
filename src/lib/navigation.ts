/**
 * Navegación actual del Encabezado y migas de pan.
 *
 * - `currentNavItem` elige como máximo una entrada activa de la navegación
 *   principal para una ruta (Req. 1.6). Si la ruta coincide exactamente con
 *   una entrada, esa entrada es la página actual (`aria-current="page"`). Si
 *   no, se activa la sección más específica que la contiene (por ejemplo,
 *   `/hardware-pos/combo-basico` activa "Equipos POS") con
 *   `aria-current="true"`, porque el enlace no es la página actual sino su
 *   sección.
 * - `buildBreadcrumbs` produce las migas de pan solo cuando la ruta tiene dos o
 *   más niveles de profundidad (Req. 1.8). Su salida es la única fuente de
 *   datos tanto del componente visible como del JSON-LD `BreadcrumbList`
 *   (Req. 15.5): cada elemento trae su posición, nombre, ruta y URL absoluta.
 *
 * Las rutas se normalizan con `normalizeRoutePath` (sin consulta ni fragmento,
 * sin barra final salvo en la raíz, sin `.html` ni `/index`).
 *
 * Requirements: 1.6, 1.8, 15.5
 */

import type { NavItem } from '../config/site';
import { SITE_ORIGIN, normalizeRoutePath } from './seo';

// ---------------------------------------------------------------------------
// Navegación actual
// ---------------------------------------------------------------------------

/** Entrada activa de la navegación para una ruta. */
export interface CurrentNav<T extends NavItem = NavItem> {
  item: T;
  /** Posición de la entrada en la lista recibida. */
  index: number;
  /**
   * Valor de `aria-current` para el enlace: `'page'` si la ruta es la página
   * del enlace, `'true'` si la ruta está dentro de la sección del enlace.
   */
  ariaCurrent: 'page' | 'true';
}

/** Segmentos de una ruta normalizada (`/` no tiene segmentos). */
function segmentsOf(normalizedPath: string): string[] {
  return normalizedPath.split('/').filter((s) => s !== '');
}

/**
 * Entrada activa de la navegación para `path`, o `null` si ninguna aplica.
 *
 * Reglas, en orden:
 * 1. Coincidencia exacta con el `href` normalizado → `ariaCurrent: 'page'`.
 * 2. Entrada cuyo `href` es un prefijo por segmentos de la ruta (nunca `/`),
 *    eligiendo el más largo → `ariaCurrent: 'true'`.
 *
 * Ante `href` repetidos gana la primera entrada, así que el resultado es
 * siempre una sola entrada o ninguna.
 */
export function currentNavItem<T extends NavItem>(
  path: string,
  items: readonly T[],
): CurrentNav<T> | null {
  const target = segmentsOf(normalizeRoutePath(path));

  let section: CurrentNav<T> | null = null;
  let sectionDepth = 0;

  for (const [index, item] of items.entries()) {
    const href = segmentsOf(normalizeRoutePath(item.href));

    if (href.length === target.length && href.every((s, i) => s === target[i])) {
      return { item, index, ariaCurrent: 'page' };
    }

    const isSection =
      href.length > 0 &&
      href.length < target.length &&
      href.every((s, i) => s === target[i]);

    if (isSection && href.length > sectionDepth) {
      section = { item, index, ariaCurrent: 'true' };
      sectionDepth = href.length;
    }
  }

  return section;
}

// ---------------------------------------------------------------------------
// Migas de pan
// ---------------------------------------------------------------------------

/** Profundidad mínima de la URL para mostrar migas de pan (Req. 1.8). */
export const BREADCRUMB_MIN_DEPTH = 2;

/** Nombre del primer elemento de las migas de pan. */
export const BREADCRUMB_HOME_LABEL = 'Inicio';

/** Elemento de las migas de pan; alimenta el HTML visible y el `BreadcrumbList`. */
export interface BreadcrumbItem {
  /** Posición desde 1 (`ListItem.position`). */
  posicion: number;
  /** Texto visible (`ListItem.name`). */
  nombre: string;
  /** Ruta normalizada del sitio, para el `href` del enlace. */
  ruta: string;
  /** URL canónica absoluta (`ListItem.item`). */
  url: string;
  /** `true` solo en el último elemento: la página actual. */
  actual: boolean;
}

/** Títulos por ruta (`'/hardware-pos'` → `'Equipos POS'`). Las claves se normalizan. */
export type BreadcrumbTitles = Readonly<Record<string, string>>;

/** Profundidad de la URL: número de segmentos de la ruta normalizada. */
export function routeDepth(path: string): number {
  return segmentsOf(normalizeRoutePath(path)).length;
}

/** Nombre de respaldo a partir del segmento: `hardware-pos` → `Hardware pos`. */
function humanizeSegment(segment: string): string {
  let text = segment;
  try {
    text = decodeURIComponent(segment);
  } catch {
    // Se conserva el segmento sin decodificar.
  }
  text = text.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (text === '') return segment;
  return text.charAt(0).toLocaleUpperCase('es-CO') + text.slice(1);
}

function normalizeTitles(titulos: BreadcrumbTitles): Map<string, string> {
  const map = new Map<string, string>();
  for (const [ruta, titulo] of Object.entries(titulos)) {
    const nombre = titulo.replace(/\s+/g, ' ').trim();
    if (nombre !== '') map.set(normalizeRoutePath(ruta), nombre);
  }
  return map;
}

/**
 * Migas de pan para `path`: `Inicio` seguido de un elemento por cada nivel de
 * la ruta, el último marcado como `actual`. Devuelve una lista vacía si la
 * profundidad de la URL es menor que dos.
 *
 * El nombre de cada nivel se toma de `titulos` (por ruta); si no existe, se
 * deriva del segmento de la URL.
 *
 * @example
 * buildBreadcrumbs('/hardware-pos/combo-basico', {
 *   '/hardware-pos': 'Equipos POS',
 *   '/hardware-pos/combo-basico': 'Combo Básico',
 * });
 * // → Inicio (/) › Equipos POS (/hardware-pos) › Combo Básico (actual)
 */
export function buildBreadcrumbs(path: string, titulos: BreadcrumbTitles = {}): BreadcrumbItem[] {
  const segments = segmentsOf(normalizeRoutePath(path));
  if (segments.length < BREADCRUMB_MIN_DEPTH) return [];

  const titles = normalizeTitles(titulos);
  const items: BreadcrumbItem[] = [
    {
      posicion: 1,
      nombre: titles.get('/') ?? BREADCRUMB_HOME_LABEL,
      ruta: '/',
      url: `${SITE_ORIGIN}/`,
      actual: false,
    },
  ];

  segments.forEach((segment, i) => {
    const ruta = '/' + segments.slice(0, i + 1).join('/');
    items.push({
      posicion: i + 2,
      nombre: titles.get(ruta) ?? humanizeSegment(segment),
      ruta,
      url: SITE_ORIGIN + ruta,
      actual: i === segments.length - 1,
    });
  });

  return items;
}
