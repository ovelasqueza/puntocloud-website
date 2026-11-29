/**
 * Atributos seguros para enlaces.
 *
 * Función pura, sin I/O, compartida por los componentes Astro (Pie_Pagina,
 * redes sociales) y el plugin rehype del contenido Markdown/MDX, para que todo
 * enlace que se abre en una pestaña nueva hacia un origen externo lleve
 * `rel="noopener noreferrer"`.
 *
 * Requisitos: 26.4
 */

import { site } from '../config/site';

/** Atributos que se aplican (o se esparcen en Astro) sobre un `<a>`. */
export interface LinkAttrs {
  target?: '_blank';
  rel?: 'noopener noreferrer' | 'noopener';
}

/** Origen propio del Sitio_Web (`https://puntocloud.com.co`). */
export const SITE_ORIGIN = new URL(site.url).origin;

/**
 * Indica si `href` apunta a un origen distinto de `origenPropio`.
 *
 * Las rutas relativas, absolutas de raíz (`/contacto`) y fragmentos (`#faq`)
 * se resuelven contra el origen propio y, por tanto, son internas. Las URL
 * protocol-relative (`//ejemplo.com`), los otros hosts (incluido `www.`),
 * otros puertos o protocolos y los esquemas sin origen web (`mailto:`,
 * `tel:`) se consideran externos.
 */
export function isExternalHref(href: string, origenPropio: string = SITE_ORIGIN): boolean {
  const base = new URL(origenPropio);
  let destino: URL;
  try {
    destino = new URL(href.trim(), `${base.origin}/`);
  } catch {
    // Un href que no se puede interpretar se trata como externo para no
    // omitir la protección si se abre en una pestaña nueva.
    return true;
  }
  return destino.origin !== base.origin;
}

/**
 * Devuelve los atributos del enlace:
 * - Si no se abre en una pestaña nueva: ningún atributo.
 * - Si se abre en una pestaña nueva hacia un origen externo:
 *   `target="_blank"` y `rel="noopener noreferrer"` (Req. 26.4).
 * - Si se abre en una pestaña nueva dentro del propio origen:
 *   `target="_blank"` y `rel="noopener"` (conserva el referente para la analítica).
 */
export function externalLinkAttrs(
  href: string,
  abrirEnPestanaNueva: boolean,
  origenPropio: string = SITE_ORIGIN,
): LinkAttrs {
  if (!abrirEnPestanaNueva) {
    return {};
  }
  return isExternalHref(href, origenPropio)
    ? { target: '_blank', rel: 'noopener noreferrer' }
    : { target: '_blank', rel: 'noopener' };
}
