import { describe, expect, it } from 'vitest';
import type { LeadInput } from '../../src/lib/lead-validation';
import type { NotifyLeadResult } from '../../src/server/mailer';
import { checkLeadRateLimit, type RateLimitKV } from '../../src/server/rate-limit';
import {
  formErrorLocation,
  handleLeadRequest,
  leadsDepsFromEnv,
  MAX_LEAD_BODY_BYTES,
  PAGINA_ORIGEN_DESCONOCIDA,
  resolvePaginaOrigen,
  type LeadsHandlerDeps,
} from '../../src/server/leads-handler';

const URL_API = 'https://puntocloud.com.co/api/leads';
const IP = '203.0.113.7';
const FECHA = new Date(Date.UTC(2026, 0, 15, 17, 30, 0));

const VALID = {
  nombre: 'Ana Gómez',
  negocio: 'Tienda Ana',
  email: 'ana@tienda.co',
  celular: '300 123 4567',
  ciudad: 'Medellín',
  interes: 'software-pos',
  mensaje: 'Hola <b>equipo</b>',
  autorizacionDatos: true,
  paginaOrigen: '/software-pos',
  'cf-turnstile-response': 'token-ok',
};

function memoryKV(): RateLimitKV {
  const store = new Map<string, string>();
  return {
    async get(key) {
      return store.get(key) ?? null;
    },
    async put(key, value) {
      store.set(key, value);
    },
  };
}

/** Dobles que registran las llamadas; Turnstile acepta solo `token-ok`. */
function setup(overrides: Partial<LeadsHandlerDeps> = {}) {
  const calls = { rateLimit: 0, turnstile: [] as string[], notify: [] as { lead: LeadInput; paginaOrigen: string }[] };
  const logs: string[] = [];
  const kv = memoryKV();
  let notifyResult: NotifyLeadResult = { ok: true };
  const deps: LeadsHandlerDeps = {
    rateLimit: (ip) => {
      calls.rateLimit++;
      return checkLeadRateLimit(ip, { kv, now: () => FECHA.getTime() });
    },
    verifyTurnstile: async (token) => {
      calls.turnstile.push(token);
      return token === 'token-ok'
        ? { success: true }
        : { success: false, reason: 'invalid-token', errorCodes: ['invalid-input-response'] };
    },
    notify: async (lead, paginaOrigen) => {
      calls.notify.push({ lead, paginaOrigen });
      return notifyResult;
    },
    now: () => FECHA,
    logError: (message) => logs.push(message),
    ...overrides,
  };
  return {
    deps,
    calls,
    logs,
    failNotify(result: NotifyLeadResult) {
      notifyResult = result;
    },
  };
}

function jsonRequest(body: unknown, init: { method?: string; headers?: Record<string, string> } = {}): Request {
  return new Request(URL_API, {
    method: init.method ?? 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'CF-Connecting-IP': IP, ...init.headers },
    ...(init.method === undefined || init.method === 'POST' ? { body: JSON.stringify(body) } : {}),
  });
}

function formRequest(values: Record<string, string | boolean>): Request {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === true) params.set(key, 'on');
    else if (typeof value === 'string') params.set(key, value);
  }
  return new Request(URL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/html', 'CF-Connecting-IP': IP },
    body: params.toString(),
  });
}

describe('handleLeadRequest: modo JSON', () => {
  it('acepta un lead válido, lo notifica saneado y responde 200 sin caché', async () => {
    const { deps, calls } = setup();
    const res = await handleLeadRequest(jsonRequest(VALID), deps);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(calls.notify).toHaveLength(1);
    const { lead, paginaOrigen } = calls.notify[0]!;
    expect(lead).toMatchObject({ nombre: 'Ana Gómez', celular: '+573001234567', mensaje: 'Hola equipo', interes: 'software-pos' });
    expect(paginaOrigen).toBe('/software-pos');
  });

  it('responde 400 con la lista de campos inválidos y no notifica', async () => {
    const { deps, calls } = setup();
    const res = await handleLeadRequest(
      jsonRequest({ ...VALID, nombre: ' ', celular: '123', autorizacionDatos: false }),
      deps,
    );

    expect(res.status).toBe(400);
    const body = (await res.json()) as { ok: boolean; errores: { campo: string; motivo: string }[] };
    expect(body.ok).toBe(false);
    expect(body.errores.map((e) => e.campo)).toEqual(['nombre', 'celular', 'autorizacionDatos']);
    expect(body.errores.every((e) => e.motivo.length > 0)).toBe(true);
    expect(calls.notify).toHaveLength(0);
  });

  it('responde 403 sin token antispam y no valida ni notifica', async () => {
    const { deps, calls } = setup();
    const { 'cf-turnstile-response': _token, ...sinToken } = VALID;
    const res = await handleLeadRequest(jsonRequest(sinToken), deps);

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ ok: false, error: 'turnstile' });
    expect(calls.turnstile).toEqual(['']);
    expect(calls.notify).toHaveLength(0);
  });

  it('responde 429 con Retry-After en el sexto envío de la misma IP sin llamar a Turnstile', async () => {
    const { deps, calls } = setup();
    for (let i = 0; i < 5; i++) {
      expect((await handleLeadRequest(jsonRequest(VALID), deps)).status).toBe(200);
    }
    const res = await handleLeadRequest(jsonRequest(VALID), deps);

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, error: 'limite' });
    expect(res.headers.get('retry-after')).toBe('600');
    expect(calls.turnstile).toHaveLength(5);
  });

  it('responde 502 si falla la notificación y registra el error sin datos personales', async () => {
    const { deps, logs, failNotify } = setup();
    failNotify({ ok: false, error: { kind: 'http', status: 500 } });
    const res = await handleLeadRequest(jsonRequest(VALID), deps);

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ ok: false, error: 'notificacion' });
    expect(logs).toHaveLength(1);
    for (const pii of ['Ana', 'ana@tienda.co', '3001234567', 'Hola', IP]) {
      expect(logs[0]).not.toContain(pii);
    }
  });

  it('responde 405 con Allow: POST para otros métodos', async () => {
    const { deps, calls } = setup();
    const res = await handleLeadRequest(jsonRequest(null, { method: 'GET' }), deps);

    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('POST');
    expect(calls.rateLimit).toBe(0);
  });

  it('responde 413 si el cuerpo supera 16 KB, antes del límite de tasa', async () => {
    const { deps, calls } = setup();
    const res = await handleLeadRequest(jsonRequest({ ...VALID, mensaje: 'x'.repeat(MAX_LEAD_BODY_BYTES) }), deps);

    expect(res.status).toBe(413);
    expect(calls.rateLimit).toBe(0);
  });

  it('responde 400 ante JSON malformado y 415 ante un tipo de contenido no admitido', async () => {
    const { deps } = setup();
    const malformed = new Request(URL_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"nombre":',
    });
    expect((await handleLeadRequest(malformed, deps)).status).toBe(400);

    const texto = new Request(URL_API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', Accept: 'application/json' },
      body: 'hola',
    });
    expect((await handleLeadRequest(texto, deps)).status).toBe(415);
  });

  it('acepta multipart/form-data como el FormData que envía la isla del formulario', async () => {
    const { deps, calls } = setup();
    const form = new FormData();
    for (const [key, value] of Object.entries(VALID)) form.set(key, value === true ? 'on' : String(value));
    const res = await handleLeadRequest(
      new Request(URL_API, { method: 'POST', headers: { Accept: 'application/json' }, body: form }),
      deps,
    );

    expect(res.status).toBe(200);
    expect(calls.notify[0]!.lead.email).toBe('ana@tienda.co');
  });
});

describe('handleLeadRequest: envío HTML sin JavaScript', () => {
  it('redirige con 303 a /contacto/gracias si se acepta el lead', async () => {
    const { deps } = setup();
    const res = await handleLeadRequest(formRequest(VALID), deps);

    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/contacto/gracias');
  });

  it('redirige a /contacto con el estado y los campos inválidos', async () => {
    const { deps } = setup();
    const res = await handleLeadRequest(formRequest({ ...VALID, email: '', celular: '', autorizacionDatos: false }), deps);

    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('/contacto?estado=error&campos=email,celular,autorizacionDatos#formulario');
  });

  it('usa los estados bloqueado, limite y fallo según el error', async () => {
    const bloqueado = setup();
    const res403 = await handleLeadRequest(formRequest({ ...VALID, 'cf-turnstile-response': 'malo' }), bloqueado.deps);
    expect(res403.headers.get('location')).toBe('/contacto?estado=bloqueado#formulario');

    const limite = setup({ rateLimit: async () => ({ allowed: false, reason: 'window', retryAfterSeconds: 120 }) });
    const res429 = await handleLeadRequest(formRequest(VALID), limite.deps);
    expect(res429.headers.get('location')).toBe('/contacto?estado=limite#formulario');

    const fallo = setup();
    fallo.failNotify({ ok: false, error: { kind: 'timeout' } });
    const res502 = await handleLeadRequest(formRequest(VALID), fallo.deps);
    expect(res502.headers.get('location')).toBe('/contacto?estado=fallo#formulario');
  });
});

describe('formErrorLocation y resolvePaginaOrigen', () => {
  it('solo incluye nombres de campo conocidos en la redirección', () => {
    expect(formErrorLocation('error', ['nombre', 'https://evil.example', 'interes'])).toBe(
      '/contacto?estado=error&campos=nombre,interes#formulario',
    );
  });

  it('acepta rutas del propio sitio y descarta otros orígenes', () => {
    expect(resolvePaginaOrigen('/hardware-pos/combo-1?x=1', null, URL_API)).toBe('/hardware-pos/combo-1?x=1');
    expect(resolvePaginaOrigen('https://evil.example/x', null, URL_API)).toBe(PAGINA_ORIGEN_DESCONOCIDA);
    expect(resolvePaginaOrigen('//evil.example/x', 'https://puntocloud.com.co/blog', URL_API)).toBe('/blog');
    expect(resolvePaginaOrigen('', null, URL_API)).toBe(PAGINA_ORIGEN_DESCONOCIDA);
  });
});

describe('leadsDepsFromEnv', () => {
  it('devuelve un fallo de configuración sin lanzar cuando falta MAIL_API_KEY', async () => {
    const deps = leadsDepsFromEnv({ LEADS_RATE_LIMIT_KV: memoryKV() });
    const lead: LeadInput = {
      nombre: 'Ana',
      email: 'ana@tienda.co',
      interes: 'otro',
      autorizacionDatos: true,
      paginaOrigen: '/',
      turnstileToken: 't',
    };
    expect(await deps.notify(lead, '/', FECHA)).toEqual({ ok: false, error: { kind: 'config' } });
  });

  it('rechaza el token cuando falta TURNSTILE_SECRET_KEY (falla cerrado)', async () => {
    const deps = leadsDepsFromEnv({ LEADS_RATE_LIMIT_KV: memoryKV() });
    const original = console.error;
    console.error = () => undefined;
    try {
      expect(await deps.verifyTurnstile('token', IP, 'puntocloud.com.co')).toMatchObject({
        success: false,
        reason: 'missing-secret',
      });
    } finally {
      console.error = original;
    }
  });
});
