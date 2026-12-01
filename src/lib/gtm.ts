/**
 * Google Tag Manager (Google Analytics) con Modo de consentimiento v2.
 *
 * - El contenedor solo se carga en el dominio de producción
 *   (`PUBLIC_SITE_HOST=puntocloud.com.co`): vistas previas, `*.workers.dev` y
 *   desarrollo local no envían datos ni ensucian las métricas.
 * - Antes de cargar GTM se fija el consentimiento por defecto en `denied`
 *   (analítica y publicidad). Así, sin aceptación, Google no escribe cookies
 *   (Req. 13.5) y solo recibe señales sin identificadores.
 * - Si el visitante ya aceptó (clave `pc_consent` de `localStorage`, mismo
 *   contrato que el Banner_Consentimiento), se concede `analytics_storage`.
 * - El evento `pc:consent` del banner actualiza el consentimiento en caliente.
 * - La publicidad (`ad_*`) queda siempre denegada: el sitio no usa anuncios.
 * - Los eventos del Rastreador_Conversiones (`cta_click`, `whatsapp_click`,
 *   `lead_enviado`) ya se añaden a `window.dataLayer`, donde GTM los recibe.
 */

/** Identificador del contenedor de Google Tag Manager. Es público. */
export const GTM_ID = 'GTM-PWD9HWKT';

/** URL del script del contenedor. */
export const GTM_SRC = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;

/**
 * Script clásico en línea que debe ejecutarse antes de `gtm.js`: define
 * `dataLayer`/`gtag`, el consentimiento por defecto, la decisión guardada y la
 * escucha de `pc:consent`.
 */
export const GTM_CONSENT_SCRIPT = [
  'window.dataLayer=window.dataLayer||[];',
  'function gtag(){dataLayer.push(arguments);}',
  "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});",
  'try{var c=JSON.parse(localStorage.getItem("pc_consent")||"null");',
  "if(c&&c.valor==='aceptado'&&c.expira>Date.now())gtag('consent','update',{analytics_storage:'granted'});}catch(e){}",
  "addEventListener('pc:consent',function(e){var a=!!(e.detail&&e.detail.aceptado===true);",
  "gtag('consent','update',{analytics_storage:a?'granted':'denied'});});",
  "gtag('js',new Date());",
].join('');

/** `true` solo en el dominio de producción. */
export function shouldLoadGtm(host: string, productionHost: string): boolean {
  return host.trim().toLowerCase() === productionHost.toLowerCase();
}
