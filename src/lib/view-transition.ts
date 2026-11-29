/**
 * Nombres de `view-transition-name` de las imágenes de producto (Req. 20.2).
 *
 * La imagen de la tarjeta (`ProductCard`) y la imagen principal de la
 * Ficha_Producto deben usar EXACTAMENTE el mismo nombre para que el navegador
 * anime la imagen de una a otra. Dentro de un documento, cada
 * `view-transition-name` debe ser único: de lo contrario la transición se
 * cancela. Por eso el nombre se deriva del identificador del contenido
 * (`product-<id>`), que es único dentro de cada colección y se valida en
 * compilación (Req. 8.5).
 *
 * Si un combo y un producto comparten identificador, el Validador_Contenido
 * no lo detecta (solo valida por tipo); el prefijo `tipo` evita la colisión.
 */

export type ProductKind = 'producto' | 'combo';

/** Convierte un id de contenido en un identificador CSS válido (`<custom-ident>`). */
function toIdent(id: string): string {
  const ident = id
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (ident === '') {
    throw new RangeError(`No se puede derivar un view-transition-name del id ${JSON.stringify(id)}.`);
  }
  return ident;
}

/**
 * `product-<id>` para productos y `combo-<id>` para combos. No puede ser
 * `none` ni `auto`, y no empieza por un dígito.
 */
export function productTransitionName(id: string, tipo: ProductKind = 'producto'): string {
  return `${tipo === 'combo' ? 'combo' : 'product'}-${toIdent(id)}`;
}
