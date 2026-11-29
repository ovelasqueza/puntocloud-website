/**
 * Preselección del Formulario_Contacto desde los parámetros de la URL.
 *
 * Los CTA de las Páginas_Comerciales abren `/contacto?interes=<línea>` y la
 * Ficha_Producto abre `/contacto?interes=hardware-pos&producto=<producto>`
 * (Req. 3.4, 4.5, 5.4, 7.5). `readPrefill` lee esos parámetros y devuelve solo
 * los valores válidos para cargarlos en los campos del formulario (Req. 10.10).
 * Un valor inválido se omite en lugar de producir un error: el formulario se
 * muestra sin preselección para ese campo.
 *
 * Reglas:
 * - `interes`: uno de `LEAD_INTERESTS` (se ignoran espacios y mayúsculas).
 * - `producto`: texto seguro de hasta `PRODUCT_PARAM_MAX_LENGTH` caracteres con
 *   letras (incluidas tildes y ñ), dígitos, espacios y `- . , _ / ( ) + # '`.
 *   Acepta tanto un slug (`impresora-termica-80mm`) como el nombre visible del
 *   producto (`Impresora térmica 80 mm`). Los espacios se colapsan y el texto
 *   se normaliza a NFC. Se rechazan etiquetas HTML, caracteres de control y
 *   cualquier otro símbolo.
 * - Si se pasa la lista de productos conocidos (`options.productos`), el
 *   `producto` debe coincidir con el `id` o el `nombre` de uno de ellos (sin
 *   distinguir mayúsculas) y se devuelve su `nombre` canónico.
 *
 * Módulo puro: no depende del DOM; acepta `URLSearchParams` o el texto de la
 * consulta (`location.search`).
 *
 * Requisitos: 10.10
 */

import { LEAD_INTERESTS, type LeadInterest } from './lead-validation';

/** Valores preseleccionados del Formulario_Contacto. */
export interface FormPrefill {
  interes?: LeadInterest;
  producto?: string;
}

/** Producto del catálogo que puede preseleccionarse. */
export interface KnownProduct {
  id: string;
  nombre: string;
}

export interface ReadPrefillOptions {
  /** Lista de productos válidos; si se indica, `producto` debe pertenecer a ella. */
  productos?: readonly KnownProduct[];
}

/** Interfaz mínima de `URLSearchParams` que usa `readPrefill`. */
export interface SearchParamsLike {
  get(name: string): string | null;
}

/** Nombres de los parámetros de consulta. */
export const PREFILL_PARAMS = { interes: 'interes', producto: 'producto' } as const;

/** Longitud máxima aceptada para `producto`, tras normalizar. */
export const PRODUCT_PARAM_MAX_LENGTH = 100;

/** Caracteres permitidos en `producto` (texto ya normalizado). */
const PRODUCT_PATTERN = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N} .,_/()+#'-]*$/u;

function isLeadInterest(value: string): value is LeadInterest {
  return (LEAD_INTERESTS as readonly string[]).includes(value);
}

/** Normaliza un texto: NFC, espacios colapsados y recortados. */
function normalizeText(value: string): string {
  return value.normalize('NFC').replace(/\s+/gu, ' ').trim();
}

/** Clave de comparación sin distinguir mayúsculas. */
function compareKey(value: string): string {
  return normalizeText(value).toLocaleLowerCase('es-CO');
}

function readInteres(raw: string | null): LeadInterest | undefined {
  if (raw === null) return undefined;
  const value = raw.trim().toLowerCase();
  return isLeadInterest(value) ? value : undefined;
}

function readProducto(raw: string | null, productos?: readonly KnownProduct[]): string | undefined {
  if (raw === null) return undefined;
  const value = normalizeText(raw);
  if (value === '' || value.length > PRODUCT_PARAM_MAX_LENGTH || !PRODUCT_PATTERN.test(value)) {
    return undefined;
  }
  if (productos === undefined) return value;

  const key = compareKey(value);
  const match = productos.find((p) => compareKey(p.id) === key || compareKey(p.nombre) === key);
  return match === undefined ? undefined : normalizeText(match.nombre);
}

/**
 * Lee la preselección del Formulario_Contacto desde los parámetros de la URL.
 * Si un parámetro se repite, se usa el primero. Solo incluye las claves con un
 * valor válido.
 */
export function readPrefill(
  searchParams: SearchParamsLike | string,
  options: ReadPrefillOptions = {},
): FormPrefill {
  const params = typeof searchParams === 'string' ? new URLSearchParams(searchParams) : searchParams;

  const prefill: FormPrefill = {};
  const interes = readInteres(params.get(PREFILL_PARAMS.interes));
  const producto = readProducto(params.get(PREFILL_PARAMS.producto), options.productos);
  if (interes !== undefined) prefill.interes = interes;
  if (producto !== undefined) prefill.producto = producto;
  return prefill;
}
