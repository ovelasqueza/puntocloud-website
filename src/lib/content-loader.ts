/**
 * Carga de las content collections con comprobación de integridad (Req. 8.3–8.6).
 *
 * Módulo fino sobre `astro:content`; la lógica vive en `content-integrity.ts`
 * (funciones puras, probadas en Vitest). Las rutas estáticas que usan el
 * catálogo o el blog deben cargar el contenido con `assertContentIntegrity()`
 * en lugar de llamar a `getCollection` directamente: si hay una referencia de
 * combo inexistente o un identificador/URL repetido, lanza
 * `ContentIntegrityError` y la compilación se detiene con la ruta de los
 * archivos y el motivo. Los errores de esquema los detecta antes el propio
 * Astro al cargar las colecciones (Req. 8.3).
 *
 * Devuelve solo los elementos publicados (Req. 8.6); las FAQ no tienen estado.
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import {
  assertNoContentIssues,
  checkContentIntegrity,
  onlyPublished,
} from './content-integrity';

export interface PublishedContent {
  hardware: CollectionEntry<'hardware'>[];
  combos: CollectionEntry<'combos'>[];
  blog: CollectionEntry<'blog'>[];
  faqs: CollectionEntry<'faqs'>[];
}

/** Ruta del archivo de la entrada, o una ruta equivalente si el loader no la informa. */
function archivoDe(collection: string, entry: { id: string; filePath?: string }): string {
  return entry.filePath ?? `src/content/${collection}/${entry.id}`;
}

async function load(): Promise<PublishedContent> {
  const [hardware, combos, blog, faqs] = await Promise.all([
    getCollection('hardware'),
    getCollection('combos'),
    getCollection('blog'),
    getCollection('faqs'),
  ]);

  assertNoContentIssues(
    checkContentIntegrity({
      hardware: hardware.map((e) => ({
        archivo: archivoDe('hardware', e),
        id: e.data.id,
        estado: e.data.estado,
      })),
      combos: combos.map((e) => ({
        archivo: archivoDe('combos', e),
        id: e.data.id,
        estado: e.data.estado,
        productos: e.data.productos,
      })),
      blog: blog.map((e) => ({ archivo: archivoDe('blog', e), slug: e.id })),
    }),
  );

  return {
    hardware: onlyPublished(hardware),
    combos: onlyPublished(combos),
    blog: onlyPublished(blog),
    faqs,
  };
}

let cached: Promise<PublishedContent> | undefined;

/**
 * Carga las colecciones, valida su integridad y devuelve el contenido
 * publicado. En compilación el resultado se reutiliza entre páginas; en
 * desarrollo se recarga en cada llamada para reflejar los cambios.
 *
 * @throws {ContentIntegrityError} si el contenido no es íntegro.
 */
export function assertContentIntegrity(): Promise<PublishedContent> {
  if (import.meta.env.DEV) return load();
  cached ??= load().catch((error: unknown) => {
    cached = undefined;
    throw error;
  });
  return cached;
}
