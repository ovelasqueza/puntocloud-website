/**
 * Límite de tasa del Servicio_Leads (Req. 11.5).
 *
 * Dos niveles:
 *
 * 1. **Ráfaga (binding nativo `LEADS_BURST_LIMITER`, 60 peticiones / 60 s por
 *    IP).** Es local a cada ubicación de Cloudflare y muy barato; corta
 *    inundaciones antes de tocar KV.
 * 2. **Ventana de 10 minutos (KV `LEADS_RATE_LIMIT_KV`).** El binding nativo
 *    solo admite periodos de 10 o 60 s, así que la regla "más de 5 envíos por IP
 *    en 10 minutos → HTTP 429" se implementa con un contador en KV bajo la clave
 *    `rl:lead:<ip>`. Se aceptan los cinco primeros envíos de la ventana y se
 *    rechaza a partir del sexto.
 *
 * ## Ventana fija con inicio explícito
 *
 * El valor guardado es `{ count, windowStart }` (JSON). La ventana dura
 * exactamente 600 s desde el primer envío y no se alarga con cada escritura:
 * cada `put` usa como `expirationTtl` el tiempo restante de la ventana, no 600 s
 * fijos. Además, la caducidad se comprueba en código con `windowStart`, por dos
 * motivos:
 *
 * - KV exige `expirationTtl >= 60` s. Cuando faltan menos de 60 s para cerrar la
 *   ventana se escribe con TTL 60 y la clave puede sobrevivir unos segundos más;
 *   el código ignora ese valor caducado y abre una ventana nueva.
 * - KV es *eventualmente consistente*: una escritura puede tardar hasta ~60 s en
 *   verse desde otras ubicaciones y la lectura-modificación-escritura no es
 *   atómica. Dos envíos simultáneos pueden leer el mismo contador, y un atacante
 *   repartido entre ubicaciones puede superar el límite por unos pocos envíos.
 *   Para un formulario de contacto protegido además por Turnstile es aceptable;
 *   un límite estricto requeriría un Durable Object.
 *
 * Los envíos rechazados no incrementan el contador: no hace falta para decidir
 * y evita escrituras (KV admite como mucho una escritura por segundo por clave).
 *
 * ## Fallo abierto ante errores de KV o del binding
 *
 * Si KV o el binding nativo fallan, el envío **se permite** y se registra el
 * error sin la IP. El diseño define el fallo cerrado solo para el
 * Verificador_Antispam (Turnstile, HTTP 403), que sigue protegiendo cada envío;
 * el límite de tasa es una defensa secundaria y bloquear todos los leads por una
 * incidencia de KV costaría más que dejar pasar algún envío extra.
 */

/** Subconjunto de `KVNamespace` que usa este módulo (inyectable en pruebas). */
export interface RateLimitKV {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}

/** Subconjunto del binding nativo de Rate Limiting de Workers. */
export interface BurstLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** Envíos aceptados por IP dentro de la ventana; el siguiente recibe HTTP 429. */
export const LEAD_RATE_LIMIT_MAX = 5;

/** Duración de la ventana en segundos (10 minutos). */
export const LEAD_RATE_LIMIT_WINDOW_SECONDS = 600;

/** TTL mínimo que acepta Cloudflare KV en `expirationTtl`. */
export const KV_MIN_EXPIRATION_TTL_SECONDS = 60;

/** Prefijo de las claves de KV del límite de tasa. */
export const LEAD_RATE_LIMIT_KEY_PREFIX = 'rl:lead:';

export type RateLimitResult =
  | { allowed: true }
  | {
      allowed: false;
      /** `burst`: binding nativo; `window`: más de 5 envíos en 10 minutos. */
      reason: 'burst' | 'window';
      /** Segundos sugeridos para la cabecera `Retry-After`. */
      retryAfterSeconds: number;
    };

export interface RateLimitDeps {
  kv: RateLimitKV;
  /** Opcional: sin binding (por ejemplo, en desarrollo) solo se aplica KV. */
  burstLimiter?: BurstLimiter;
  /** Reloj en milisegundos; por defecto `Date.now`. */
  now?: () => number;
  /** Registro de errores; recibe mensajes sin datos personales. */
  logError?: (message: string) => void;
}

interface WindowState {
  count: number;
  /** Inicio de la ventana en milisegundos desde la época Unix. */
  windowStart: number;
}

/** Clave de KV para una IP: `rl:lead:<ip>`. */
export function rateLimitKey(ip: string): string {
  return `${LEAD_RATE_LIMIT_KEY_PREFIX}${ip.trim().toLowerCase()}`;
}

/**
 * IP del cliente según Cloudflare (`CF-Connecting-IP`). Cloudflare sobrescribe
 * esta cabecera en el borde, así que no la puede falsear el cliente. Sin ella
 * (solo fuera de Cloudflare) se devuelve `'unknown'` y todos esos envíos
 * comparten contador.
 */
export function clientIpFromHeaders(headers: Headers): string {
  const ip = headers.get('cf-connecting-ip')?.trim();
  return ip ? ip : 'unknown';
}

function parseState(raw: string | null): WindowState | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === 'object' &&
      value !== null &&
      Number.isInteger((value as WindowState).count) &&
      (value as WindowState).count >= 0 &&
      Number.isFinite((value as WindowState).windowStart)
    ) {
      return { count: (value as WindowState).count, windowStart: (value as WindowState).windowStart };
    }
  } catch {
    // Valor corrupto: se trata como si no existiera.
  }
  return null;
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : typeof error;
}

/**
 * Registra un envío de `ip` y decide si se permite.
 *
 * Devuelve `{ allowed: false, reason: 'window' }` a partir del sexto envío en la
 * misma ventana de 10 minutos y `{ allowed: false, reason: 'burst' }` si el
 * binding nativo rechaza la petición. Nunca lanza: ante errores de KV o del
 * binding permite el envío (fallo abierto, ver la cabecera del módulo).
 */
export async function checkLeadRateLimit(ip: string, deps: RateLimitDeps): Promise<RateLimitResult> {
  const now = deps.now ?? Date.now;
  const logError = deps.logError ?? ((message: string) => console.error(message));
  const key = rateLimitKey(ip);

  if (deps.burstLimiter) {
    try {
      const { success } = await deps.burstLimiter.limit({ key });
      if (!success) {
        return { allowed: false, reason: 'burst', retryAfterSeconds: 60 };
      }
    } catch (error) {
      logError(`rate-limit: fallo del limitador de ráfaga (${errorName(error)}); se permite el envío`);
    }
  }

  try {
    const nowMs = now();
    const windowMs = LEAD_RATE_LIMIT_WINDOW_SECONDS * 1000;
    const stored = parseState(await deps.kv.get(key));
    const current =
      stored && nowMs >= stored.windowStart && nowMs - stored.windowStart < windowMs
        ? stored
        : { count: 0, windowStart: nowMs };

    const remainingSeconds = Math.ceil((current.windowStart + windowMs - nowMs) / 1000);

    if (current.count >= LEAD_RATE_LIMIT_MAX) {
      return { allowed: false, reason: 'window', retryAfterSeconds: Math.max(1, remainingSeconds) };
    }

    const next: WindowState = { count: current.count + 1, windowStart: current.windowStart };
    await deps.kv.put(key, JSON.stringify(next), {
      expirationTtl: Math.max(KV_MIN_EXPIRATION_TTL_SECONDS, remainingSeconds),
    });
    return { allowed: true };
  } catch (error) {
    logError(`rate-limit: fallo de KV (${errorName(error)}); se permite el envío`);
    return { allowed: true };
  }
}
