/**
 * Lógica pura del Formulario_Contacto (isla `src/scripts/contact-form.ts`).
 *
 * Sin DOM ni red, para poder probarla en Node:
 * - Etiquetas visibles de los campos (fuente única para el componente y los
 *   resúmenes de error).
 * - Errores por campo a partir de `validateLead` (las mismas reglas que el
 *   Servicio_Leads, Req. 11.1).
 * - Clasificación de la respuesta de `/api/leads` según el contrato del diseño
 *   (200/400/403/429/502) y mensajes en español para cada resultado.
 * - Lectura del estado que deja la redirección del envío sin JavaScript
 *   (`/contacto?estado=<estado>&campos=<campo,campo>#formulario`).
 *
 * Requisitos: 10.4, 10.6, 10.8, 10.9, 10.11
 */

import {
  LEAD_FORM_FIELDS,
  validateLead,
  type LeadField,
  type LeadFieldError,
  type LeadFormValues,
} from './lead-validation';

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------

/** Tiempo máximo de espera de la respuesta del Servicio_Leads (Req. 10.9). */
export const SUBMIT_TIMEOUT_MS = 15_000;

/** Tiempo estimado de respuesta del equipo comercial (Req. 10.8). */
export const LEAD_RESPONSE_ETA = 'en menos de un día hábil';

/** Longitud máxima aceptada para un `etaMensaje` enviado por el servidor. */
const ETA_MAX_LENGTH = 120;

/** Etiqueta visible de cada campo del Formulario_Contacto. */
export const LEAD_FIELD_LABELS: Readonly<Record<LeadField, string>> = {
  nombre: 'Nombre',
  negocio: 'Nombre del negocio',
  email: 'Correo electrónico',
  celular: 'Celular',
  ciudad: 'Ciudad',
  interes: '¿Qué te interesa?',
  producto: 'Producto de interés',
  mensaje: 'Mensaje',
  autorizacionDatos: 'Autorización de tratamiento de datos',
};

/** Parámetros de la URL que deja la redirección del envío sin JavaScript. */
export const STATUS_PARAMS = { estado: 'estado', campos: 'campos' } as const;

// ---------------------------------------------------------------------------
// Errores por campo
// ---------------------------------------------------------------------------

function isLeadField(value: unknown): value is LeadField {
  return typeof value === 'string' && (LEAD_FORM_FIELDS as readonly string[]).includes(value);
}

/**
 * Primer motivo de error de cada campo, en el orden de `LEAD_FORM_FIELDS`
 * (el orden del formulario).
 */
export function fieldErrorMap(errores: readonly LeadFieldError[]): Map<LeadField, string> {
  const map = new Map<LeadField, string>();
  for (const campo of LEAD_FORM_FIELDS) {
    const error = errores.find((e) => e.campo === campo);
    if (error) map.set(campo, error.motivo);
  }
  return map;
}

/**
 * Errores por campo de los valores actuales del formulario, con las reglas
 * compartidas de `validateLead`. Un mapa vacío significa que el lead es válido.
 */
export function clientFieldErrors(values: LeadFormValues): Map<LeadField, string> {
  const result = validateLead(values);
  return result.ok ? new Map() : fieldErrorMap(result.errores);
}

// ---------------------------------------------------------------------------
// Respuesta del Servicio_Leads
// ---------------------------------------------------------------------------

/** Resultado de un envío del Formulario_Contacto. */
export type SubmitOutcome =
  /** 200: lead recibido. */
  | { tipo: 'exito'; eta: string }
  /** 400: campos inválidos según el servidor. */
  | { tipo: 'invalido'; errores: LeadFieldError[] }
  /** 403: verificación antispam fallida o ausente. */
  | { tipo: 'bloqueado' }
  /** 429: demasiados envíos desde la misma IP. */
  | { tipo: 'limite'; reintentarEnSegundos?: number }
  /** 502 u otra respuesta inesperada del servidor. */
  | { tipo: 'fallo' }
  /** Sin respuesta en `SUBMIT_TIMEOUT_MS`. */
  | { tipo: 'tiempo' }
  /** Error de red (sin conexión, petición bloqueada). */
  | { tipo: 'red' };

/** Errores válidos de un cuerpo 400 (`{ ok: false, errores: [{ campo, motivo }] }`). */
function parseErrores(body: unknown): LeadFieldError[] {
  if (body === null || typeof body !== 'object') return [];
  const errores = (body as { errores?: unknown }).errores;
  if (!Array.isArray(errores)) return [];
  const validos: LeadFieldError[] = [];
  for (const item of errores) {
    if (item === null || typeof item !== 'object') continue;
    const { campo, motivo } = item as { campo?: unknown; motivo?: unknown };
    if (isLeadField(campo) && typeof motivo === 'string' && motivo.trim() !== '') {
      validos.push({ campo, motivo: motivo.trim() });
    }
  }
  return validos;
}

/** Segundos de `Retry-After` (solo la forma numérica), o `undefined`. */
export function parseRetryAfter(value: string | null | undefined): number | undefined {
  if (typeof value !== 'string' || !/^\d{1,6}$/.test(value.trim())) return undefined;
  const seconds = Number(value.trim());
  return seconds > 0 ? seconds : undefined;
}

/**
 * Clasifica la respuesta de `/api/leads` (modo JSON) según el contrato:
 * 200 `{ ok: true }`, 400 con `errores`, 403, 429 (con `Retry-After`) y 502.
 * Cualquier otra respuesta se trata como `fallo`.
 */
export function classifyLeadResponse(
  status: number,
  body: unknown,
  retryAfter?: string | null,
): SubmitOutcome {
  if (status >= 200 && status < 300) {
    const ok = body !== null && typeof body === 'object' && (body as { ok?: unknown }).ok === true;
    if (!ok) return { tipo: 'fallo' };
    const eta = (body as { etaMensaje?: unknown }).etaMensaje;
    const etaValida = typeof eta === 'string' && eta.trim() !== '' && eta.trim().length <= ETA_MAX_LENGTH;
    return { tipo: 'exito', eta: etaValida ? eta.trim() : LEAD_RESPONSE_ETA };
  }
  switch (status) {
    case 400:
      return { tipo: 'invalido', errores: parseErrores(body) };
    case 403:
      return { tipo: 'bloqueado' };
    case 429: {
      const segundos = parseRetryAfter(retryAfter);
      return segundos === undefined ? { tipo: 'limite' } : { tipo: 'limite', reintentarEnSegundos: segundos };
    }
    default:
      return { tipo: 'fallo' };
  }
}

// ---------------------------------------------------------------------------
// Mensajes
// ---------------------------------------------------------------------------

const listFormat = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

/** Resumen de los campos con error, para el Visitante y los lectores de pantalla. */
export function validationSummary(campos: readonly LeadField[]): string {
  const ordenados = LEAD_FORM_FIELDS.filter((campo) => campos.includes(campo));
  if (ordenados.length === 0) {
    return 'Revisa los datos del formulario y vuelve a enviarlo.';
  }
  const etiquetas = ordenados.map((campo) => LEAD_FIELD_LABELS[campo]);
  if (ordenados.length === 1) {
    return `Revisa el campo «${etiquetas[0]}» para enviar tu solicitud.`;
  }
  return `Revisa estos ${ordenados.length} campos para enviar tu solicitud: ${listFormat.format(
    etiquetas.map((e) => `«${e}»`),
  )}.`;
}

/** Texto de confirmación con el tiempo estimado de respuesta (Req. 10.8). */
export function successMessage(eta: string = LEAD_RESPONSE_ETA): string {
  return `¡Gracias! Recibimos tu solicitud y te responderemos ${eta}.`;
}

/** Minutos redondeados hacia arriba, como texto (`1 minuto`, `10 minutos`). */
function minutesText(segundos: number): string {
  const minutos = Math.max(1, Math.ceil(segundos / 60));
  return minutos === 1 ? '1 minuto' : `${minutos} minutos`;
}

/**
 * Mensaje de error de un envío fallido (Req. 10.9). Todos indican que los
 * datos se conservan cuando corresponde y ofrecen WhatsApp como alternativa;
 * el enlace lo añade el componente junto al mensaje.
 */
export function failureMessage(outcome: Exclude<SubmitOutcome, { tipo: 'exito' }>): string {
  switch (outcome.tipo) {
    case 'invalido':
      return validationSummary(outcome.errores.map((e) => e.campo));
    case 'bloqueado':
      return 'No pudimos completar la verificación de seguridad. Tus datos siguen en el formulario: vuelve a enviarlo o escríbenos por WhatsApp.';
    case 'limite':
      return outcome.reintentarEnSegundos === undefined
        ? 'Recibimos varios envíos desde tu conexión en poco tiempo. Espera unos minutos y vuelve a intentarlo, o escríbenos por WhatsApp.'
        : `Recibimos varios envíos desde tu conexión en poco tiempo. Vuelve a intentarlo en ${minutesText(
            outcome.reintentarEnSegundos,
          )} o escríbenos por WhatsApp.`;
    case 'tiempo':
      return 'Nuestro servidor tardó demasiado en responder. Tus datos siguen en el formulario: vuelve a enviarlo o escríbenos por WhatsApp.';
    case 'red':
      return 'No pudimos conectarnos con nuestro servidor. Revisa tu conexión a internet; tus datos siguen en el formulario. También puedes escribirnos por WhatsApp.';
    case 'fallo':
      return 'No pudimos enviar tu solicitud por un error de nuestro servidor. Tus datos siguen en el formulario: vuelve a enviarlo o escríbenos por WhatsApp.';
  }
}

// ---------------------------------------------------------------------------
// Estado tras la redirección del envío sin JavaScript
// ---------------------------------------------------------------------------

export type ServerStatus =
  | { estado: 'error'; campos: LeadField[] }
  | { estado: 'bloqueado' | 'limite' | 'fallo' };

/** Interfaz mínima de `URLSearchParams`. */
export interface SearchParamsLike {
  get(name: string): string | null;
}

/**
 * Lee `estado` y `campos` de la URL de vuelta al formulario. Ignora los
 * estados desconocidos y los nombres de campo que no son de `LEAD_FORM_FIELDS`.
 */
export function readServerStatus(params: SearchParamsLike | string): ServerStatus | null {
  const search = typeof params === 'string' ? new URLSearchParams(params) : params;
  const estado = search.get(STATUS_PARAMS.estado)?.trim().toLowerCase();
  switch (estado) {
    case 'error': {
      const nombres = (search.get(STATUS_PARAMS.campos) ?? '').split(',').map((c) => c.trim());
      return { estado, campos: LEAD_FORM_FIELDS.filter((campo) => nombres.includes(campo)) };
    }
    case 'bloqueado':
    case 'limite':
    case 'fallo':
      return { estado };
    default:
      return null;
  }
}

/**
 * Mensaje para el estado de la redirección. Tras la redirección el formulario
 * se carga vacío, así que los mensajes piden volver a escribir los datos.
 */
export function serverStatusMessage(status: ServerStatus): string {
  switch (status.estado) {
    case 'error': {
      if (status.campos.length === 0) {
        return 'No pudimos enviar tu solicitud porque faltan datos o no son válidos. Vuelve a llenar el formulario y envíalo, o escríbenos por WhatsApp.';
      }
      const etiquetas = status.campos.map((campo) => `«${LEAD_FIELD_LABELS[campo]}»`);
      const lista = listFormat.format(etiquetas);
      return status.campos.length === 1
        ? `No pudimos enviar tu solicitud: revisa el campo ${lista}. Vuelve a llenar el formulario y envíalo, o escríbenos por WhatsApp.`
        : `No pudimos enviar tu solicitud: revisa los campos ${lista}. Vuelve a llenar el formulario y envíalo, o escríbenos por WhatsApp.`;
    }
    case 'bloqueado':
      return 'No pudimos completar la verificación de seguridad. Vuelve a llenar el formulario y envíalo, o escríbenos por WhatsApp.';
    case 'limite':
      return 'Recibimos varios envíos desde tu conexión en poco tiempo. Espera unos minutos y vuelve a intentarlo, o escríbenos por WhatsApp.';
    case 'fallo':
      return 'No pudimos enviar tu solicitud por un error de nuestro servidor. Vuelve a intentarlo o escríbenos por WhatsApp.';
  }
}

/**
 * Consulta sin los parámetros de estado (`?interes=…` o `''`), para limpiar
 * la URL después de mostrar el mensaje.
 */
export function stripStatusParams(search: string): string {
  const params = new URLSearchParams(search);
  params.delete(STATUS_PARAMS.estado);
  params.delete(STATUS_PARAMS.campos);
  const rest = params.toString();
  return rest === '' ? '' : `?${rest}`;
}
