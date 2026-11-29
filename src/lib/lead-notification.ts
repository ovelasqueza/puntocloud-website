/**
 * Construcción del mensaje de notificación de un Lead (Notificador_Leads).
 *
 * Función pura, sin I/O: el transporte de correo (`src/server/mailer.ts`) solo
 * envía el asunto y el cuerpo que se generan aquí.
 *
 * - Incluye todos los campos del Lead, saneados con `sanitizeLeadField`
 *   (Req. 11.6, 11.10).
 * - Incluye la página de origen y la fecha y hora en zona horaria de Colombia
 *   (UTC-5) (Req. 11.6).
 * - El cuerpo es texto plano; los valores no se interpretan como HTML.
 *
 * Requisitos: 11.6, 11.10
 */

import { businessLines } from '../config/site';
import { sanitizeLeadField } from './sanitize';

/**
 * Campos del Lead que se incluyen en la notificación. Es estructuralmente
 * compatible con `LeadInput` (`src/lib/lead-validation.ts`): cualquier
 * `LeadInput` se puede pasar directamente. `paginaOrigen` y `turnstileToken`
 * no se leen del Lead: la página de origen llega como argumento y el token no
 * forma parte de la notificación.
 */
export interface LeadNotificationInput {
  nombre: string;
  negocio?: string;
  email?: string;
  celular?: string;
  ciudad?: string;
  interes: string;
  producto?: string;
  mensaje?: string;
  autorizacionDatos: boolean;
}

export interface LeadEmail {
  /** Asunto en una sola línea. */
  asunto: string;
  /** Cuerpo en texto plano, con saltos de línea `\n`. */
  cuerpo: string;
}

/** Desfase fijo de Colombia respecto a UTC. Colombia no aplica horario de verano. */
export const COLOMBIA_UTC_OFFSET_MINUTES = -5 * 60;

/** Texto que se muestra cuando un campo opcional está vacío. */
export const CAMPO_VACIO = '(no indicado)';

const INTERES_ETIQUETAS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(businessLines.map((linea) => [linea.id, linea.interesEtiqueta])),
  otro: 'Otro',
};

function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

/**
 * Formatea una fecha en la hora de Colombia: `dd/mm/aaaa hh:mm:ss (UTC-5)`.
 *
 * Usa el desfase fijo UTC-5 en lugar de `Intl`, para que el resultado no
 * dependa de la zona horaria ni de los datos ICU del entorno de ejecución.
 * Lanza `RangeError` si la fecha no es válida.
 */
export function formatColombiaDateTime(fecha: Date): string {
  const ms = fecha.getTime();
  if (Number.isNaN(ms)) {
    throw new RangeError('La fecha de la notificación no es válida.');
  }
  const local = new Date(ms + COLOMBIA_UTC_OFFSET_MINUTES * 60_000);
  const dia = pad(local.getUTCDate());
  const mes = pad(local.getUTCMonth() + 1);
  const anio = pad(local.getUTCFullYear(), 4);
  const horas = pad(local.getUTCHours());
  const minutos = pad(local.getUTCMinutes());
  const segundos = pad(local.getUTCSeconds());
  return `${dia}/${mes}/${anio} ${horas}:${minutos}:${segundos} (UTC-5)`;
}

/** Valor saneado de un campo de una línea; vacío si no hay valor. */
function clean(value: string | undefined): string {
  return value === undefined ? '' : sanitizeLeadField(value);
}

function orEmpty(value: string): string {
  return value === '' ? CAMPO_VACIO : value;
}

/**
 * Construye el asunto y el cuerpo (texto plano) de la notificación de un Lead.
 *
 * @param lead Lead validado.
 * @param paginaOrigen Ruta o URL de la página desde la que se envió el formulario.
 * @param fecha Momento de recepción del Lead.
 */
export function buildLeadEmail(
  lead: LeadNotificationInput,
  paginaOrigen: string,
  fecha: Date,
): LeadEmail {
  const nombre = clean(lead.nombre);
  const interes = clean(lead.interes);
  const interesEtiqueta = INTERES_ETIQUETAS[interes] ?? interes;
  const mensaje = lead.mensaje === undefined ? '' : sanitizeLeadField(lead.mensaje, { multiline: true });
  const origen = clean(paginaOrigen);
  const fechaTexto = formatColombiaDateTime(fecha);

  const asunto = `Nuevo lead: ${orEmpty(interesEtiqueta)} - ${orEmpty(nombre)}`;

  const lineas = [
    'Nuevo lead recibido desde el sitio web de PuntoCloud.',
    '',
    `Nombre: ${orEmpty(nombre)}`,
    `Negocio: ${orEmpty(clean(lead.negocio))}`,
    `Correo electrónico: ${orEmpty(clean(lead.email))}`,
    `Celular: ${orEmpty(clean(lead.celular))}`,
    `Ciudad: ${orEmpty(clean(lead.ciudad))}`,
    `Interés: ${orEmpty(interesEtiqueta)}${interesEtiqueta !== interes && interes !== '' ? ` (${interes})` : ''}`,
    `Producto: ${orEmpty(clean(lead.producto))}`,
    `Autorización de tratamiento de datos: ${lead.autorizacionDatos ? 'Sí' : 'No'}`,
    '',
    `Página de origen: ${orEmpty(origen)}`,
    `Fecha y hora (Colombia): ${fechaTexto}`,
    '',
    'Mensaje:',
    orEmpty(mensaje),
  ];

  return { asunto, cuerpo: `${lineas.join('\n')}\n` };
}
