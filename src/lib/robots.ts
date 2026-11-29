/**
 * Contenido de `robots.txt` (Req. 16.4, 16.5).
 *
 * - Producción (`puntocloud.com.co`): permite el rastreo de las páginas
 *   públicas, excluye el endpoint `/api/` e indica la ubicación del sitemap.
 * - Cualquier otro host (vistas previas): `Disallow: /` y sin sitemap, además
 *   del `noindex` que ya llevan las páginas.
 */
import { site } from '../config/site';
import { shouldNoindex } from './seo';

export function buildRobotsTxt(host: string): string {
  if (shouldNoindex({ host })) return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site.url}/sitemap.xml\n`;
}
