/**
 * Ayudas puras de los listados del blog: URL, etiquetas y metadatos únicos por
 * página (Req. 14.1, 14.2, 14.9, 17.2, 17.5).
 */
import { businessLines } from '../config/site';
import { categoryLabel } from './catalog-ui';

/** Nombre visible de una categoría del blog (línea de negocio o texto derivado). */
export function blogCategoryName(categoria: string): string {
  return businessLines.find((l) => l.id === categoria)?.nombre ?? categoryLabel(categoria);
}

/** URL del listado general (página 1 = `/blog`, página N = `/blog/N`). */
export function blogPageUrl(n: number): string {
  return n <= 1 ? '/blog' : `/blog/${n}`;
}

/** URL del listado de una categoría. */
export function blogCategoryPageUrl(categoria: string, n: number): string {
  return n <= 1 ? `/blog/categoria/${categoria}` : `/blog/categoria/${categoria}/${n}`;
}

export interface ListingMeta {
  title: string;
  description: string;
}

function withPage(texto: string, n: number, total: number): string {
  return n > 1 ? `${texto} Página ${n} de ${total}.` : texto;
}

/** Título y descripción únicos del listado general (30–60 y 70–160 caracteres). */
export function blogIndexMeta(n: number, total: number): ListingMeta {
  return {
    title: n > 1 ? `Blog PuntoCloud: guías, página ${n}` : 'Blog PuntoCloud: guías para tu negocio',
    description: withPage(
      'Guías y consejos sobre punto de venta, facturación electrónica, inventario, desarrollo web e inteligencia artificial para negocios en Colombia.',
      n,
      total,
    ),
  };
}

/** Título y descripción únicos del listado de una categoría. */
export function blogCategoryMeta(categoria: string, n: number, total: number): ListingMeta {
  const nombre = blogCategoryName(categoria);
  return {
    title: n > 1 ? `Blog de ${nombre}, página ${n} | PuntoCloud` : `Blog de ${nombre}: guías y consejos | PuntoCloud`,
    description: withPage(
      `Artículos y guías sobre ${nombre} para negocios en Colombia: consejos prácticos y novedades del equipo de PuntoCloud.`,
      n,
      total,
    ),
  };
}
