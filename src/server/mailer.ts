/**
 * Notificador_Leads (Req. 11.6, 11.9).
 *
 * Envía al correo comercial de PuntoCloud el mensaje que construye
 * `buildLeadEmail` (`src/lib/lead-notification.ts`): todos los campos del Lead
 * saneados, la página de origen y la fecha y hora de Colombia (UTC-5).
 *
 * ## Proveedor de correo (marcador)
 *
 * El cliente aún no ha elegido proveedor. El envío pasa por la interfaz
 * `MailTransport` y la implementación por defecto es un adaptador HTTP con
 * `fetch` compatible con la API de Resend (`POST` JSON con
 * `{ from, to, subject, text, reply_to }` y `Authorization: Bearer <clave>`).
 * Cualquier proveedor con una API equivalente sirve cambiando `MAIL_API_URL`.
 *
 * Configuración desde el entorno del Worker (Req. 11.9):
 *
 * | Variable       | Tipo     | Uso                                                        |
 * | -------------- | -------- | ---------------------------------------------------------- |
 * | `MAIL_API_KEY` | secreto  | Credencial del proveedor (`wrangler secret put`). Obligatoria. |
 * | `MAIL_API_URL` | variable | Endpoint HTTP. Por defecto `DEFAULT_MAIL_API_URL` (Resend). |
 * | `MAIL_FROM`    | variable | Remitente verificado en el proveedor. Por defecto `DEFAULT_MAIL_FROM`. |
 * | `MAIL_TO`      | variable | Destinatarios separados por comas. Por defecto `site.emails.ventas`. |
 *
 * ## Cambiar de proveedor
 *
 * Basta con escribir otro objeto que implemente `MailTransport` y pasarlo a
 * `notifyLead` en lugar del que devuelve `createMailTransportFromEnv`. Por
 * ejemplo, con el binding de Cloudflare Email Service (`send_email` en
 * `wrangler.jsonc`, con el remitente y el destino verificados):
 *
 * ```ts
 * const transport: MailTransport = {
 *   async send(message) {
 *     try {
 *       await env.LEADS_EMAIL.send({
 *         from: message.from, to: message.to, subject: message.subject, text: message.text,
 *       });
 *     } catch {
 *       throw new MailTransportError('network'); // sin el detalle del proveedor
 *     }
 *   },
 * };
 * ```
 *
 * Reglas para cualquier adaptador: no leer credenciales del código, lanzar solo
 * `MailTransportError` y no copiar en el error la respuesta del proveedor, que
 * puede repetir direcciones o contenido del Lead.
 *
 * ## Errores sin datos personales
 *
 * `notifyLead` nunca lanza: devuelve `{ ok: false, error }` con un `kind` y, si
 * aplica, el código HTTP del proveedor. `describeMailError` produce una línea
 * apta para el registro de la función (Req. 11.8). Ninguno de los dos incluye
 * campos del Lead, direcciones de correo ni la clave del proveedor.
 */

import { site } from '../config/site';
import { buildLeadEmail, type LeadNotificationInput } from '../lib/lead-notification';

/** Endpoint por defecto: API de envío de Resend. TODO(cliente): confirmar proveedor. */
export const DEFAULT_MAIL_API_URL = 'https://api.resend.com/emails';

/** Remitente por defecto. TODO(cliente): usar una dirección verificada en el proveedor. */
export const DEFAULT_MAIL_FROM = 'PuntoCloud <ventas@puntocloud.com.co>';

/**
 * Tiempo límite de la petición al proveedor. Deja margen para el resto del
 * procesamiento dentro de los 5 s que exige el Req. 11.7.
 */
export const DEFAULT_MAIL_TIMEOUT_MS = 3500;

/** Mensaje listo para enviar, independiente del proveedor. */
export interface MailMessage {
  from: string;
  to: string[];
  subject: string;
  /** Cuerpo en texto plano. */
  text: string;
  /** Dirección a la que responde el equipo comercial (correo del Lead). */
  replyTo?: string;
}

/** Transporte de correo. Debe lanzar `MailTransportError` si el envío falla. */
export interface MailTransport {
  send(message: MailMessage): Promise<void>;
}

/** Categoría del fallo, sin datos personales. */
export type MailErrorKind = 'config' | 'timeout' | 'network' | 'http';

/**
 * Error del Notificador_Leads. El mensaje es fijo por categoría: nunca incluye
 * campos del Lead, direcciones ni la respuesta del proveedor.
 */
export class MailTransportError extends Error {
  readonly kind: MailErrorKind;
  /** Código HTTP del proveedor cuando `kind === 'http'`. */
  readonly status?: number;

  constructor(kind: MailErrorKind, status?: number) {
    super(
      kind === 'http' && status !== undefined
        ? `mailer: el proveedor respondió HTTP ${status}`
        : `mailer: fallo de tipo ${kind}`,
    );
    this.name = 'MailTransportError';
    this.kind = kind;
    if (status !== undefined) this.status = status;
  }
}

/** Entorno del Worker que lee este módulo. */
export interface MailEnv {
  MAIL_API_KEY?: string;
  MAIL_API_URL?: string;
  MAIL_FROM?: string;
  MAIL_TO?: string;
}

export interface MailConfig {
  apiKey: string;
  endpoint: string;
  from: string;
  to: string[];
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface HttpMailTransportOptions {
  apiKey: string;
  endpoint?: string;
  /** `fetch` inyectable; por defecto el global. */
  fetch?: FetchLike;
  timeoutMs?: number;
}

function nonEmpty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** Dirección simple `local@dominio` sin espacios ni caracteres de control. */
const SIMPLE_EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/;

/**
 * Lee la configuración del correo desde el entorno (Req. 11.9). Lanza
 * `MailTransportError('config')` si falta la clave o no hay destinatarios
 * válidos; el error no contiene valores del entorno.
 */
export function resolveMailConfig(env: MailEnv): MailConfig {
  const apiKey = nonEmpty(env.MAIL_API_KEY);
  if (!apiKey) throw new MailTransportError('config');

  const endpoint = nonEmpty(env.MAIL_API_URL) ?? DEFAULT_MAIL_API_URL;
  if (!endpoint.startsWith('https://')) throw new MailTransportError('config');

  const to = (nonEmpty(env.MAIL_TO) ?? site.emails.ventas)
    .split(',')
    .map((address) => address.trim())
    .filter((address) => address !== '');
  if (to.length === 0 || !to.every((address) => SIMPLE_EMAIL.test(address))) {
    throw new MailTransportError('config');
  }

  return { apiKey, endpoint, from: nonEmpty(env.MAIL_FROM) ?? DEFAULT_MAIL_FROM, to };
}

/**
 * Adaptador HTTP compatible con la API de Resend. Considera exitoso cualquier
 * 2xx; no lee el cuerpo de la respuesta para no arrastrar datos al error.
 */
export function createHttpMailTransport(options: HttpMailTransportOptions): MailTransport {
  const endpoint = options.endpoint ?? DEFAULT_MAIL_API_URL;
  const doFetch: FetchLike = options.fetch ?? ((input, init) => fetch(input, init));
  const timeoutMs = options.timeoutMs ?? DEFAULT_MAIL_TIMEOUT_MS;

  return {
    async send(message) {
      const payload: Record<string, unknown> = {
        from: message.from,
        to: message.to,
        subject: message.subject,
        text: message.text,
      };
      if (message.replyTo) payload.reply_to = message.replyTo;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let response: Response;
      try {
        response = await doFetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
      } catch {
        throw new MailTransportError(controller.signal.aborted ? 'timeout' : 'network');
      } finally {
        clearTimeout(timer);
      }

      // Libera la conexión sin leer el contenido.
      await response.body?.cancel().catch(() => undefined);
      if (!response.ok) throw new MailTransportError('http', response.status);
    },
  };
}

/** Transporte por defecto a partir del entorno del Worker. */
export function createMailTransportFromEnv(
  env: MailEnv,
  options: { fetch?: FetchLike; timeoutMs?: number } = {},
): { transport: MailTransport; config: MailConfig } {
  const config = resolveMailConfig(env);
  const transport = createHttpMailTransport({
    apiKey: config.apiKey,
    endpoint: config.endpoint,
    ...options,
  });
  return { transport, config };
}

export interface NotifyLeadDeps {
  transport: MailTransport;
  from: string;
  to: string[];
}

export type NotifyLeadResult =
  | { ok: true }
  | { ok: false; error: { kind: MailErrorKind; status?: number } };

/**
 * Construye la notificación con `buildLeadEmail` y la envía. Nunca lanza; el
 * error devuelto no contiene datos personales.
 */
export async function notifyLead(
  lead: LeadNotificationInput,
  paginaOrigen: string,
  fecha: Date,
  deps: NotifyLeadDeps,
): Promise<NotifyLeadResult> {
  try {
    const { asunto, cuerpo } = buildLeadEmail(lead, paginaOrigen, fecha);
    const email = lead.email?.trim();
    const message: MailMessage = { from: deps.from, to: deps.to, subject: asunto, text: cuerpo };
    if (email && SIMPLE_EMAIL.test(email)) message.replyTo = email;

    await deps.transport.send(message);
    return { ok: true };
  } catch (error) {
    if (error instanceof MailTransportError) {
      return {
        ok: false,
        error: error.status === undefined ? { kind: error.kind } : { kind: error.kind, status: error.status },
      };
    }
    // Error inesperado (adaptador que no respeta el contrato): se descarta el
    // mensaje original porque podría contener datos del Lead.
    return { ok: false, error: { kind: 'network' } };
  }
}

/** Línea de registro sin datos personales para un fallo de `notifyLead`. */
export function describeMailError(error: { kind: MailErrorKind; status?: number }): string {
  return error.status === undefined
    ? `mailer: fallo al enviar la notificación del lead (${error.kind})`
    : `mailer: fallo al enviar la notificación del lead (${error.kind}, HTTP ${error.status})`;
}
