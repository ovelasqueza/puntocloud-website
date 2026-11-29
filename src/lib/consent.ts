/**
 * Decisión de consentimiento de cookies (Banner_Consentimiento).
 *
 * Funciones puras para serializar, interpretar y comprobar el vencimiento de la
 * decisión del Visitante. No tocan `localStorage` ni el DOM: el banner
 * (`src/components/ConsentBanner.astro`) y el rastreador (`src/scripts/tracker.ts`)
 * las usan sobre el valor leído del almacenamiento.
 *
 * Contrato compartido:
 * - Clave `pc_consent` en `localStorage` con el JSON
 *   `{ "valor": "aceptado" | "rechazado", "expira": <epoch ms> }`.
 * - Tras registrar la decisión se despacha en `window` el evento `pc:consent`
 *   con `detail: { aceptado: boolean }`.
 *
 * Requisitos: 13.4, 13.5, 13.6
 */

/** Clave de `localStorage` donde se guarda la decisión. */
export const CONSENT_STORAGE_KEY = 'pc_consent';

/** Evento que se despacha en `window` al registrar la decisión. */
export const CONSENT_EVENT = 'pc:consent';

/** Meses durante los que se conserva la decisión (Req. 13.6). */
export const CONSENT_DURATION_MONTHS = 12;

export const CONSENT_VALUES = ['aceptado', 'rechazado'] as const;
export type ConsentValue = (typeof CONSENT_VALUES)[number];

export interface ConsentRecord {
  valor: ConsentValue;
  /** Instante de vencimiento en milisegundos desde la época Unix. */
  expira: number;
}

export interface ConsentEventDetail {
  aceptado: boolean;
}

function toEpoch(now: number | Date): number {
  return now instanceof Date ? now.getTime() : now;
}

/**
 * Instante de vencimiento: el mismo día y hora `CONSENT_DURATION_MONTHS` meses
 * después (calendario UTC). Si ese día no existe en el mes de destino (29 de
 * febrero), se usa el último día de ese mes.
 */
export function consentExpiry(now: number | Date, months: number = CONSENT_DURATION_MONTHS): number {
  const inicio = new Date(toEpoch(now));
  const dia = inicio.getUTCDate();
  const destino = new Date(inicio.getTime());
  destino.setUTCDate(1);
  destino.setUTCMonth(destino.getUTCMonth() + months);
  const ultimoDia = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
  destino.setUTCDate(Math.min(dia, ultimoDia));
  return destino.getTime();
}

/** Crea el registro de una decisión tomada en `now`. */
export function createConsentRecord(valor: ConsentValue, now: number | Date): ConsentRecord {
  return { valor, expira: consentExpiry(now) };
}

/** Texto JSON que se guarda en `localStorage`. */
export function serializeConsent(record: ConsentRecord): string {
  return JSON.stringify({ valor: record.valor, expira: record.expira });
}

function isConsentValue(value: unknown): value is ConsentValue {
  return typeof value === 'string' && (CONSENT_VALUES as readonly string[]).includes(value);
}

/**
 * Interpreta el valor guardado. Devuelve `null` si falta, no es JSON o no
 * cumple la forma del contrato (valor desconocido o `expira` no numérico).
 */
export function parseConsent(raw: string | null | undefined): ConsentRecord | null {
  if (typeof raw !== 'string' || raw === '') return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (data === null || typeof data !== 'object') return null;
  const { valor, expira } = data as { valor?: unknown; expira?: unknown };
  if (!isConsentValue(valor)) return null;
  if (typeof expira !== 'number' || !Number.isFinite(expira)) return null;
  return { valor, expira };
}

/** La decisión vence en el instante `expira` (incluido). */
export function isExpired(record: ConsentRecord, now: number | Date): boolean {
  return toEpoch(now) >= record.expira;
}

/**
 * Decisión vigente a partir del valor guardado, o `null` si no hay una decisión
 * válida y sin vencer (en cuyo caso el banner debe mostrarse).
 */
export function readValidConsent(raw: string | null | undefined, now: number | Date): ConsentRecord | null {
  const record = parseConsent(raw);
  if (!record || isExpired(record, now)) return null;
  return record;
}

/** `true` solo si existe una decisión vigente de aceptar. */
export function hasAcceptedConsent(raw: string | null | undefined, now: number | Date): boolean {
  return readValidConsent(raw, now)?.valor === 'aceptado';
}
