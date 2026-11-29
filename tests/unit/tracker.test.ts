import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ANALYTICS_EVENT,
  CONSENT_EVENT,
  CONSENT_STORAGE_KEY,
  createDataLayerTransport,
  getTracker,
  parseStoredConsent,
  resetTrackerForTesting,
  trackClickTarget,
  trackEvent,
  type AnalyticsEventDetail,
  type DataLayerHost,
} from '../../src/scripts/tracker';
import { VISITOR_ID_KEY } from '../../src/lib/analytics';

const AHORA = 1_700_000_000_000;

function memoryStorage(inicial: Record<string, string> = {}) {
  const datos = new Map(Object.entries(inicial));
  return {
    datos,
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  };
}

/** `window` mínimo para Node: EventTarget real + almacenamiento en memoria. */
function stubWindow(storage = memoryStorage()) {
  const win = Object.assign(new EventTarget(), { localStorage: storage }) as EventTarget & {
    localStorage: ReturnType<typeof memoryStorage>;
    dataLayer?: unknown[];
  };
  vi.stubGlobal('window', win);
  return win;
}

afterEach(() => {
  resetTrackerForTesting();
  vi.unstubAllGlobals();
});

describe('parseStoredConsent', () => {
  it('solo acepta "aceptado" con vencimiento futuro', () => {
    expect(parseStoredConsent(JSON.stringify({ valor: 'aceptado', expira: AHORA + 1 }), AHORA)).toBe(true);
    expect(parseStoredConsent(JSON.stringify({ valor: 'aceptado', expira: AHORA }), AHORA)).toBe(false);
    expect(parseStoredConsent(JSON.stringify({ valor: 'rechazado', expira: AHORA + 1 }), AHORA)).toBe(false);
    expect(parseStoredConsent(JSON.stringify({ valor: 'aceptado' }), AHORA)).toBe(false);
    expect(parseStoredConsent('{roto', AHORA)).toBe(false);
    expect(parseStoredConsent('null', AHORA)).toBe(false);
    expect(parseStoredConsent(null, AHORA)).toBe(false);
  });
});

describe('createDataLayerTransport', () => {
  it('crea dataLayer, añade el evento y despacha pc:analytics', () => {
    const host: DataLayerHost = new EventTarget();
    const recibidos: AnalyticsEventDetail[] = [];
    host.addEventListener(ANALYTICS_EVENT, (e) => recibidos.push((e as CustomEvent<AnalyticsEventDetail>).detail));

    const payload = { evento: 'whatsapp_click', paginaOrigen: '/' } as const;
    createDataLayerTransport(host).send(payload, { modo: 'sin-cookies' });

    expect(host.dataLayer).toEqual([{ event: 'whatsapp_click', evento: 'whatsapp_click', paginaOrigen: '/', modo: 'sin-cookies' }]);
    expect(recibidos).toEqual([{ payload, contexto: { modo: 'sin-cookies' } }]);
  });

  it('usa el dataLayer existente', () => {
    const existente: unknown[] = [{ previo: true }];
    const host: DataLayerHost = Object.assign(new EventTarget(), { dataLayer: existente });
    createDataLayerTransport(host).send({ evento: 'cta_click', ctaId: 'x', paginaOrigen: '/' }, { modo: 'con-cookies', visitanteId: 'v' });
    expect(host.dataLayer).toBe(existente);
    expect(existente[1]).toMatchObject({ event: 'cta_click', ctaId: 'x', modo: 'con-cookies', visitanteId: 'v' });
  });
});

describe('getTracker y trackEvent', () => {
  it('es un singleton y sin consentimiento no escribe en el almacenamiento', () => {
    const storage = memoryStorage();
    const win = stubWindow(storage);
    expect(getTracker()).toBe(getTracker());
    expect(getTracker().modo).toBe('sin-cookies');

    trackEvent('whatsapp_click', { paginaOrigen: '/contacto' });
    expect(win.dataLayer).toEqual([expect.objectContaining({ event: 'whatsapp_click', modo: 'sin-cookies' })]);
    expect(storage.datos.size).toBe(0);
  });

  it('lee pc_consent al crearse y reacciona a pc:consent', () => {
    const storage = memoryStorage({
      [CONSENT_STORAGE_KEY]: JSON.stringify({ valor: 'aceptado', expira: Date.now() + 60_000 }),
    });
    const win = stubWindow(storage);
    expect(getTracker().modo).toBe('con-cookies');

    win.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: { aceptado: false } }));
    expect(getTracker().modo).toBe('sin-cookies');
    expect(storage.datos.has(VISITOR_ID_KEY)).toBe(false);

    win.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: { aceptado: true } }));
    expect(getTracker().modo).toBe('con-cookies');

    // Un detalle inválido no cambia el estado.
    win.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: { aceptado: 'si' } }));
    expect(getTracker().modo).toBe('con-cookies');
  });

  it('trackEvent no lanza con datos inválidos', () => {
    stubWindow();
    expect(trackEvent('cta_click', { ctaId: '', paginaOrigen: '/' })).toBeNull();
  });
});

describe('trackClickTarget', () => {
  type Attrs = Record<string, string>;
  interface FakeElement {
    getAttribute(n: string): string | null;
    closest(selector: string): FakeElement | null;
  }
  /** Elemento con `closest` resuelto sobre una cadena de ancestros. */
  function element(attrs: Attrs, padre?: FakeElement): FakeElement {
    const el: FakeElement = {
      getAttribute: (n: string) => attrs[n] ?? null,
      closest(selector: string): FakeElement | null {
        const nombre = selector.slice(1, -1);
        return nombre in attrs ? el : (padre?.closest(selector) ?? null);
      },
    };
    return el;
  }

  function registrar() {
    const llamadas: [string, unknown][] = [];
    const track = ((tipo: string, datos: unknown) => llamadas.push([tipo, datos])) as Parameters<typeof trackClickTarget>[2];
    return { llamadas, track };
  }

  it('registra cta_click desde un descendiente del CTA', () => {
    const { llamadas, track } = registrar();
    const icono = element({}, element({ 'data-cta-id': 'hero-contacto' }));
    trackClickTarget(icono, '/software-pos', track);
    expect(llamadas).toEqual([['cta_click', { ctaId: 'hero-contacto', paginaOrigen: '/software-pos' }]]);
  });

  it('registra ambos eventos en un CTA de WhatsApp y solo whatsapp_click en el botón flotante', () => {
    const { llamadas, track } = registrar();
    trackClickTarget(element({ 'data-cta-id': 'ficha-whatsapp', 'data-whatsapp': '' }), '/hardware-pos/x', track);
    trackClickTarget({ parentElement: element({ 'data-whatsapp': 'flotante' }) }, '/', track);
    expect(llamadas).toEqual([
      ['cta_click', { ctaId: 'ficha-whatsapp', paginaOrigen: '/hardware-pos/x' }],
      ['whatsapp_click', { paginaOrigen: '/hardware-pos/x' }],
      ['whatsapp_click', { paginaOrigen: '/' }],
    ]);
  });

  it('ignora clics fuera de CTA y objetivos sin elemento', () => {
    const { llamadas, track } = registrar();
    trackClickTarget(element({ class: 'x' }), '/', track);
    trackClickTarget(null, '/', track);
    expect(llamadas).toEqual([]);
  });
});
