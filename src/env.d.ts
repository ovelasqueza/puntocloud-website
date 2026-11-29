/**
 * Tipos del entorno del Worker de Cloudflare (bindings, variables y secretos de
 * `wrangler.jsonc`). Con `@astrojs/cloudflare` v13+ las rutas bajo demanda leen
 * el entorno con `import { env } from 'cloudflare:workers'`
 * (`Astro.locals.runtime.env` ya no existe).
 *
 * Se declaran a mano solo los bindings que usa el sitio, con las interfaces
 * mínimas de `src/server`, para no depender de los tipos completos del runtime
 * (`wrangler types`), que chocan con los de `lib.dom`.
 */

interface Env {
  /** KV del límite de tasa del Servicio_Leads (`rl:lead:<ip>`). */
  LEADS_RATE_LIMIT_KV: import('./server/rate-limit').RateLimitKV;
  /** Rate Limiting nativo (60 peticiones / 60 s) como protección de ráfaga. */
  LEADS_BURST_LIMITER?: import('./server/rate-limit').BurstLimiter;
  /** Secreto: clave secreta de Turnstile. */
  TURNSTILE_SECRET_KEY?: string;
  /** Secreto: credencial del proveedor de correo. */
  MAIL_API_KEY?: string;
  /** Variable opcional: endpoint HTTP del proveedor de correo. */
  MAIL_API_URL?: string;
  /** Variable opcional: remitente verificado. */
  MAIL_FROM?: string;
  /** Variable opcional: destinatarios separados por comas. */
  MAIL_TO?: string;
}

declare module 'cloudflare:workers' {
  export const env: Env;
}
