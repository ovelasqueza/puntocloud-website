/**
 * Plugin hast para el procesador Markdown de Astro 7 (Sätteri): los enlaces
 * externos del contenido se abren en una pestaña nueva con
 * `rel="noopener noreferrer"`. La regla vive en `src/lib/links.ts`
 * (`isExternalHref`, `externalLinkAttrs`).
 *
 * Astro 7 ya no incluye `unified`, por lo que un plugin rehype clásico no
 * funcionaría sin añadir `@astrojs/markdown-remark`. El plugin usa el formato
 * de plugins hast de Sätteri, sin dependencias y con tipos mínimos.
 *
 * Requisitos: 26.4
 */

import { externalLinkAttrs, isExternalHref } from '../lib/links';

/** Solo los destinos web (http, https o protocol-relative) se abren en pestaña nueva. */
function isWebHref(href: string): boolean {
  return /^(https?:)?\/\//i.test(href.trim());
}

function tokens(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap((v) => String(v).split(/\s+/)).filter(Boolean);
  if (typeof value === 'string') return value.split(/\s+/).filter(Boolean);
  return [];
}

export interface LinkProperties {
  target: '_blank';
  rel: string[];
}

/**
 * Calcula `target` y `rel` de un `<a>` a partir de sus propiedades hast, o
 * `null` si no hay que cambiar nada. Fusiona el `rel` existente sin duplicar.
 */
export function externalLinkProperties(
  properties: Record<string, unknown> | undefined,
  origenPropio?: string,
): LinkProperties | null {
  const href = properties?.href;
  if (typeof href !== 'string') return null;

  const yaNueva = typeof properties?.target === 'string' && properties.target.toLowerCase() === '_blank';
  const abrirEnNueva = yaNueva || (isWebHref(href) && isExternalHref(href, origenPropio));
  if (!abrirEnNueva) return null;

  const attrs = externalLinkAttrs(href, true, origenPropio);
  const rel = tokens(properties?.rel);
  for (const token of tokens(attrs.rel)) {
    if (!rel.includes(token)) rel.push(token);
  }
  return { target: '_blank', rel };
}

/** Subconjunto mínimo del nodo y del contexto de Sätteri que usa el plugin. */
interface ElementLike {
  properties?: Record<string, unknown>;
}
interface ContextLike {
  setProperty(node: never, key: string, value: unknown): void;
}

export interface ExternalLinksOptions {
  /** Origen propio; por defecto el del sitio. */
  origenPropio?: string;
}

/** Plugin hast de Sätteri (`satteri({ hastPlugins: [...] })`). */
export function externalLinksPlugin(options: ExternalLinksOptions = {}) {
  return {
    name: 'external-links',
    element: {
      filter: ['a'],
      visit(node: ElementLike, ctx: ContextLike) {
        const result = externalLinkProperties(node.properties, options.origenPropio);
        if (!result) return;
        ctx.setProperty(node as never, 'target', result.target);
        ctx.setProperty(node as never, 'rel', result.rel);
      },
    },
  };
}

export default externalLinksPlugin;
