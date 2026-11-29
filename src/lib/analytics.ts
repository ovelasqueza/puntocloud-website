/**
 * Rastreador_Conversiones.
 *
 * Construye los payloads de los eventos de conversión y los envía mediante un
 * transporte inyectado. El almacenamiento persistente también se inyecta, de
 * modo que el módulo no toca `document.cookie`, `localStorage` ni la red por sí
 * mismo y se puede probar en Node.
 *
 * Mientras el Visitante no haya aceptado las cookies no esenciales, el
 * rastreador funciona en modo "sin-cookies": no lee ni escribe en el
 * almacenamiento y no adjunta ningún identificador persistente (Req. 13.5).
 *
 * Requisitos: 13.1, 13.2, 13.3, 13.5
 */

import { site, type BusinessLineId } from '../config/site';

// ---------------------------------------------------------------------------
// Tipos de evento y payloads
// ---------------------------------------------------------------------------

export const EVENT_TYPES = ['cta_click', 'whatsapp_click', 'lead_enviado'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Valores de `interes` del Formulario_Contacto. */
export const LEAD_INTERESTS = [
  'software-pos',
  'hardware-pos',
  'desarrollo-web',
  'soluciones-ia',
  'otro',
] as const satisfies readonly (BusinessLineId | 'otro')[];
export type LeadInterest = (typeof LEAD_INTERESTS)[number];

/** Datos de entrada aceptados por cada tipo de evento. */
export interface EventDataMap {
  /** Req. 13.1: identificador del CTA y página de origen. */
  cta_click: { ctaId: string; paginaOrigen: string };
  /** Req. 13.2: página de origen. */
  whatsapp_click: { paginaOrigen: string };
  /** Req. 13.3: interés seleccionado; nunca datos personales. */
  lead_enviado: { interes: LeadInterest; paginaOrigen?: string };
}

export interface CtaClickPayload {
  evento: 'cta_click';
  ctaId: string;
  paginaOrigen: string;
}

export interface WhatsAppClickPayload {
  evento: 'whatsapp_click';
  paginaOrigen: string;
}

export interface LeadEnviadoPayload {
  evento: 'lead_enviado';
  interes: LeadInterest;
  paginaOrigen?: string;
}

export interface EventPayloadMap {
  cta_click: CtaClickPayload;
  whatsapp_click: WhatsAppClickPayload;
  lead_enviado: LeadEnviadoPayload;
}

export type EventPayload = EventPayloadMap[EventType];

/** Error de datos de entrada de un evento de conversión. */
export class AnalyticsEventError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AnalyticsEventError';
  }
}

/**
 * Identificador de CTA: lo define el código (`data-cta-id`), no el Visitante.
 * Se restringe a un vocabulario corto de letras, dígitos y separadores para
 * que no pueda transportar texto libre.
 */
const CTA_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/;

function isLeadInterest(value: unknown): value is LeadInterest {
  return typeof value === 'string' && (LEAD_INTERESTS as readonly string[]).includes(value);
}

/**
 * Normaliza la página de origen a la ruta (`pathname`) del Sitio_Web. Se
 * descartan el origen, los parámetros de consulta y el fragmento, ya que estos
 * pueden contener datos introducidos por el Visitante.
 */
export function normalizeOrigin(paginaOrigen: string): string {
  if (typeof paginaOrigen !== 'string') {
    throw new AnalyticsEventError('La página de origen debe ser un texto.');
  }
  let url: URL;
  try {
    url = new URL(paginaOrigen.trim() || '/', `${site.url}/`);
  } catch {
    throw new AnalyticsEventError(`La página de origen no es una URL válida: "${paginaOrigen}".`);
  }
  return url.pathname || '/';
}

function normalizeCtaId(ctaId: unknown): string {
  const valor = typeof ctaId === 'string' ? ctaId.trim() : '';
  if (!CTA_ID_PATTERN.test(valor)) {
    throw new AnalyticsEventError(`Identificador de CTA inválido: "${String(ctaId)}".`);
  }
  return valor;
}

/**
 * Construye el payload de un evento de conversión.
 *
 * Solo copia los campos permitidos para cada tipo de evento: aunque el llamador
 * pase un objeto con más propiedades (por ejemplo, el Lead completo), el
 * payload resultante nunca incluye nombre, correo, celular ni mensaje.
 *
 * Lanza `AnalyticsEventError` si el tipo o los datos no son válidos.
 */
export function buildEventPayload<T extends EventType>(tipo: T, datos: EventDataMap[T]): EventPayloadMap[T];
export function buildEventPayload(tipo: EventType, datos: EventDataMap[EventType]): EventPayload {
  if (datos === null || typeof datos !== 'object') {
    throw new AnalyticsEventError('Los datos del evento deben ser un objeto.');
  }
  switch (tipo) {
    case 'cta_click': {
      const d = datos as EventDataMap['cta_click'];
      return {
        evento: 'cta_click',
        ctaId: normalizeCtaId(d.ctaId),
        paginaOrigen: normalizeOrigin(d.paginaOrigen),
      };
    }
    case 'whatsapp_click': {
      const d = datos as EventDataMap['whatsapp_click'];
      return { evento: 'whatsapp_click', paginaOrigen: normalizeOrigin(d.paginaOrigen) };
    }
    case 'lead_enviado': {
      const d = datos as EventDataMap['lead_enviado'];
      if (!isLeadInterest(d.interes)) {
        throw new AnalyticsEventError(`Interés inválido: "${String(d.interes)}".`);
      }
      const payload: LeadEnviadoPayload = { evento: 'lead_enviado', interes: d.interes };
      if (d.paginaOrigen !== undefined) {
        payload.paginaOrigen = normalizeOrigin(d.paginaOrigen);
      }
      return payload;
    }
    default:
      throw new AnalyticsEventError(`Tipo de evento desconocido: "${String(tipo)}".`);
  }
}

// ---------------------------------------------------------------------------
// Rastreador
// ---------------------------------------------------------------------------

/**
 * `sin-cookies`: analítica sin cookies ni identificadores persistentes.
 * `con-cookies`: el Visitante aceptó las cookies no esenciales.
 */
export type TrackingMode = 'sin-cookies' | 'con-cookies';

export interface TransportContext {
  modo: TrackingMode;
  /** Solo presente en modo `con-cookies`. */
  visitanteId?: string;
}

/** Envía un evento a la herramienta de analítica (p. ej. `navigator.sendBeacon`). */
export interface AnalyticsTransport {
  send(payload: EventPayload, contexto: TransportContext): void | Promise<void>;
}

/** Subconjunto de la interfaz `Storage` usado por el rastreador. */
export interface AnalyticsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TrackerOptions {
  /** Decisión de consentimiento vigente al crear el rastreador. */
  consentido: boolean;
  transporte: AnalyticsTransport;
  /** Almacenamiento persistente; solo se usa con consentimiento. */
  almacenamiento?: AnalyticsStorage;
  /** Generador del identificador de visitante (por defecto `crypto.randomUUID`). */
  generarId?: () => string;
}

export interface Tracker {
  /** Registra un evento. Devuelve el payload enviado, o `null` si no se envió. */
  track<T extends EventType>(tipo: T, datos: EventDataMap[T]): EventPayloadMap[T] | null;
  /** Actualiza el consentimiento; al revocarlo se borra el identificador persistente. */
  setConsentimiento(consentido: boolean): void;
  readonly modo: TrackingMode;
}

/** Clave del identificador persistente de visitante. */
export const VISITOR_ID_KEY = 'pc_analytics_vid';

function defaultGenerateId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Crea el Rastreador_Conversiones.
 *
 * Sin consentimiento, el rastreador no accede al almacenamiento y envía los
 * eventos sin identificador (Req. 13.5). Con consentimiento, obtiene o crea un
 * identificador de visitante en el almacenamiento; si este falla, usa un
 * identificador en memoria sin romper la página.
 *
 * Los fallos del transporte se ignoran: la analítica nunca interrumpe la
 * navegación ni el envío del Formulario_Contacto.
 */
export function createTracker(opciones: TrackerOptions): Tracker {
  const { transporte, almacenamiento } = opciones;
  const generarId = opciones.generarId ?? defaultGenerateId;
  let consentido = opciones.consentido === true;
  let idEnMemoria: string | undefined;

  function visitanteId(): string {
    if (idEnMemoria) return idEnMemoria;
    let id: string | null = null;
    if (almacenamiento) {
      try {
        id = almacenamiento.getItem(VISITOR_ID_KEY);
        if (!id) {
          id = generarId();
          almacenamiento.setItem(VISITOR_ID_KEY, id);
        }
      } catch {
        // Almacenamiento no disponible: se conserva el id generado (si lo hay) solo en memoria.
      }
    }
    idEnMemoria = id || generarId();
    return idEnMemoria;
  }

  function contexto(): TransportContext {
    return consentido ? { modo: 'con-cookies', visitanteId: visitanteId() } : { modo: 'sin-cookies' };
  }

  return {
    get modo(): TrackingMode {
      return consentido ? 'con-cookies' : 'sin-cookies';
    },

    track<T extends EventType>(tipo: T, datos: EventDataMap[T]): EventPayloadMap[T] | null {
      let payload: EventPayloadMap[T];
      try {
        payload = buildEventPayload(tipo, datos);
      } catch {
        return null;
      }
      try {
        const resultado = transporte.send(payload, contexto());
        if (resultado && typeof (resultado as Promise<void>).catch === 'function') {
          (resultado as Promise<void>).catch(() => undefined);
        }
      } catch {
        return null;
      }
      return payload;
    },

    setConsentimiento(valor: boolean): void {
      const nuevo = valor === true;
      if (consentido && !nuevo) {
        idEnMemoria = undefined;
        try {
          almacenamiento?.removeItem(VISITOR_ID_KEY);
        } catch {
          // El almacenamiento no está disponible; no hay nada que borrar.
        }
      }
      consentido = nuevo;
    },
  };
}
