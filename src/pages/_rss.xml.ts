/**
 * DESACTIVADO mientras el blog esté oculto (features.blog = false): el prefijo "_"
 * hace que Astro no publique este archivo como ruta. Para reactivarlo, renombrarlo a
 * rss.xml.ts (ver src/config/site.ts).
 *
 * Feed RSS de los Articulos publicados (Req. 17.6). Estático: se genera en
 * compilación; los borradores quedan fuera porque `assertContentIntegrity`
 * solo devuelve contenido publicado (Req. 8.6).
 */
import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { site } from '../config/site';
import { assertContentIntegrity } from '../lib/content-loader';
import { buildRssItems } from '../lib/rss';

export async function GET(context: APIContext) {
  const { blog } = await assertContentIntegrity();
  return rss({
    title: `Blog de ${site.nombre}`,
    description:
      'Artículos sobre punto de venta, facturación electrónica, sitios web e inteligencia artificial para comercios en Colombia.',
    site: context.site ?? site.url,
    items: buildRssItems(blog),
    customData: '<language>es-CO</language>',
  });
}
