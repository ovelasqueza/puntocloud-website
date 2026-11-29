/**
 * Registro de las content collections (content layer de Astro con `glob`).
 *
 * Los esquemas viven en `src/content/schemas.ts` para poder probarlos sin
 * Astro; aquí se les pasa el helper `image()` para que las imágenes locales se
 * validen y optimicen en compilación. Un archivo que no cumple su esquema
 * detiene la compilación (Req. 8.3).
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import {
  createBlogSchema,
  createComboSchema,
  createHardwareSchema,
  faqSchema,
} from './content/schemas';

const hardware = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/hardware' }),
  schema: ({ image }) => createHardwareSchema(image),
});

const combos = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/combos' }),
  schema: ({ image }) => createComboSchema(image),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: ({ image }) => createBlogSchema(image),
});

const faqs = defineCollection({
  loader: glob({ pattern: '**/*.{json,yaml,yml,md}', base: './src/content/faqs' }),
  schema: faqSchema,
});

export const collections = { hardware, combos, blog, faqs };
