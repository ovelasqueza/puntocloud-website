/**
 * Integración de Astro que valida el HTML generado y detiene la compilación
 * (lanza) si hay metadatos faltantes o duplicados, h1 incorrecto, canónica
 * inconsistente o URL con forma inválida. La lógica vive en
 * `src/lib/html-checks.ts`.
 *
 * Requirements: 14.7, 14.8, 14.9, 14.10, 25.6
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import { checkHtmlPages, routeFromHtmlFile, type HtmlPage } from '../lib/html-checks.ts';
import { STATIC_PAGES } from '../lib/site-pages.ts';

function listHtml(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listHtml(full));
    else if (entry.name.endsWith('.html')) out.push(full);
  }
  return out;
}

export function buildChecks(): AstroIntegration {
  return {
    name: 'puntocloud-build-checks',
    hooks: {
      'astro:build:done': ({ dir }) => {
        const root = fileURLToPath(dir);
        const pages: HtmlPage[] = listHtml(root).map((file) => ({
          ruta: routeFromHtmlFile(relative(root, file)),
          html: readFileSync(file, 'utf8'),
        }));
        const excluded = STATIC_PAGES.filter((p) => p.noindex).map((p) => p.path);
        const problems = checkHtmlPages(pages, { excludeFromUniqueness: excluded });
        if (problems.length > 0) {
          throw new Error(
            `Validación de compilación fallida (${problems.length}):\n` +
              problems.map((p) => `  - ${p}`).join('\n'),
          );
        }
      },
    },
  };
}
