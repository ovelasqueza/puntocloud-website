/**
 * Esquemas Zod de las content collections (Validador_Contenido, Req. 8.2).
 *
 * Este módulo no importa `astro:content`, así que se puede usar en pruebas de
 * Vitest sin el runtime de Astro. `src/content.config.ts` lo registra en las
 * colecciones.
 *
 * Imágenes: cada esquema se construye con una fábrica que recibe el helper de
 * la fuente de la imagen. En `content.config.ts` se le pasa el helper `image()`
 * de Astro (rutas locales relativas al archivo de contenido, validadas y
 * optimizadas en compilación). Fuera de Astro se usa por defecto un esquema de
 * texto no vacío, que conserva el resto de reglas (texto alternativo
 * obligatorio, al menos una imagen, etc.).
 */
import { z } from 'astro/zod';
import type { Disponibilidad } from '../lib/structured-data';

// ---------------------------------------------------------------------------
// Valores enumerados
// ---------------------------------------------------------------------------

/** Categorías de Producto_Hardware. Ampliar aquí si se agregan nuevas. */
export const HARDWARE_CATEGORIAS = [
  'impresora',
  'lector',
  'cajon',
  'terminal',
  'bascula',
  'accesorio',
] as const;
export type HardwareCategoria = (typeof HARDWARE_CATEGORIAS)[number];

/** Debe coincidir con `Disponibilidad` de `src/lib/structured-data.ts` (lo comprueba `satisfies`). */
export const DISPONIBILIDADES = [
  'disponible',
  'agotado',
  'bajo-pedido',
] as const satisfies readonly Disponibilidad[];
export type DisponibilidadContenido = (typeof DISPONIBILIDADES)[number];

/** Solo el contenido `publicado` se lista, se incluye en el sitemap y se compila (Req. 8.6). */
export const ESTADOS = ['publicado', 'borrador'] as const;
export type EstadoContenido = (typeof ESTADOS)[number];

// ---------------------------------------------------------------------------
// Piezas compartidas
// ---------------------------------------------------------------------------

/** Fábrica del esquema de la fuente de una imagen (`image` de Astro o equivalente). */
export type ImageSrcFactory<S extends z.ZodType = z.ZodType> = () => S;

/** Fuente de imagen por defecto fuera de Astro: ruta o URL como texto no vacío. */
export const defaultImageSrc = (): z.ZodString =>
  z.string().trim().min(1, 'La imagen debe indicar una ruta (src) no vacía.');

const textoObligatorio = (campo: string) =>
  z.string().trim().min(1, `El campo "${campo}" es obligatorio y no puede estar vacío.`);

/** Imagen con texto alternativo obligatorio (Req. 8.2, 23.5). */
export function createImagenSchema<S extends z.ZodType>(image: ImageSrcFactory<S>) {
  return z.object({
    src: image(),
    alt: z
      .string()
      .trim()
      .min(1, 'Cada imagen debe tener un texto alternativo (alt) descriptivo.'),
  });
}

/** Precio en COP: entero mayor que cero (Req. 8.2). */
export const precioSchema = z
  .number({ error: 'El precio debe ser un número entero en pesos colombianos.' })
  .int('El precio debe ser un número entero, sin decimales.')
  .positive('El precio debe ser mayor que cero.');

const disponibilidadSchema = z.enum(DISPONIBILIDADES, {
  error: `La disponibilidad debe ser una de: ${DISPONIBILIDADES.join(', ')}.`,
});

const estadoSchema = z.enum(ESTADOS, {
  error: `El estado debe ser uno de: ${ESTADOS.join(', ')}.`,
});

const imagenesSchema = <S extends z.ZodType>(image: ImageSrcFactory<S>) =>
  z.array(createImagenSchema(image)).min(1, 'Debe incluir al menos una imagen.');

// ---------------------------------------------------------------------------
// Esquemas por colección
// ---------------------------------------------------------------------------

/** Producto_Hardware. */
export function createHardwareSchema<S extends z.ZodType = z.ZodString>(
  image: ImageSrcFactory<S> = defaultImageSrc as unknown as ImageSrcFactory<S>,
) {
  return z.object({
    id: textoObligatorio('id'),
    nombre: textoObligatorio('nombre'),
    categoria: z.enum(HARDWARE_CATEGORIAS, {
      error: `La categoría debe ser una de: ${HARDWARE_CATEGORIAS.join(', ')}.`,
    }),
    precio: precioSchema,
    ivaIncluido: z.boolean().default(false),
    imagenes: imagenesSchema(image),
    especificaciones: z.array(
      z.object({ clave: textoObligatorio('clave'), valor: textoObligatorio('valor') }),
    ),
    disponibilidad: disponibilidadSchema,
    estado: estadoSchema,
    sku: z.string().trim().min(1).optional(),
    marca: z.string().trim().min(1).optional(),
  });
}

/** Combo_POS: dos o más Productos_Hardware (referencias a `hardware.id`). */
export function createComboSchema<S extends z.ZodType = z.ZodString>(
  image: ImageSrcFactory<S> = defaultImageSrc as unknown as ImageSrcFactory<S>,
) {
  return z.object({
    id: textoObligatorio('id'),
    nombre: textoObligatorio('nombre'),
    categoria: textoObligatorio('categoria'),
    precio: precioSchema,
    ivaIncluido: z.boolean().default(false),
    imagenes: imagenesSchema(image),
    productos: z
      .array(
        z
          .string()
          .trim()
          .min(1, 'Cada producto del combo debe ser un identificador de hardware no vacío.'),
      )
      .min(2, 'Un combo debe incluir al menos dos productos de hardware.'),
    /** Referencia a `PlanPOS.id` de `src/config/site.ts`. */
    planSoftwareIncluido: z.string().trim().min(1).optional(),
    disponibilidad: disponibilidadSchema,
    estado: estadoSchema,
  });
}

/** Articulo del blog. Las fechas aceptan `Date` (YAML) o texto ISO. */
export function createBlogSchema<S extends z.ZodType = z.ZodString>(
  image: ImageSrcFactory<S> = defaultImageSrc as unknown as ImageSrcFactory<S>,
) {
  return z.object({
    titulo: textoObligatorio('titulo'),
    extracto: textoObligatorio('extracto'),
    imagen: createImagenSchema(image),
    categoria: textoObligatorio('categoria'),
    autor: textoObligatorio('autor'),
    fechaPublicacion: z.coerce.date({ error: 'fechaPublicacion debe ser una fecha válida.' }),
    fechaModificacion: z.coerce
      .date({ error: 'fechaModificacion debe ser una fecha válida.' })
      .optional(),
    estado: estadoSchema,
  });
}

/** Pregunta frecuente. `pagina` es la ruta donde se muestra (p. ej. `/`, `/software-pos`). */
export const faqSchema = z.object({
  pregunta: textoObligatorio('pregunta'),
  respuesta: textoObligatorio('respuesta'),
  pagina: textoObligatorio('pagina'),
});

// ---------------------------------------------------------------------------
// Instancias por defecto (fuera de Astro) y tipos
// ---------------------------------------------------------------------------

export const hardwareSchema = createHardwareSchema();
export const comboSchema = createComboSchema();
export const blogSchema = createBlogSchema();

export type HardwareData = z.infer<typeof hardwareSchema>;
export type ComboData = z.infer<typeof comboSchema>;
export type BlogData = z.infer<typeof blogSchema>;
export type FaqData = z.infer<typeof faqSchema>;
