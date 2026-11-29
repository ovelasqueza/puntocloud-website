/**
 * Ayudas puras de presentación del Catálogo_Hardware, compartidas entre la
 * página estática, la ficha y el listado del blog (Req. 6.2). Las funciones de
 * filtros (`entriesToSearchParams`, `countMessage`) quedan sin uso en el catálogo.
 */
// No importa `content/schemas` para no incluir Zod en el JavaScript de cliente.

/** Orden de las categorías de hardware; debe coincidir con `HARDWARE_CATEGORIAS` (lo comprueba una prueba). */
export const CATEGORY_ORDER = ['impresora', 'lector', 'cajon', 'terminal', 'bascula', 'accesorio'] as const;

/** Categoría de los Combos_POS en el contenido. */
export const COMBO_CATEGORIA = 'combo';

const CATEGORY_LABELS: Record<string, string> = {
  impresora: 'Impresoras',
  lector: 'Lectores',
  cajon: 'Cajones monedero',
  terminal: 'Terminales',
  bascula: 'Básculas',
  accesorio: 'Accesorios',
  [COMBO_CATEGORIA]: 'Combos',
};

/** Etiqueta visible de una categoría; si es desconocida, el texto con la primera letra en mayúscula. */
export function categoryLabel(categoria: string): string {
  const known = CATEGORY_LABELS[categoria];
  if (known) return known;
  const text = categoria.replace(/-/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Ordena las categorías según el orden del esquema y deja las demás al final, por nombre. */
export function orderCategories(categorias: Iterable<string>): string[] {
  const order = [...CATEGORY_ORDER, COMBO_CATEGORIA] as string[];
  const rank = (c: string) => {
    const i = order.indexOf(c);
    return i === -1 ? order.length : i;
  };
  return [...new Set(categorias)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'es'));
}

/** Texto del conteo de resultados: "1 producto", "12 productos", "0 productos". */
export function countMessage(conteo: number): string {
  return `${conteo} ${conteo === 1 ? 'producto' : 'productos'}`;
}

/** Convierte entradas de formulario en parámetros de consulta, descartando archivos. */
export function entriesToSearchParams(entries: Iterable<[string, unknown]>): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (typeof value === 'string') params.append(key, value);
  }
  return params;
}
