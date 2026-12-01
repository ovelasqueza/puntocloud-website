// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import { satteri } from '@astrojs/markdown-satteri';
import { buildChecks } from './src/integrations/build-checks.ts';
import { externalLinksPlugin } from './src/integrations/rehype-external-links.ts';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // Dominio de producción: base de las URL canónicas, del sitemap y del RSS.
  site: 'https://puntocloud.com.co',

  // Todas las páginas se prerenderizan en compilación. Solo las rutas con
  // `export const prerender = false` (POST /api/leads) se ejecutan en el Worker.
  output: 'static',

  // Política de barra final explícita y única en todo el sitio: sin barra final
  // (`/software-pos`, `/hardware-pos/combos`). `build.format: 'file'` genera
  // `software-pos.html`, que Cloudflare Static Assets sirve en `/software-pos`.
  trailingSlash: 'never',
  build: {
    format: 'file',
    // Hoja de estilos en línea en cada página: el CSS (≈20 KB) ya no es una
    // petición bloqueante aparte, y el HTML llega con sus estilos en una sola respuesta.
    inlineStylesheets: 'always',
  },

  // Validación del HTML generado: metadatos, h1, canónica y forma de las URL.
  integrations: [buildChecks()],

  adapter: cloudflare({
    // Las imágenes se optimizan en compilación; el sitio no usa transformación
    // de imágenes en tiempo de ejecución.
    imageService: 'compile',
  }),

  // El sitio no usa la API de sesiones; evita aprovisionar el KV `SESSION`.
  session: false,

  markdown: {
    // Enlaces externos del contenido: target="_blank" + rel="noopener noreferrer".
    processor: satteri({ hastPlugins: [externalLinksPlugin()] }),
  },

  vite: {
    plugins: [tailwindcss()],
  },
});
