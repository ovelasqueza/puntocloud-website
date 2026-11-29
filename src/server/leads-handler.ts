/**
 * Núcleo del Servicio_Leads (`POST /api/leads`), independiente de Astro y de
 * los bindings de Cloudflare para poder probarlo con dobles inyectados. La ruta
 * `src/pages/api/leads.ts` solo conecta este módulo con `env`.
 *
 * ## Orden de procesamiento (Req. 11.1–11.8, 11.10)
 *
 * 1. Método: solo `POST` (otro método → 405 con `Allow: POST`).
 * 2. Cuerpo: JSON, `application/x-www-form-urlencoded` o `multipart/form-data`,
 *    como máximo `MAX_LEAD_BODY_BYTES` (más → 413; tipo no admitido → 415;
 *    cuerpo ilegible → 400).
 * 3. Límite de tasa por IP (`checkLeadRateLimit`, más de 5 en 10 min → 429).
 * 4. Token de Turnstile (`verifyTurnstile`, falla cerrado → 403).
 * 5. Validación con las reglas compartidas del formulario (`validateLead` →
 *    400 con `errores`).
 * 6. Saneamiento de los valores (`sanitizeLeadField`).
 * 7. Notificación por correo (`notifyLead`; fallo → 502, registrado con
 *    `describeMailError`, sin datos personales).
 * 8. Respuesta 200.
 *
 * ## Dos modos de respuesta (contrato con el Formulario_Contacto)
 *
 * - **JSON** (la petición acepta `application/json` o envía un cuerpo JSON):
 *   200 `{ ok: true }`, 400 `{ ok: false, errores: [{ campo, motivo }] }`,
 *   403 `{ ok: false, error: 'turnstile' }`, 429 `{ ok: false, error: 'limite' }`
 *   con `Retry-After`, 502 `{ ok: false, error: 'notificacion' }`.
 * - **HTML** (envío estándar sin JavaScript, Req. 10.11): redirección 303 a
 *   `/contacto/gracias` si se acepta el lead; si no, a
 *   `/contacto?estado=<estado>[&campos=<campo,campo>]#formulario` con
 *   `estado` = `error` (400), `bloqueado` (403), `limite` (429) o `fallo` (502).
 *   Los destinos son rutas relativas fijas del propio sitio: ningún valor de la
 *   petición decide a dónde se redirige.
 *
 * Todas las respuestas llevan `Cache-Control: no-store`. Los registros nunca
 * incluyen valores del Lead, la IP ni el token.
 */

import { LEAD_FORM_FIELDS, leadFromFormData, validateLead, type FormDataLike, type LeadInput } from '../lib/lead-validation';
import { sanitizeLeadField } from '../lib/sanitize';
import { createMailTransportFromEnv, describeMailError, MailTransportError, notifyLead, type MailEnv, type NotifyLeadResult } from './mailer';
import { checkLeadRateLimit, clientIpFromHeaders, type BurstLimiter, type RateLimitKV, type RateLimitResult } from './rate-limit';
import { verifyTurnstile, type TurnstileResult } from './turnstile';

/** Tamaño máximo del cuerpo de un envío (16 KB). */
export const MAX_LEAD_BODY_BYTES = 16 * 1024;

/** Longitud máxima de la página de origen que se incluye en la notificación. */
export const MAX_PAGINA_ORIGEN_LENGTH = 512;

/** Valor de `paginaOrigen` cuando no se puede determinar. */
export const PAGINA_ORIGEN_DESCONOCIDA = '(desconocida)';

/** Destinos de redirección del modo HTML (rutas relativas del propio sitio). */
export const LEAD_SUCCESS_PATH = '/contacto/gracias';
export const LEAD_FORM_PATH = '/contacto';
export const LEAD_FORM_ANCHOR = '#formulario';

/** Valor de `estado` en la redirección a `/contacto` según el fallo. */
export type LeadErrorState = 'error' | 'bloqueado' | 'limite' | 'fallo';

export interface LeadsHandlerDeps {
  /** Registra el envío de `ip` y decide si se permite (Req. 11.5). */
  rateLimit: (ip: string) => Promise<RateLimitResult>;
  /** Verifica el token antispam; `hostname` es el host que atiende la petición. */
  verifyTurnstile: (token: string, remoteIp: string, hostname: string) => Promise<TurnstileResult>;
  /** Envía la notificación; nunca debe lanzar. */
  notify: (lead: LeadInput, paginaOrigen: string, fecha: Date) => Promise<NotifyLeadResult>;
  /** Reloj; por defecto `new Date()`. */
  now?: () => Date;
  /** Registro de errores sin datos personales; por defecto `console.error`. */
  logError?: (message: string) => void;
  /** Tamaño máximo del cuerpo en bytes; por defecto `MAX_LEAD_BODY_BYTES`. */
  maxBodyBytes?: number;
}

// ---------------------------------------------------------------------------
// Respuestas
// ---------------------------------------------------------------------------

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

function json(status: number, body: unknown, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders },
  });
}

function redirect(location: string): Response {
  return new Response(null, { status: 303, headers: { ...BASE_HEADERS, Location: location } });
}

/**
 * Ruta de vuelta al formulario con el estado del error. Solo admite nombres de
 * `LEAD_FORM_FIELDS`, así que la URL no puede contener valores del Visitante.
 */
export function formErrorLocation(estado: LeadErrorState, campos: readonly string[] = []): string {
  const validos = LEAD_FORM_FIELDS.filter((campo) => campos.includes(campo));
  const query = validos.length > 0 ? `estado=${estado}&campos=${validos.join(',')}` : `estado=${estado}`;
  return `${LEAD_FORM_PATH}?${query}${LEAD_FORM_ANCHOR}`;
}

type Mode = 'json' | 'html';

function mediaType(header: string | null): string {
  return (header ?? '').split(';')[0]!.trim().toLowerCase();
}

/** JSON si el cliente acepta JSON o envía un cuerpo JSON; si no, HTML. */
export function responseMode(request: Request): Mode {
  const accept = (request.headers.get('accept') ?? '').toLowerCase();
  if (accept.includes('application/json')) return 'json';
  return mediaType(request.headers.get('content-type')) === 'application/json' ? 'json' : 'html';
}

// ---------------------------------------------------------------------------
// Lectura del cuerpo
// ---------------------------------------------------------------------------

type BodyResult =
  | { ok: true; data: FormDataLike }
  | { ok: false; status: 400 | 413 | 415 };

/** Lee el cuerpo sin superar `max` bytes; `null` si lo supera. */
async function readCapped(request: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const declared = request.headers.get('content-length');
  if (declared !== null && Number(declared) > max) return null;
  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * Adapta un objeto JSON a la interfaz de `FormData` para que la conversión sea
 * la misma que la del formulario (`leadFromFormData`). Los booleanos se pasan
 * como `'true'`/`''` (casilla marcada o no); otros tipos se ignoran.
 */
function jsonAsFormData(value: Record<string, unknown>): FormDataLike {
  return {
    get(name) {
      if (!Object.prototype.hasOwnProperty.call(value, name)) return null;
      const field = value[name];
      if (typeof field === 'string') return field;
      if (typeof field === 'boolean') return field ? 'true' : '';
      return null;
    },
  };
}

async function parseBody(request: Request, maxBytes: number): Promise<BodyResult> {
  const type = mediaType(request.headers.get('content-type'));
  if (type !== 'application/json' && type !== 'application/x-www-form-urlencoded' && type !== 'multipart/form-data') {
    return { ok: false, status: 415 };
  }

  let bytes: Uint8Array<ArrayBuffer> | null;
  try {
    bytes = await readCapped(request, maxBytes);
  } catch {
    return { ok: false, status: 400 };
  }
  if (bytes === null) return { ok: false, status: 413 };

  try {
    if (type === 'application/json') {
      const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return { ok: false, status: 400 };
      }
      return { ok: true, data: jsonAsFormData(parsed as Record<string, unknown>) };
    }
    if (type === 'application/x-www-form-urlencoded') {
      return { ok: true, data: new URLSearchParams(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) };
    }
    // multipart/form-data: se delega el análisis en `Response.formData()`,
    // conservando la cabecera original con el `boundary`.
    const formData = await new Response(bytes, {
      headers: { 'Content-Type': request.headers.get('content-type') ?? '' },
    }).formData();
    return { ok: true, data: formData };
  } catch {
    return { ok: false, status: 400 };
  }
}

// ---------------------------------------------------------------------------
// Página de origen y saneamiento
// ---------------------------------------------------------------------------

/** Ruta relativa del propio sitio (`/…`), sin esquema ni host. */
function sameSitePath(url: URL, requestOrigin: string): string | null {
  return url.origin === requestOrigin ? `${url.pathname}${url.search}` : null;
}

/**
 * Página de origen para la notificación: el campo oculto `paginaOrigen` si es
 * una ruta del propio sitio; si no, la ruta del `Referer` del mismo origen; si
 * no, `PAGINA_ORIGEN_DESCONOCIDA`. Nunca devuelve URL de otros sitios.
 */
export function resolvePaginaOrigen(campo: string, referer: string | null, requestUrl: string): string {
  const origin = new URL(requestUrl).origin;
  const candidates = [campo.trim(), referer?.trim() ?? ''];
  for (const candidate of candidates) {
    if (candidate === '') continue;
    try {
      // Una ruta relativa se resuelve contra el origen de la petición; `//host`
      // o una URL absoluta de otro origen se descartan.
      const path = sameSitePath(new URL(candidate, origin), origin);
      if (path !== null && path.startsWith('/')) return path.slice(0, MAX_PAGINA_ORIGEN_LENGTH);
    } catch {
      // URL inválida: se prueba el siguiente candidato.
    }
  }
  return PAGINA_ORIGEN_DESCONOCIDA;
}

/** Copia del lead con todos los textos saneados (Req. 11.10). */
export function sanitizeLead(lead: LeadInput): LeadInput {
  const clean: LeadInput = {
    ...lead,
    nombre: sanitizeLeadField(lead.nombre),
    paginaOrigen: sanitizeLeadField(lead.paginaOrigen),
  };
  for (const campo of ['negocio', 'email', 'celular', 'ciudad', 'producto'] as const) {
    const value = lead[campo];
    if (value !== undefined) clean[campo] = sanitizeLeadField(value);
  }
  if (lead.mensaje !== undefined) clean.mensaje = sanitizeLeadField(lead.mensaje, { multiline: true });
  return clean;
}

// ---------------------------------------------------------------------------
// Manejador
// ---------------------------------------------------------------------------

/** Atiende una petición a `/api/leads` según el contrato del módulo. */
export async function handleLeadRequest(request: Request, deps: LeadsHandlerDeps): Promise<Response> {
  const logError = deps.logError ?? ((message: string) => console.error(message));
  const now = deps.now ?? (() => new Date());

  if (request.method !== 'POST') {
    return json(405, { ok: false, error: 'metodo' }, { Allow: 'POST' });
  }

  const mode = responseMode(request);

  // 1. Cuerpo.
  const body = await parseBody(request, deps.maxBodyBytes ?? MAX_LEAD_BODY_BYTES);
  if (!body.ok) {
    if (mode === 'html') return redirect(formErrorLocation('error'));
    const error = body.status === 413 ? 'tamano' : body.status === 415 ? 'tipo' : 'cuerpo';
    return json(body.status, { ok: false, error });
  }
  const values = leadFromFormData(body.data);

  // 2. Límite de tasa.
  const ip = clientIpFromHeaders(request.headers);
  const rate = await deps.rateLimit(ip);
  if (!rate.allowed) {
    if (mode === 'html') return redirect(formErrorLocation('limite'));
    return json(429, { ok: false, error: 'limite' }, { 'Retry-After': String(rate.retryAfterSeconds) });
  }

  // 3. Verificador_Antispam (falla cerrado).
  const hostname = new URL(request.url).hostname;
  const turnstile = await deps.verifyTurnstile(values.turnstileToken, ip, hostname);
  if (!turnstile.success) {
    if (mode === 'html') return redirect(formErrorLocation('bloqueado'));
    return json(403, { ok: false, error: 'turnstile' });
  }

  // 4. Validación con las reglas compartidas del formulario.
  const result = validateLead(values);
  if (!result.ok) {
    if (mode === 'html') {
      return redirect(formErrorLocation('error', result.errores.map((e) => e.campo)));
    }
    return json(400, { ok: false, errores: result.errores });
  }

  // 5. Saneamiento y página de origen.
  const lead = sanitizeLead(result.lead);
  const paginaOrigen = resolvePaginaOrigen(lead.paginaOrigen, request.headers.get('referer'), request.url);

  // 6. Notificación.
  const notified = await deps.notify(lead, paginaOrigen, now());
  if (!notified.ok) {
    logError(describeMailError(notified.error));
    if (mode === 'html') return redirect(formErrorLocation('fallo'));
    return json(502, { ok: false, error: 'notificacion' });
  }

  if (mode === 'html') return redirect(LEAD_SUCCESS_PATH);
  return json(200, { ok: true });
}

// ---------------------------------------------------------------------------
// Conexión con el entorno del Worker
// ---------------------------------------------------------------------------

/** Bindings y secretos que usa el Servicio_Leads (ver `wrangler.jsonc`). */
export interface LeadsEnv extends MailEnv {
  LEADS_RATE_LIMIT_KV: RateLimitKV;
  LEADS_BURST_LIMITER?: BurstLimiter;
  TURNSTILE_SECRET_KEY?: string;
}

/**
 * Claves secretas de prueba de Turnstile. Siteverify devuelve para ellas el
 * hostname `example.com`, por lo que con estas claves no se comprueba el host.
 * https://developers.cloudflare.com/turnstile/troubleshooting/testing/
 */
const TURNSTILE_TEST_SECRETS = new Set([
  '1x0000000000000000000000000000000AA',
  '2x0000000000000000000000000000000AA',
  '3x0000000000000000000000000000000AA',
]);

/** Dependencias reales a partir del entorno del Worker. */
export function leadsDepsFromEnv(env: LeadsEnv): LeadsHandlerDeps {
  return {
    rateLimit: (ip) =>
      checkLeadRateLimit(ip, {
        kv: env.LEADS_RATE_LIMIT_KV,
        ...(env.LEADS_BURST_LIMITER && { burstLimiter: env.LEADS_BURST_LIMITER }),
      }),
    verifyTurnstile: (token, remoteIp, hostname) => {
      const secret = env.TURNSTILE_SECRET_KEY;
      const isTestSecret = secret !== undefined && TURNSTILE_TEST_SECRETS.has(secret.trim());
      return verifyTurnstile(token, {
        secret,
        remoteIp,
        // El token debe haberse emitido en el mismo host que recibe el envío
        // (producción o vista previa).
        ...(!isTestSecret && { expectedHostnames: [hostname] }),
      });
    },
    notify: async (lead, paginaOrigen, fecha) => {
      let mail: ReturnType<typeof createMailTransportFromEnv>;
      try {
        mail = createMailTransportFromEnv(env);
      } catch (error) {
        const kind = error instanceof MailTransportError ? error.kind : 'config';
        return { ok: false, error: { kind } };
      }
      return notifyLead(lead, paginaOrigen, fecha, {
        transport: mail.transport,
        from: mail.config.from,
        to: mail.config.to,
      });
    },
  };
}
