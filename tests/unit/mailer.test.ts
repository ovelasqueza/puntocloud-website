import { describe, expect, it } from 'vitest';
import { site } from '../../src/config/site';
import {
  createHttpMailTransport,
  createMailTransportFromEnv,
  DEFAULT_MAIL_API_URL,
  DEFAULT_MAIL_FROM,
  describeMailError,
  MailTransportError,
  notifyLead,
  resolveMailConfig,
  type FetchLike,
  type MailMessage,
  type MailTransport,
} from '../../src/server/mailer';

const LEAD = {
  nombre: 'Ana Pérez',
  negocio: 'Tienda Ana',
  email: 'ana@example.com',
  celular: '+573001234567',
  ciudad: 'Medellín',
  interes: 'software-pos',
  mensaje: 'Necesito <b>un POS</b>',
  autorizacionDatos: true,
};
const FECHA = new Date(Date.UTC(2026, 0, 15, 17, 30, 0));
const PII = ['Ana', 'ana@example.com', '3001234567', 'Medellín', 'POS', 'secret-key'];

function expectNoPii(text: string) {
  for (const value of PII) expect(text).not.toContain(value);
}

/** `fetch` que registra la petición y responde con el estado indicado. */
function recordingFetch(status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn: FetchLike = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ echo: 'ana@example.com' }), { status });
  };
  return { fetchFn, calls };
}

describe('resolveMailConfig', () => {
  it('usa los valores por defecto cuando solo hay clave', () => {
    expect(resolveMailConfig({ MAIL_API_KEY: 'k' })).toEqual({
      apiKey: 'k',
      endpoint: DEFAULT_MAIL_API_URL,
      from: DEFAULT_MAIL_FROM,
      to: [site.email],
    });
  });

  it('lee destinatarios separados por comas', () => {
    const config = resolveMailConfig({ MAIL_API_KEY: 'k', MAIL_TO: 'a@x.co, b@x.co' });
    expect(config.to).toEqual(['a@x.co', 'b@x.co']);
  });

  it('falla con error de configuración sin exponer valores', () => {
    for (const env of [{}, { MAIL_API_KEY: '  ' }, { MAIL_API_KEY: 'secret-key', MAIL_TO: 'no-es-correo' }, { MAIL_API_KEY: 'secret-key', MAIL_API_URL: 'http://inseguro' }]) {
      try {
        resolveMailConfig(env);
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(MailTransportError);
        expect((error as MailTransportError).kind).toBe('config');
        expectNoPii((error as Error).message);
      }
    }
  });
});

describe('createHttpMailTransport', () => {
  const message: MailMessage = {
    from: 'PuntoCloud <n@puntocloud.com.co>',
    to: ['ventas@puntocloud.com.co'],
    subject: 'Asunto',
    text: 'Cuerpo',
    replyTo: 'ana@example.com',
  };

  it('envía JSON compatible con Resend y la clave en Authorization', async () => {
    const { fetchFn, calls } = recordingFetch(200);
    await createHttpMailTransport({ apiKey: 'secret-key', fetch: fetchFn }).send(message);

    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(DEFAULT_MAIL_API_URL);
    expect(calls[0]!.init.method).toBe('POST');
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe('Bearer secret-key');
    expect(JSON.parse(calls[0]!.init.body as string)).toEqual({
      from: message.from,
      to: message.to,
      subject: 'Asunto',
      text: 'Cuerpo',
      reply_to: 'ana@example.com',
    });
  });

  it('convierte una respuesta no 2xx en error HTTP sin el cuerpo del proveedor', async () => {
    const { fetchFn } = recordingFetch(422);
    const error = await createHttpMailTransport({ apiKey: 'secret-key', fetch: fetchFn })
      .send(message)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(MailTransportError);
    expect((error as MailTransportError).kind).toBe('http');
    expect((error as MailTransportError).status).toBe(422);
    expectNoPii((error as Error).message);
  });

  it('aborta la petición al superar el tiempo límite', async () => {
    const slowFetch: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => reject(new Error('aborted: ana@example.com')));
      });
    const error = await createHttpMailTransport({ apiKey: 'k', fetch: slowFetch, timeoutMs: 20 })
      .send(message)
      .catch((e: unknown) => e);
    expect((error as MailTransportError).kind).toBe('timeout');
    expectNoPii((error as Error).message);
  });

  it('clasifica un fallo de red sin propagar su mensaje', async () => {
    const failingFetch: FetchLike = async () => {
      throw new Error('connect failed for ana@example.com');
    };
    const error = await createHttpMailTransport({ apiKey: 'k', fetch: failingFetch })
      .send(message)
      .catch((e: unknown) => e);
    expect((error as MailTransportError).kind).toBe('network');
    expectNoPii((error as Error).message);
  });
});

describe('notifyLead', () => {
  it('envía el mensaje de buildLeadEmail con reply-to al correo del Lead', async () => {
    const sent: MailMessage[] = [];
    const transport: MailTransport = { send: async (m) => void sent.push(m) };
    const result = await notifyLead(LEAD, '/software-pos', FECHA, {
      transport,
      from: DEFAULT_MAIL_FROM,
      to: ['ventas@puntocloud.com.co'],
    });

    expect(result).toEqual({ ok: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.replyTo).toBe('ana@example.com');
    expect(sent[0]!.subject).toContain('Ana Pérez');
    expect(sent[0]!.text).toContain('Página de origen: /software-pos');
    expect(sent[0]!.text).toContain('15/01/2026 12:30:00 (UTC-5)');
    expect(sent[0]!.text).not.toContain('<b>');
  });

  it('funciona de extremo a extremo con el transporte del entorno', async () => {
    const { fetchFn, calls } = recordingFetch(200);
    const { transport, config } = createMailTransportFromEnv({ MAIL_API_KEY: 'k' }, { fetch: fetchFn });
    const result = await notifyLead(LEAD, '/', FECHA, { transport, from: config.from, to: config.to });
    expect(result).toEqual({ ok: true });
    expect(JSON.parse(calls[0]!.init.body as string).to).toEqual([site.email]);
  });

  it('devuelve un error sin datos personales cuando el transporte falla', async () => {
    const transports: MailTransport[] = [
      { send: async () => Promise.reject(new MailTransportError('http', 500)) },
      { send: async () => Promise.reject(new Error('fallo con ana@example.com')) },
    ];
    for (const transport of transports) {
      const result = await notifyLead(LEAD, '/', FECHA, { transport, from: 'f@x.co', to: ['t@x.co'] });
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      const line = describeMailError(result.error);
      expectNoPii(JSON.stringify(result) + line);
    }
  });
});
