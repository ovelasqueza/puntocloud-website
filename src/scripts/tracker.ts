// Rastreador_Conversiones del navegador (Req. 13.1, 13.2, 13.3, 13.5).
//
// Envoltorio de cliente sobre `createTracker` de `src/lib/analytics.ts`:
// - `getTracker()` crea de forma diferida un único rastreador por documento.
// - `trackEvent(tipo, datos)` registra un evento y nunca lanza.
// - `installClickTracking()` registra, una sola vez, la delegación de clics:
//   `[data-cta-id]` → `cta_click` y `[data-whatsapp]` → `whatsapp_click`.
//
// Contrato compartido con el Banner_Consentimiento (tarea 8.9) y el
// Formulario_Contacto (tarea 9.3):
// - Consentimiento inicial: clave `pc_consent` de `localStorage` con JSON
//   `{ "valor": "aceptado" | "rechazado", "expira": <epoch ms> }`. Si falta,
//   venció, es inválida o el almacenamiento falla, no hay consentimiento.
// - Cambios en caliente: `CustomEvent('pc:consent', { detail: { aceptado } })`
//   despachado en `window`.
//
// Transporte: el proveedor de analítica aún no está definido. Cada evento se
// añade a `window.dataLayer` y se despacha como `CustomEvent('pc:analytics')`
// en `window` con `detail: { payload, contexto }`. Para conectar un proveedor
// real hay dos opciones:
// 1. Escuchar `pc:analytics` (o consumir `dataLayer`, p. ej. con GTM) y
//    reenviar el payload, respetando `contexto.modo`: en `sin-cookies` el
//    proveedor no debe crear cookies ni identificadores persistentes (Req. 13.5).
// 2. Sustituir `createDataLayerTransport` en `getTracker()` por un transporte
//    propio (`navigator.sendBeacon` al endpoint del proveedor). Añadir su
//    origen a la Content-Security-Policy (tarea 16.1).
//
// El módulo no tiene efectos al importarse: se puede importar en pruebas de
// Node o desde código que también se evalúa en el servidor.

import {
  createTracker,
  type AnalyticsStorage,
  type AnalyticsTransport,
  type EventDataMap,
  type EventPayload,
  type EventPayloadMap,
  type EventType,
  type Tracker,
  type TransportContext,
} from '../lib/analytics';

/** Clave de `localStorage` con la decisión del Banner_Consentimiento. */
export const CONSENT_STORAGE_KEY = 'pc_consent';
/** Evento de `window` que comunica un cambio de consentimiento. */
export const CONSENT_EVENT = 'pc:consent';
/** Evento de `window` que publica cada evento de conversión registrado. */
export const ANALYTICS_EVENT = 'pc:analytics';
/** Elementos cuyo clic registra `cta_click` con el valor del atributo. */
export const CTA_SELECTOR = '[data-cta-id]';
/** Elementos cuyo clic registra `whatsapp_click`. */
export const WHATSAPP_SELECTOR = '[data-whatsapp]';

export interface ConsentEventDetail {
  aceptado: boolean;
}

export interface AnalyticsEventDetail {
  payload: EventPayload;
  contexto: TransportContext;
}

/** Entrada añadida a `window.dataLayer` por cada evento. */
export type DataLayerEntry = EventPayload & {
  event: EventPayload['evento'];
  modo: TransportContext['modo'];
  visitanteId?: string;
};

// ---------------------------------------------------------------------------
// Consentimiento
// ---------------------------------------------------------------------------

/**
 * Interpreta el valor guardado en `pc_consent`. Solo hay consentimiento si el
 * valor es `"aceptado"` y `expira` es una marca de tiempo futura.
 */
export function parseStoredConsent(raw: string | null | undefined, ahora: number = Date.now()): boolean {
  if (typeof raw !== 'string' || raw === '') return false;
  try {
    const dato: unknown = JSON.parse(raw);
    if (dato === null || typeof dato !== 'object') return false;
    const { valor, expira } = dato as { valor?: unknown; expira?: unknown };
    return valor === 'aceptado' && typeof expira === 'number' && Number.isFinite(expira) && expira > ahora;
  } catch {
    return false;
  }
}

/**
 * `localStorage` envuelto: cualquier fallo (almacenamiento bloqueado, modo
 * privado estricto, ejecución fuera del navegador) se trata como vacío.
 */
export function safeLocalStorage(): AnalyticsStorage {
  const storage = (): Storage | null => {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  };
  return {
    getItem(key) {
      try {
        return storage()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        storage()?.setItem(key, value);
      } catch {
        // Sin persistencia: el rastreador usa un identificador en memoria.
      }
    },
    removeItem(key) {
      try {
        storage()?.removeItem(key);
      } catch {
        // Nada que borrar.
      }
    },
  };
}

/** Lee la decisión vigente del Banner_Consentimiento. */
export function readConsent(almacenamiento: AnalyticsStorage = safeLocalStorage(), ahora: number = Date.now()): boolean {
  try {
    return parseStoredConsent(almacenamiento.getItem(CONSENT_STORAGE_KEY), ahora);
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Transporte
// ---------------------------------------------------------------------------

/** Objeto que recibe los eventos (en el navegador, `window`). */
export interface DataLayerHost extends EventTarget {
  dataLayer?: unknown;
}

/**
 * Transporte provisional: añade el evento a `host.dataLayer` (lo crea si no
 * existe) y despacha `pc:analytics` en `host`. No escribe cookies ni
 * almacenamiento: el único identificador es `contexto.visitanteId`, que el
 * rastreador solo adjunta con consentimiento.
 */
export function createDataLayerTransport(host: DataLayerHost): AnalyticsTransport {
  return {
    send(payload, contexto) {
      const entrada: DataLayerEntry = { event: payload.evento, ...payload, modo: contexto.modo };
      if (contexto.visitanteId) entrada.visitanteId = contexto.visitanteId;

      const actual = host.dataLayer as { push?: unknown } | undefined;
      if (actual && typeof actual.push === 'function') {
        (actual as { push: (entrada: DataLayerEntry) => unknown }).push(entrada);
      } else {
        host.dataLayer = [entrada];
      }

      host.dispatchEvent(
        new CustomEvent<AnalyticsEventDetail>(ANALYTICS_EVENT, { detail: { payload, contexto } }),
      );
    },
  };
}

const noopTransport: AnalyticsTransport = { send() {} };

// ---------------------------------------------------------------------------
// Rastreador único
// ---------------------------------------------------------------------------

// Registro en `globalThis` con claves `Symbol.for`: aunque el módulo acabe
// incluido en más de un bundle de la misma página, hay un solo rastreador y
// una sola delegación de clics por documento.
const TRACKER_KEY = Symbol.for('puntocloud.tracker');
const CLICK_KEY = Symbol.for('puntocloud.tracker.clicks');

function registry(): Record<symbol, unknown> {
  return globalThis as unknown as Record<symbol, unknown>;
}

/**
 * Devuelve el Rastreador_Conversiones del documento, creándolo la primera
 * vez con el consentimiento guardado y suscrito a `pc:consent`.
 */
export function getTracker(): Tracker {
  const reg = registry();
  const existente = reg[TRACKER_KEY] as Tracker | undefined;
  if (existente) return existente;

  const enNavegador = typeof window !== 'undefined' && typeof window.addEventListener === 'function';
  const almacenamiento = safeLocalStorage();
  const tracker = createTracker({
    consentido: enNavegador && readConsent(almacenamiento),
    transporte: enNavegador ? createDataLayerTransport(window as unknown as DataLayerHost) : noopTransport,
    almacenamiento,
  });

  if (enNavegador) {
    window.addEventListener(CONSENT_EVENT, (event) => {
      const detalle = (event as CustomEvent<Partial<ConsentEventDetail> | null>).detail;
      if (detalle && typeof detalle.aceptado === 'boolean') {
        tracker.setConsentimiento(detalle.aceptado);
      }
    });
    // Decisión tomada en otra pestaña del Sitio_Web (`key === null`: `localStorage.clear()`).
    window.addEventListener('storage', (event: StorageEvent) => {
      if (event.key === CONSENT_STORAGE_KEY || event.key === null) {
        tracker.setConsentimiento(parseStoredConsent(event.newValue));
      }
    });
  }

  reg[TRACKER_KEY] = tracker;
  return tracker;
}

/**
 * Registra un evento de conversión. Nunca lanza: devuelve el payload enviado
 * o `null` si los datos son inválidos o el transporte falló.
 */
export function trackEvent<T extends EventType>(tipo: T, datos: EventDataMap[T]): EventPayloadMap[T] | null {
  try {
    return getTracker().track(tipo, datos);
  } catch {
    return null;
  }
}

/** Solo para pruebas: olvida el rastreador y la delegación instalados. */
export function resetTrackerForTesting(): void {
  const reg = registry();
  delete reg[TRACKER_KEY];
  delete reg[CLICK_KEY];
}

// ---------------------------------------------------------------------------
// Delegación de clics
// ---------------------------------------------------------------------------

interface ClosestCapable {
  closest(selector: string): { getAttribute(name: string): string | null } | null;
}

type TrackFn = <T extends EventType>(tipo: T, datos: EventDataMap[T]) => unknown;

function asElement(target: unknown): ClosestCapable | null {
  if (!target || typeof target !== 'object') return null;
  if (typeof (target as Partial<ClosestCapable>).closest === 'function') return target as ClosestCapable;
  // Nodos de texto: se usa su elemento padre.
  const padre = (target as { parentElement?: unknown }).parentElement;
  return padre && typeof (padre as Partial<ClosestCapable>).closest === 'function' ? (padre as ClosestCapable) : null;
}

/**
 * Registra los eventos que corresponden al objetivo de un clic. Un mismo
 * elemento puede ser un CTA y abrir WhatsApp (p. ej. "Cotizar por WhatsApp"):
 * en ese caso se registran ambos eventos.
 */
export function trackClickTarget(target: unknown, paginaOrigen: string, track: TrackFn = trackEvent): void {
  const elemento = asElement(target);
  if (!elemento) return;

  const cta = elemento.closest(CTA_SELECTOR);
  const ctaId = cta?.getAttribute('data-cta-id');
  if (ctaId) track('cta_click', { ctaId, paginaOrigen });

  if (elemento.closest(WHATSAPP_SELECTOR)) track('whatsapp_click', { paginaOrigen });
}

/**
 * Instala la delegación de clics en el documento (idempotente). Usa la fase
 * de captura para registrar el clic aunque otro manejador detenga la
 * propagación, e incluye el clic central (`auxclick`), que también abre el
 * enlace. Crea el rastreador de inmediato para no perder un `pc:consent`
 * despachado antes del primer clic.
 */
export function installClickTracking(): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const reg = registry();
  if (reg[CLICK_KEY]) return;
  reg[CLICK_KEY] = true;

  getTracker();

  const manejar = (event: MouseEvent): void => {
    if (event.type === 'auxclick' && event.button !== 1) return;
    trackClickTarget(event.target, window.location.pathname);
  };
  document.addEventListener('click', manejar, { capture: true });
  document.addEventListener('auxclick', manejar, { capture: true });
}
