/**
 * Decide si, tras cargar una pagina, hay que mover el foco al inicio de
 * `main` y anunciar el titulo (Req. 20.5).
 *
 * Solo se gestiona el foco tras una navegacion interna nueva (`navigate`
 * desde una pagina del mismo origen). No se toca en la primera visita, en
 * recargas, en historial atras/adelante (el navegador restaura el
 * desplazamiento), en restauraciones desde bfcache ni cuando la URL trae un
 * hash (el navegador ya enfoca el destino del ancla).
 */
export interface NavigationContext {
  /** `PerformanceNavigationTiming.type`. */
  navType: string | undefined;
  /** `document.referrer`. */
  referrer: string;
  /** `location.origin`. */
  origin: string;
  /** `location.hash`. */
  hash: string;
  /** `PageTransitionEvent.persisted`. */
  persisted: boolean;
}

export function isSameOriginReferrer(referrer: string, origin: string): boolean {
  if (referrer === '') return false;
  try {
    return new URL(referrer).origin === origin;
  } catch {
    return false;
  }
}

export function shouldManageFocus(ctx: NavigationContext): boolean {
  if (ctx.persisted) return false;
  if (ctx.navType !== 'navigate') return false;
  if (ctx.hash !== '' && ctx.hash !== '#') return false;
  return isSameOriginReferrer(ctx.referrer, ctx.origin);
}
