/**
 * Validación compartida del lead.
 *
 * El Formulario_Contacto (isla de cliente) y el Servicio_Leads (Worker) usan
 * este mismo módulo para convertir los datos del formulario y validarlos, de
 * modo que ambos aceptan o rechazan exactamente igual (Req. 11.1, 11.2;
 * Property 6). No depende de APIs de Node ni del DOM: solo de una interfaz
 * mínima compatible con `FormData` y `URLSearchParams`.
 *
 * Reglas (Req. 10.2, 10.5, 11.1):
 * - `nombre` es obligatorio (no vacío tras recortar espacios).
 * - `interes` es obligatorio y debe ser uno de `LEAD_INTERESTS`.
 * - `autorizacionDatos` debe ser exactamente `true`.
 * - Debe haber al menos un medio de contacto válido entre `email` y `celular`.
 *   El celular se valida con `normalizePhone` (10 dígitos que empiezan por 3,
 *   con o sin `+57`).
 * - Un `email` o `celular` escrito con un valor inválido es un error aunque el
 *   otro sea válido: el Visitante ve el error junto al campo (Req. 10.4) y el
 *   servidor valida todos los campos (Req. 11.1). Un campo vacío no es error
 *   mientras el otro medio de contacto sea válido.
 * - Los campos opcionales (`negocio`, `ciudad`, `producto`, `mensaje`) no tienen
 *   reglas de formato; los vacíos se omiten del lead.
 *
 * `turnstileToken` y `paginaOrigen` se transportan sin validar aquí: el token lo
 * verifica el Servicio_Leads contra Turnstile (HTTP 403, Req. 11.3, 11.4).
 * El saneamiento para la notificación lo aplica el Servicio_Leads después de
 * validar (`sanitizeLeadField`, Req. 11.10).
 *
 * Requisitos: 10.2, 10.4, 10.5, 11.1, 11.2
 */

import { businessLines } from '../config/site';
import { LEAD_INTERESTS, type LeadInterest } from './analytics';
import { normalizePhone } from './phone';

export { LEAD_INTERESTS, type LeadInterest };

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

/** Lead validado y normalizado (modelo del diseño). */
export interface LeadInput {
  nombre: string;
  negocio?: string;
  email?: string;
  /** Celular en formato E.164 (`+573001234567`). */
  celular?: string;
  ciudad?: string;
  interes: LeadInterest;
  producto?: string;
  mensaje?: string;
  /** Siempre `true` en un lead validado. */
  autorizacionDatos: boolean;
  paginaOrigen: string;
  turnstileToken: string;
}

/** Campos del formulario que pueden tener errores, en el orden en que aparecen. */
export const LEAD_FORM_FIELDS = [
  'nombre',
  'negocio',
  'email',
  'celular',
  'ciudad',
  'interes',
  'producto',
  'mensaje',
  'autorizacionDatos',
] as const;
export type LeadField = (typeof LEAD_FORM_FIELDS)[number];

/**
 * Valores del formulario antes de validar, tal como los produce
 * `leadFromFormData`. `validateLead` también acepta objetos arbitrarios (por
 * ejemplo, un cuerpo JSON ya parseado) y trata los tipos inesperados como
 * valores ausentes o inválidos.
 */
export interface LeadFormValues {
  nombre: string;
  negocio: string;
  email: string;
  celular: string;
  ciudad: string;
  interes: string;
  producto: string;
  mensaje: string;
  autorizacionDatos: boolean;
  paginaOrigen: string;
  turnstileToken: string;
}

export interface LeadFieldError {
  campo: LeadField;
  /** Mensaje en español que indica cómo corregir el valor. */
  motivo: string;
}

export type LeadValidationResult =
  | { ok: true; lead: LeadInput }
  | { ok: false; errores: LeadFieldError[] };

/** Interfaz mínima común a `FormData` y `URLSearchParams`. */
export interface FormDataLike {
  get(name: string): unknown;
}

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

/** Nombre del campo oculto que el widget de Turnstile añade al formulario. */
export const TURNSTILE_FIELD = 'cf-turnstile-response';

/** Etiqueta visible de cada interés en el Formulario_Contacto. */
export const LEAD_INTEREST_LABELS: Readonly<Record<LeadInterest, string>> = {
  ...(Object.fromEntries(businessLines.map((l) => [l.id, l.interesEtiqueta])) as Record<
    Exclude<LeadInterest, 'otro'>,
    string
  >),
  otro: 'Otro',
};

/** Mensajes de error en español; describen cómo corregir el valor (Req. 10.4). */
export const LEAD_ERROR_MESSAGES = {
  nombre: 'Escribe tu nombre.',
  interes: `Selecciona qué te interesa: ${LEAD_INTERESTS.map((i) => LEAD_INTEREST_LABELS[i]).join(', ')}.`,
  autorizacionDatos: 'Marca la casilla para autorizar el tratamiento de tus datos personales.',
  emailInvalido: 'Escribe un correo válido, por ejemplo nombre@empresa.com.',
  celularInvalido:
    'Escribe un celular colombiano de 10 dígitos que empiece por 3, por ejemplo 300 123 4567.',
  contactoFaltante: 'Escribe tu correo o tu celular para que podamos contactarte.',
} as const;

/** Longitud máxima de una dirección de correo (RFC 5321). */
const EMAIL_MAX_LENGTH = 254;

/**
 * Correo con parte local y dominio con al menos un punto. La parte local y las
 * etiquetas del dominio siguen la definición de `type="email"` de HTML.
 */
const EMAIL_PATTERN =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/;

/** Valores que un checkbox o un cuerpo serializado usan para "marcado". */
const TRUTHY_CHECKBOX = new Set(['on', 'true', '1', 'si', 'sí']);

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

function isLeadInterest(value: unknown): value is LeadInterest {
  return typeof value === 'string' && (LEAD_INTERESTS as readonly string[]).includes(value);
}

/** Texto recortado, o `''` si el valor no es un texto. */
function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** Texto recortado, o `undefined` si queda vacío. */
function optionalText(value: unknown): string | undefined {
  const t = text(value);
  return t === '' ? undefined : t;
}

/** Valida un correo; devuelve el correo recortado o `null`. */
export function normalizeEmail(input: unknown): string | null {
  const t = text(input);
  if (t === '' || t.length > EMAIL_MAX_LENGTH) return null;
  return EMAIL_PATTERN.test(t) ? t : null;
}

// ---------------------------------------------------------------------------
// Conversión del formulario
// ---------------------------------------------------------------------------

/**
 * Convierte los datos del formulario (`FormData` en el cliente, o el cuerpo
 * `form-urlencoded` / JSON convertido a `URLSearchParams` en el servidor) en
 * `LeadFormValues`. Los valores que no son texto (archivos) se tratan como
 * vacíos. La casilla de autorización está marcada si su valor es `on`, `true`,
 * `1` o `sí`.
 */
export function leadFromFormData(formData: FormDataLike): LeadFormValues {
  const get = (name: string): string => {
    const value = formData.get(name);
    return typeof value === 'string' ? value : '';
  };
  const autorizacion = get('autorizacionDatos').trim().toLowerCase();

  return {
    nombre: get('nombre'),
    negocio: get('negocio'),
    email: get('email'),
    celular: get('celular'),
    ciudad: get('ciudad'),
    interes: get('interes'),
    producto: get('producto'),
    mensaje: get('mensaje'),
    autorizacionDatos: TRUTHY_CHECKBOX.has(autorizacion),
    paginaOrigen: get('paginaOrigen'),
    turnstileToken: get(TURNSTILE_FIELD) || get('turnstileToken'),
  };
}

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

/**
 * Valida y normaliza un lead.
 *
 * Devuelve el lead con los textos recortados, el celular en formato E.164 y los
 * campos opcionales vacíos omitidos; o la lista de errores ordenada según
 * `LEAD_FORM_FIELDS`, para que el primer error corresponda al primer campo
 * inválido del formulario (Req. 10.6).
 */
export function validateLead(input: Partial<LeadFormValues> | Record<string, unknown> | null | undefined): LeadValidationResult {
  const raw: Record<string, unknown> =
    input !== null && typeof input === 'object' ? (input as Record<string, unknown>) : {};

  const errores: LeadFieldError[] = [];

  const nombre = text(raw.nombre);
  if (nombre === '') {
    errores.push({ campo: 'nombre', motivo: LEAD_ERROR_MESSAGES.nombre });
  }

  const emailTexto = text(raw.email);
  const celularTexto = text(raw.celular);
  const email = normalizeEmail(emailTexto);
  const celular = celularTexto === '' ? null : normalizePhone(celularTexto);

  if (emailTexto === '' && celularTexto === '') {
    errores.push({ campo: 'email', motivo: LEAD_ERROR_MESSAGES.contactoFaltante });
    errores.push({ campo: 'celular', motivo: LEAD_ERROR_MESSAGES.contactoFaltante });
  } else {
    if (emailTexto !== '' && email === null) {
      errores.push({ campo: 'email', motivo: LEAD_ERROR_MESSAGES.emailInvalido });
    }
    if (celularTexto !== '' && celular === null) {
      errores.push({ campo: 'celular', motivo: LEAD_ERROR_MESSAGES.celularInvalido });
    }
  }

  const interesTexto = text(raw.interes);
  if (!isLeadInterest(interesTexto)) {
    errores.push({ campo: 'interes', motivo: LEAD_ERROR_MESSAGES.interes });
  }

  if (raw.autorizacionDatos !== true) {
    errores.push({ campo: 'autorizacionDatos', motivo: LEAD_ERROR_MESSAGES.autorizacionDatos });
  }

  if (errores.length > 0 || !isLeadInterest(interesTexto)) {
    return { ok: false, errores };
  }

  const lead: LeadInput = {
    nombre,
    interes: interesTexto,
    autorizacionDatos: true,
    paginaOrigen: text(raw.paginaOrigen),
    turnstileToken: text(raw.turnstileToken),
  };
  const negocio = optionalText(raw.negocio);
  const ciudad = optionalText(raw.ciudad);
  const producto = optionalText(raw.producto);
  const mensaje = optionalText(raw.mensaje);
  if (negocio !== undefined) lead.negocio = negocio;
  if (email !== null) lead.email = email;
  if (celular !== null) lead.celular = celular;
  if (ciudad !== undefined) lead.ciudad = ciudad;
  if (producto !== undefined) lead.producto = producto;
  if (mensaje !== undefined) lead.mensaje = mensaje;

  return { ok: true, lead };
}
