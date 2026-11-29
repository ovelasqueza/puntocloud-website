import { describe, expect, it } from 'vitest';
import {
  AnalyticsEventError,
  VISITOR_ID_KEY,
  buildEventPayload,
  createTracker,
  type AnalyticsStorage,
  type AnalyticsTransport,
  type EventPayload,
  type TransportContext,
} from '../../src/lib/analytics';

function recordingTransport() {
  const enviados: { payload: EventPayload; contexto: TransportContext }[] = [];
  const transporte: AnalyticsTransport = {
    send(payload, contexto) {
      enviados.push({ payload, contexto });
    },
  };
  return { transporte, enviados };
}

function recordingStorage() {
  const datos = new Map<string, string>();
  const accesos: string[] = [];
  const almacenamiento: AnalyticsStorage = {
    getItem(key) {
      accesos.push(`get:${key}`);
      return datos.get(key) ?? null;
    },
    setItem(key, value) {
      accesos.push(`set:${key}`);
      datos.set(key, value);
    },
    removeItem(key) {
      accesos.push(`remove:${key}`);
      datos.delete(key);
    },
  };
  return { almacenamiento, datos, accesos };
}

describe('buildEventPayload', () => {
  it('cta_click incluye el identificador del CTA y la ruta de origen sin consulta', () => {
    expect(
      buildEventPayload('cta_click', {
        ctaId: 'hero-contacto',
        paginaOrigen: 'https://puntocloud.com.co/software-pos?email=a@b.co#planes',
      }),
    ).toEqual({ evento: 'cta_click', ctaId: 'hero-contacto', paginaOrigen: '/software-pos' });
  });

  it('whatsapp_click incluye la página de origen', () => {
    expect(buildEventPayload('whatsapp_click', { paginaOrigen: '/hardware-pos/' })).toEqual({
      evento: 'whatsapp_click',
      paginaOrigen: '/hardware-pos/',
    });
  });

  it('lead_enviado solo copia el interés y la página aunque reciba datos personales', () => {
    const lead = {
      interes: 'software-pos' as const,
      paginaOrigen: '/contacto',
      nombre: 'Ana Pérez',
      email: 'ana@example.com',
      celular: '3001234567',
      mensaje: 'Hola',
    };
    const payload = buildEventPayload('lead_enviado', lead);
    expect(payload).toEqual({ evento: 'lead_enviado', interes: 'software-pos', paginaOrigen: '/contacto' });
    expect(JSON.stringify(payload)).not.toMatch(/Ana|example|3001234567|Hola/);
  });

  it('rechaza un interés desconocido, un CTA vacío y un tipo desconocido', () => {
    expect(() => buildEventPayload('lead_enviado', { interes: 'x' as never })).toThrow(AnalyticsEventError);
    expect(() => buildEventPayload('cta_click', { ctaId: '  ', paginaOrigen: '/' })).toThrow(AnalyticsEventError);
    expect(() => buildEventPayload('otro' as never, { paginaOrigen: '/' } as never)).toThrow(AnalyticsEventError);
  });
});

describe('createTracker', () => {
  it('sin consentimiento no accede al almacenamiento ni envía identificador', () => {
    const { transporte, enviados } = recordingTransport();
    const { almacenamiento, accesos } = recordingStorage();
    const tracker = createTracker({ consentido: false, transporte, almacenamiento });

    tracker.track('whatsapp_click', { paginaOrigen: '/' });
    tracker.track('cta_click', { ctaId: 'header-cta', paginaOrigen: '/blog' });

    expect(tracker.modo).toBe('sin-cookies');
    expect(accesos).toEqual([]);
    expect(enviados.map((e) => e.contexto)).toEqual([{ modo: 'sin-cookies' }, { modo: 'sin-cookies' }]);
  });

  it('con consentimiento persiste y reutiliza un identificador de visitante', () => {
    const { transporte, enviados } = recordingTransport();
    const { almacenamiento, datos } = recordingStorage();
    const tracker = createTracker({ consentido: false, transporte, almacenamiento, generarId: () => 'vid-1' });

    tracker.setConsentimiento(true);
    tracker.track('whatsapp_click', { paginaOrigen: '/' });
    tracker.track('whatsapp_click', { paginaOrigen: '/contacto' });

    expect(datos.get(VISITOR_ID_KEY)).toBe('vid-1');
    expect(enviados.map((e) => e.contexto)).toEqual([
      { modo: 'con-cookies', visitanteId: 'vid-1' },
      { modo: 'con-cookies', visitanteId: 'vid-1' },
    ]);
  });

  it('al revocar el consentimiento borra el identificador y vuelve al modo sin cookies', () => {
    const { transporte, enviados } = recordingTransport();
    const { almacenamiento, datos } = recordingStorage();
    const tracker = createTracker({ consentido: true, transporte, almacenamiento, generarId: () => 'vid-2' });

    tracker.track('whatsapp_click', { paginaOrigen: '/' });
    tracker.setConsentimiento(false);
    tracker.track('whatsapp_click', { paginaOrigen: '/' });

    expect(datos.has(VISITOR_ID_KEY)).toBe(false);
    expect(enviados[1]?.contexto).toEqual({ modo: 'sin-cookies' });
  });

  it('no propaga fallos del transporte, del almacenamiento ni de datos inválidos', () => {
    const fallido: AnalyticsTransport = {
      send() {
        throw new Error('red caída');
      },
    };
    const roto: AnalyticsStorage = {
      getItem() {
        throw new Error('bloqueado');
      },
      setItem() {
        throw new Error('bloqueado');
      },
      removeItem() {
        throw new Error('bloqueado');
      },
    };
    expect(createTracker({ consentido: true, transporte: fallido }).track('whatsapp_click', { paginaOrigen: '/' })).toBeNull();

    const { transporte, enviados } = recordingTransport();
    const tracker = createTracker({ consentido: true, transporte, almacenamiento: roto, generarId: () => 'mem' });
    expect(tracker.track('whatsapp_click', { paginaOrigen: '/' })).not.toBeNull();
    expect(enviados[0]?.contexto).toEqual({ modo: 'con-cookies', visitanteId: 'mem' });
    expect(tracker.track('lead_enviado', { interes: 'nada' as never })).toBeNull();
    expect(() => tracker.setConsentimiento(false)).not.toThrow();
  });
});
