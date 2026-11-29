/**
 * Ayudas puras de la Ficha_Producto (`src/pages/hardware-pos/[slug].astro`).
 *
 * El esquema de contenido no tiene un campo de descripción corta, así que el
 * título y la meta descripción de cada ficha se derivan del nombre y del
 * cuerpo del archivo de contenido, siempre dentro de los límites del
 * Generador_Metadatos (título 30–60, descripción 70–160 caracteres; Req.
 * 14.1, 14.2).
 *
 * Requisitos: 7.1, 7.5, 9.1, 14.1, 14.2
 */
import { site } from '../config/site';
import { DESCRIPTION_MAX, DESCRIPTION_MIN, TITLE_MAX, TITLE_MIN } from './seo';
import { formatCOP } from './price';

const ELLIPSIS = '…';

/** Longitud en puntos de código Unicode (igual que el Generador_Metadatos). */
function len(text: string): number {
  return Array.from(text).length;
}

/** Recorta a `max` caracteres en un límite de palabra y añade «…». */
function truncate(text: string, max: number): string {
  if (len(text) <= max) return text;
  const chars = Array.from(text).slice(0, max - 1);
  const joined = chars.join('');
  const lastSpace = joined.lastIndexOf(' ');
  const cut = lastSpace > max * 0.5 ? joined.slice(0, lastSpace) : joined;
  return cut.replace(/[\s.,;:!?¿¡-]+$/u, '') + ELLIPSIS;
}

// ---------------------------------------------------------------------------
// Texto del cuerpo Markdown
// ---------------------------------------------------------------------------

/** Texto plano de un fragmento Markdown: sin énfasis, enlaces ni código. */
function stripMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~>#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Primer párrafo del cuerpo Markdown como texto plano (sin comentarios HTML,
 * encabezados ni énfasis). Devuelve `''` si no hay texto.
 */
export function firstParagraph(markdown: string | undefined): string {
  if (!markdown) return '';
  const sinComentarios = markdown.replace(/<!--[\s\S]*?-->/g, '');
  for (const block of sinComentarios.split(/\n\s*\n/)) {
    const trimmed = block.trim();
    if (trimmed === '' || /^(#{1,6}\s|[-*+]\s|\d+\.\s|\||```)/.test(trimmed)) continue;
    const plain = stripMarkdown(trimmed);
    if (plain !== '') return plain;
  }
  return '';
}

/** Primera oración de un texto plano (hasta el primer `.`, `!` o `?` seguido de espacio). */
export function firstSentence(text: string): string {
  const match = /^.*?[.!?](?=\s|$)/u.exec(text.trim());
  return (match ? match[0] : text).trim();
}

// ---------------------------------------------------------------------------
// Metadatos
// ---------------------------------------------------------------------------

/**
 * Título de la ficha: `<nombre> | PuntoCloud`, de 30 a 60 caracteres. Un
 * nombre largo se recorta con «…»; uno corto se completa con la línea de
 * negocio.
 */
export function productPageTitle(nombre: string, marca: string = site.nombre): string {
  const name = nombre.replace(/\s+/g, ' ').trim();
  let title = `${name} | ${marca}`;
  if (len(title) < TITLE_MIN) title = `${name} | Equipos POS | ${marca}`;
  if (len(title) > TITLE_MAX) {
    const suffix = ` | ${marca}`;
    title = truncate(name, TITLE_MAX - len(suffix)) + suffix;
  }
  return title;
}

export interface ProductDescriptionInput {
  nombre: string;
  /** Cuerpo Markdown del archivo de contenido. */
  cuerpo?: string;
  precio: number;
  ivaIncluido: boolean;
}

/** Texto de respaldo con el nombre y el precio, que es único por producto. */
function fallbackSentence({ nombre, precio, ivaIncluido }: ProductDescriptionInput): string {
  const iva = ivaIncluido ? 'IVA incluido' : 'más IVA';
  return `${nombre.trim()} en Colombia: ${formatCOP(precio)} (${iva}). Cotiza con ${site.nombre} por WhatsApp.`;
}

/**
 * Meta descripción de 70 a 160 caracteres. Usa la primera oración del cuerpo;
 * si es muy larga la recorta, y si es muy corta la completa con el precio y la
 * invitación a cotizar. Sin cuerpo usa un texto de respaldo con el nombre y
 * el precio.
 */
export function productMetaDescription(input: ProductDescriptionInput): string {
  const base = firstSentence(firstParagraph(input.cuerpo));
  let text = base;

  if (text === '') {
    text = fallbackSentence(input);
  } else if (len(text) < DESCRIPTION_MIN) {
    const iva = input.ivaIncluido ? 'IVA incluido' : 'más IVA';
    text = `${text} ${formatCOP(input.precio)} (${iva}). Cotiza con ${site.nombre}.`;
  }

  if (len(text) < DESCRIPTION_MIN) text = `${text} Equipos con soporte en Colombia.`;
  if (len(text) < DESCRIPTION_MIN) text = `${text} Cotiza por WhatsApp o formulario.`;

  return truncate(text, DESCRIPTION_MAX);
}

// ---------------------------------------------------------------------------
// Enlaces de la ficha
// ---------------------------------------------------------------------------

/**
 * Enlace del CTA "Solicitar cotización": Formulario_Contacto con el interés
 * "Hardware POS" y el nombre del producto preseleccionados (Req. 7.5, 10.10).
 * `#formulario` lleva el foco visual al formulario (id por defecto de
 * `ContactForm`).
 */
export function quoteFormHref(nombre: string): string {
  const params = new URLSearchParams({ interes: 'hardware-pos', producto: nombre.trim() });
  return `/contacto?${params.toString()}#formulario`;
}

/** Texto visible de la disponibilidad. */
export const AVAILABILITY_LABEL = {
  disponible: 'Disponible',
  agotado: 'Agotado',
  'bajo-pedido': 'Bajo pedido',
} as const;
