/**
 * Verificador_Antispam del Servicio_Leads: Cloudflare Turnstile (Req. 11.3,
 * 11.4, 11.9).
 *
 * El Servicio_Leads llama a `verifyTurnstile` antes de procesar cada envío. La
 * verificación hace `POST` a siteverify con:
 *
 * - `secret`: la clave secreta, leída del secreto de Cloudflare
 *   `TURNSTILE_SECRET_KEY` (nunca del repositorio, Req. 11.9 y 26.3);
 * - `response`: el token que el widget añade al formulario
 *   (`cf-turnstile-response`);
 * - `remoteip`: la IP del visitante (`CF-Connecting-IP`), opcional.
 *
 * ## Falla cerrado
 *
 * El envío solo se acepta cuando siteverify responde `success: true` (y, si se
 * configuran, coinciden el `hostname` y la `action`). Cualquier otra situación
 * devuelve `{ success: false }` y el Servicio_Leads responde HTTP 403:
 *
 * - token ausente, vacío o de más de 2048 caracteres (límite de Turnstile): se
 *   rechaza sin llamar a la API;
 * - secreto no configurado (error de despliegue): se rechaza y se registra;
 * - error de red, tiempo límite agotado, respuesta HTTP no 2xx o cuerpo que no
 *   es JSON válido: se rechaza y se registra.
 *
 * La función nunca lanza. Los registros no incluyen el token, el secreto ni la
 * IP; solo el tipo de error y los códigos de error de Turnstile.
 */

/** Endpoint de verificación de Turnstile. */
export const TURNSTILE_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Longitud máxima de un token de Turnstile. */
export const TURNSTILE_TOKEN_MAX_LENGTH = 2048;

/**
 * Tiempo límite por defecto de la llamada a siteverify, en milisegundos. Deja
 * margen para el correo dentro de los 5 s de respuesta del Req. 11.7.
 */
export const TURNSTILE_DEFAULT_TIMEOUT_MS = 3000;

/** Firma mínima de `fetch` que usa este módulo (inyectable en pruebas). */
export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export type TurnstileFailureReason =
  /** Token ausente, vacío o demasiado largo; no se llama a la API. */
  | 'missing-token'
  /** `TURNSTILE_SECRET_KEY` no configurado. */
  | 'missing-secret'
  /** Siteverify respondió `success: false`. */
  | 'invalid-token'
  /** El token es válido pero se emitió para otro hostname. */
  | 'hostname-mismatch'
  /** El token es válido pero se emitió para otra acción del widget. */
  | 'action-mismatch'
  /** Error de red, tiempo límite, HTTP no 2xx o cuerpo no interpretable. */
  | 'network-error';

export type TurnstileResult =
  | { success: true; hostname?: string; action?: string }
  | { success: false; reason: TurnstileFailureReason; errorCodes: string[] };

export interface TurnstileDeps {
  /** Clave secreta (`env.TURNSTILE_SECRET_KEY`). */
  secret: string | undefined;
  /** IP del visitante para `remoteip`; se omite si es `'unknown'` o vacía. */
  remoteIp?: string;
  /** `fetch` a usar; por defecto el global. */
  fetch?: FetchLike;
  /** Tiempo límite en milisegundos; por defecto 3000. */
  timeoutMs?: number;
  /** Si se indican, el `hostname` devuelto por siteverify debe ser uno de estos. */
  expectedHostnames?: readonly string[];
  /** Si se indica, la `action` devuelta por siteverify debe coincidir. */
  expectedAction?: string;
  /** Registro de errores; recibe mensajes sin datos personales. */
  logError?: (message: string) => void;
}

/** Forma de la respuesta de siteverify (solo los campos que se usan). */
interface SiteverifyResponse {
  success: boolean;
  'error-codes'?: unknown;
  hostname?: unknown;
  action?: unknown;
}

/** Códigos de siteverify que indican un fallo de configuración o del servicio. */
const CONFIG_ERROR_CODES = new Set(['missing-input-secret', 'invalid-input-secret', 'bad-request', 'internal-error']);

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

function toErrorCodes(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((code): code is string => typeof code === 'string') : [];
}

function isSiteverifyResponse(value: unknown): value is SiteverifyResponse {
  return typeof value === 'object' && value !== null && typeof (value as SiteverifyResponse).success === 'boolean';
}

function fail(reason: TurnstileFailureReason, errorCodes: string[] = []): TurnstileResult {
  return { success: false, reason, errorCodes };
}

/**
 * Verifica `token` contra siteverify. Devuelve `{ success: true }` solo si
 * Turnstile confirma el token; en cualquier otro caso `{ success: false }` con
 * el motivo (falla cerrado). Nunca lanza.
 */
export async function verifyTurnstile(token: string | null | undefined, deps: TurnstileDeps): Promise<TurnstileResult> {
  const logError = deps.logError ?? ((message: string) => console.error(message));
  const doFetch: FetchLike = deps.fetch ?? ((input, init) => fetch(input, init));
  const timeoutMs = deps.timeoutMs ?? TURNSTILE_DEFAULT_TIMEOUT_MS;

  const response = typeof token === 'string' ? token.trim() : '';
  if (response === '' || response.length > TURNSTILE_TOKEN_MAX_LENGTH) {
    return fail('missing-token');
  }

  const secret = deps.secret?.trim();
  if (!secret) {
    logError('turnstile: TURNSTILE_SECRET_KEY no está configurado; se rechaza el envío');
    return fail('missing-secret');
  }

  const body = new URLSearchParams({ secret, response });
  const remoteIp = deps.remoteIp?.trim();
  if (remoteIp && remoteIp !== 'unknown') {
    body.set('remoteip', remoteIp);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let data: unknown;
  try {
    const res = await doFetch(TURNSTILE_SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
      signal: controller.signal,
    });
    if (!res.ok) {
      logError(`turnstile: siteverify respondió HTTP ${res.status}; se rechaza el envío`);
      return fail('network-error');
    }
    data = await res.json();
  } catch (error) {
    const kind = controller.signal.aborted ? 'tiempo límite agotado' : errorName(error);
    logError(`turnstile: fallo al llamar a siteverify (${kind}); se rechaza el envío`);
    return fail('network-error');
  } finally {
    clearTimeout(timer);
  }

  if (!isSiteverifyResponse(data)) {
    logError('turnstile: respuesta de siteverify no interpretable; se rechaza el envío');
    return fail('network-error');
  }

  const errorCodes = toErrorCodes(data['error-codes']);
  if (!data.success) {
    // Códigos de configuración (secreto inválido, petición mal formada) indican
    // un problema propio, no del visitante: se registran para diagnosticarlos.
    if (errorCodes.some((code) => CONFIG_ERROR_CODES.has(code))) {
      logError(`turnstile: siteverify rechazó la petición (${errorCodes.join(', ')})`);
    }
    return fail('invalid-token', errorCodes);
  }

  const hostname = typeof data.hostname === 'string' ? data.hostname : undefined;
  const action = typeof data.action === 'string' ? data.action : undefined;

  if (deps.expectedHostnames && deps.expectedHostnames.length > 0) {
    const allowed = deps.expectedHostnames.map((h) => h.toLowerCase());
    if (!hostname || !allowed.includes(hostname.toLowerCase())) {
      return fail('hostname-mismatch', errorCodes);
    }
  }

  if (deps.expectedAction !== undefined && action !== deps.expectedAction) {
    return fail('action-mismatch', errorCodes);
  }

  return { success: true, ...(hostname !== undefined && { hostname }), ...(action !== undefined && { action }) };
}
