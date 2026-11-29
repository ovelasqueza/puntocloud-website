/**
 * Integridad del contenido (Validador_Contenido, Req. 8.3–8.6).
 *
 * Funciones puras, sin `astro:content`, para poder probarlas en Vitest. La
 * carga de las colecciones y la llamada a estas comprobaciones viven en
 * `src/lib/content-loader.ts` (`assertContentIntegrity()`), que es lo que
 * importan las rutas estáticas.
 *
 * - `formatSchemaError`: ruta del archivo, campo y motivo de un error de
 *   esquema (Req. 8.3). Astro ya detiene la compilación cuando un archivo no
 *   cumple su esquema; esta función da el mismo formato a las validaciones que
 *   se hagan fuera de Astro (pruebas, scripts).
 * - `validateComboReferences`: cada producto de un Combo_POS debe existir entre
 *   los Productos_Hardware (Req. 8.4). Decisión sobre borradores: los
 *   borradores no generan página (Req. 8.6), así que un combo **publicado** que
 *   referencia un producto en **borrador** también es un error, porque su ficha
 *   enlazaría a una página inexistente (Req. 7.2). Un combo en borrador solo
 *   necesita que sus referencias existan (en cualquier estado).
 * - `validateUniqueness`: identificador o URL repetidos dentro de un mismo tipo,
 *   informando ambos archivos (Req. 8.5). Se comprueban todos los archivos,
 *   también los borradores, para que publicar uno no rompa la compilación.
 * - `checkContentIntegrity`: reúne las comprobaciones anteriores. Productos y
 *   combos comparten la ruta `/hardware-pos/<id>`, así que una URL repetida
 *   entre un producto y un combo también se informa (como colección
 *   `hardware-pos`).
 * - `onlyPublished`: excluye los borradores del listado, del sitemap y de la
 *   generación de páginas (Req. 8.6).
 */
import type { EstadoContenido } from '../content/schemas';

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

/** Problema de integridad; cualquier problema detiene la compilación. */
export type ContentIssue =
  | {
      tipo: 'esquema';
      archivo: string;
      /** Ruta del campo (`imagenes[0].alt`) o `(raíz)`. */
      campo: string;
      motivo: string;
    }
  | {
      tipo: 'referencia-inexistente';
      archivo: string;
      combo: string;
      producto: string;
    }
  | {
      tipo: 'referencia-borrador';
      archivo: string;
      combo: string;
      producto: string;
      archivoProducto: string;
    }
  | {
      tipo: 'id-duplicado' | 'url-duplicada';
      coleccion: string;
      valor: string;
      /** Archivo que declaró el valor primero y archivo que lo repite. */
      archivos: [string, string];
    };

/** Forma mínima de un error de Zod (o compatible). */
export interface SchemaErrorLike {
  issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }>;
}

/** Elemento con identificador y/o URL para la comprobación de unicidad. */
export interface UniqueRecord {
  archivo: string;
  id?: string;
  url?: string;
}

/** Producto_Hardware tal como lo necesitan las comprobaciones. */
export interface HardwareRef {
  archivo: string;
  id: string;
  estado: EstadoContenido;
}

/** Combo_POS tal como lo necesitan las comprobaciones. */
export interface ComboRef {
  archivo: string;
  id: string;
  estado: EstadoContenido;
  productos: readonly string[];
}

/** Articulo; su URL deriva del slug de la entrada (`/blog/<slug>`). */
export interface ArticleRef {
  archivo: string;
  slug: string;
}

export interface ContentIntegrityInput {
  hardware: readonly HardwareRef[];
  combos: readonly ComboRef[];
  blog?: readonly ArticleRef[];
}

/** Error que detiene la compilación con la lista de problemas. */
export class ContentIntegrityError extends Error {
  readonly problemas: readonly ContentIssue[];

  constructor(problemas: readonly ContentIssue[]) {
    super(
      'Contenido inválido:\n' + problemas.map((p) => `  - ${describeContentIssue(p)}`).join('\n'),
    );
    this.name = 'ContentIntegrityError';
    this.problemas = problemas;
  }
}

// ---------------------------------------------------------------------------
// Rutas públicas del contenido
// ---------------------------------------------------------------------------

/** Ruta de la Ficha_Producto de un producto o combo (política sin barra final). */
export function productPath(id: string): string {
  return `/hardware-pos/${id}`;
}

/** Ruta de un Articulo. */
export function articlePath(slug: string): string {
  return `/blog/${slug}`;
}

// ---------------------------------------------------------------------------
// Errores de esquema
// ---------------------------------------------------------------------------

/** Convierte la ruta de un campo de Zod en texto: `['imagenes', 0, 'alt']` → `imagenes[0].alt`. */
export function formatFieldPath(path: ReadonlyArray<PropertyKey>): string {
  if (path.length === 0) return '(raíz)';
  return path.reduce<string>((acc, key) => {
    if (typeof key === 'number') return `${acc}[${key}]`;
    const name = typeof key === 'symbol' ? (key.description ?? 'symbol') : key;
    return acc === '' ? name : `${acc}.${name}`;
  }, '');
}

/** Problemas de esquema de un archivo, uno por incidencia de Zod. */
export function schemaIssues(archivo: string, error: SchemaErrorLike): ContentIssue[] {
  return error.issues.map((issue) => ({
    tipo: 'esquema' as const,
    archivo,
    campo: formatFieldPath(issue.path),
    motivo: issue.message,
  }));
}

/** Mensaje con la ruta del archivo, el campo inválido y el motivo de cada incidencia (Req. 8.3). */
export function formatSchemaError(archivo: string, error: SchemaErrorLike): string {
  return schemaIssues(archivo, error)
    .map((issue) => describeContentIssue(issue))
    .join('\n');
}

// ---------------------------------------------------------------------------
// Referencias de combos
// ---------------------------------------------------------------------------

/**
 * Comprueba que cada producto de cada combo exista (Req. 8.4) y que los combos
 * publicados solo referencien productos publicados.
 */
export function validateComboReferences(
  combos: readonly ComboRef[],
  hardware: readonly HardwareRef[],
): ContentIssue[] {
  const porId = new Map<string, HardwareRef>();
  for (const producto of hardware) {
    if (!porId.has(producto.id)) porId.set(producto.id, producto);
  }

  const problemas: ContentIssue[] = [];
  for (const combo of combos) {
    for (const productoId of combo.productos) {
      const producto = porId.get(productoId);
      if (!producto) {
        problemas.push({
          tipo: 'referencia-inexistente',
          archivo: combo.archivo,
          combo: combo.id,
          producto: productoId,
        });
      } else if (combo.estado === 'publicado' && producto.estado !== 'publicado') {
        problemas.push({
          tipo: 'referencia-borrador',
          archivo: combo.archivo,
          combo: combo.id,
          producto: productoId,
          archivoProducto: producto.archivo,
        });
      }
    }
  }
  return problemas;
}

// ---------------------------------------------------------------------------
// Unicidad
// ---------------------------------------------------------------------------

/** URL comparable: minúsculas y sin barra final (salvo la raíz). */
function normalizeUrl(url: string): string {
  const lower = url.trim().toLowerCase();
  return lower.length > 1 ? lower.replace(/\/+$/, '') || '/' : lower;
}

function duplicates(
  coleccion: string,
  tipo: 'id-duplicado' | 'url-duplicada',
  values: ReadonlyArray<{ archivo: string; valor: string; clave: string }>,
): ContentIssue[] {
  const primero = new Map<string, string>();
  const problemas: ContentIssue[] = [];
  for (const { archivo, valor, clave } of values) {
    const previo = primero.get(clave);
    if (previo === undefined) {
      primero.set(clave, archivo);
    } else {
      problemas.push({ tipo, coleccion, valor, archivos: [previo, archivo] });
    }
  }
  return problemas;
}

/**
 * Identificadores o URL repetidos dentro de una colección; cada problema
 * informa el archivo que declaró el valor primero y el que lo repite (Req. 8.5).
 */
export function validateUniqueness(
  coleccion: string,
  records: readonly UniqueRecord[],
): ContentIssue[] {
  const ids = records.flatMap((r) =>
    r.id === undefined ? [] : [{ archivo: r.archivo, valor: r.id, clave: r.id.trim() }],
  );
  const urls = records.flatMap((r) =>
    r.url === undefined ? [] : [{ archivo: r.archivo, valor: r.url, clave: normalizeUrl(r.url) }],
  );
  return [
    ...duplicates(coleccion, 'id-duplicado', ids),
    ...duplicates(coleccion, 'url-duplicada', urls),
  ];
}

// ---------------------------------------------------------------------------
// Comprobación conjunta
// ---------------------------------------------------------------------------

/** Todas las comprobaciones de integridad; una lista vacía significa contenido válido. */
export function checkContentIntegrity(input: ContentIntegrityInput): ContentIssue[] {
  const hardware = input.hardware.map((h) => ({ ...h, url: productPath(h.id) }));
  const combos = input.combos.map((c) => ({ ...c, url: productPath(c.id) }));

  // Productos y combos comparten `/hardware-pos/<id>`: solo se informan aquí las
  // colisiones entre tipos, porque las de un mismo tipo ya salen arriba.
  const urlsHardware = new Map(hardware.map((h) => [normalizeUrl(h.url), h.archivo]));
  const cruzadas: ContentIssue[] = [];
  const vistas = new Set<string>();
  for (const combo of combos) {
    const clave = normalizeUrl(combo.url);
    const archivoProducto = urlsHardware.get(clave);
    if (archivoProducto !== undefined && !vistas.has(clave)) {
      vistas.add(clave);
      cruzadas.push({
        tipo: 'url-duplicada',
        coleccion: 'hardware-pos',
        valor: combo.url,
        archivos: [archivoProducto, combo.archivo],
      });
    }
  }

  const blog = (input.blog ?? []).map((a) => ({ archivo: a.archivo, url: articlePath(a.slug) }));

  return [
    ...validateUniqueness('hardware', hardware),
    ...validateUniqueness('combos', combos),
    ...cruzadas,
    ...validateUniqueness('blog', blog),
    ...validateComboReferences(input.combos, input.hardware),
  ];
}

/** Lanza `ContentIntegrityError` si hay problemas; así se detiene la compilación. */
export function assertNoContentIssues(problemas: readonly ContentIssue[]): void {
  if (problemas.length > 0) throw new ContentIntegrityError(problemas);
}

// ---------------------------------------------------------------------------
// Borradores
// ---------------------------------------------------------------------------

/** Elemento con estado: plano o entrada de colección de Astro (`entry.data`). */
export type Publishable = { estado: EstadoContenido } | { data: { estado: EstadoContenido } };

function estadoOf(item: Publishable): EstadoContenido {
  return 'data' in item ? item.data.estado : item.estado;
}

/** Excluye los borradores sin modificar la lista original (Req. 8.6). */
export function onlyPublished<T extends Publishable>(items: readonly T[]): T[] {
  return items.filter((item) => estadoOf(item) === 'publicado');
}

// ---------------------------------------------------------------------------
// Mensajes
// ---------------------------------------------------------------------------

/** Texto en español de un problema, con la ruta del archivo y el motivo. */
export function describeContentIssue(issue: ContentIssue): string {
  switch (issue.tipo) {
    case 'esquema':
      return `${issue.archivo}: campo "${issue.campo}": ${issue.motivo}`;
    case 'referencia-inexistente':
      return `${issue.archivo}: el combo "${issue.combo}" referencia el producto "${issue.producto}", que no existe.`;
    case 'referencia-borrador':
      return `${issue.archivo}: el combo publicado "${issue.combo}" referencia el producto "${issue.producto}" (${issue.archivoProducto}), que está en borrador.`;
    case 'id-duplicado':
      return `${issue.coleccion}: el identificador "${issue.valor}" se repite en ${issue.archivos[0]} y ${issue.archivos[1]}.`;
    case 'url-duplicada':
      return `${issue.coleccion}: la URL "${issue.valor}" se repite en ${issue.archivos[0]} y ${issue.archivos[1]}.`;
  }
}
