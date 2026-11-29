/**
 * Foco y anuncio tras navegar (Req. 20.5).
 *
 * El sitio es multipagina: cada navegacion es una carga completa. Tras una
 * navegacion interna nueva, se mueve el foco al inicio de `main` y se anuncia
 * el titulo de la pagina en una region viva. Funciona igual con o sin View
 * Transitions (usa `pageshow`, disponible en todos los navegadores).
 */
import { shouldManageFocus } from '../lib/navigation-focus';

function announce(text: string): void {
  const region = document.createElement('div');
  region.setAttribute('role', 'status');
  region.setAttribute('aria-live', 'polite');
  region.className = 'sr-only';
  region.dataset.navAnnouncer = '';
  document.body.append(region);
  // El texto se inserta despues de que la region exista para que se anuncie.
  setTimeout(() => {
    region.textContent = text;
  }, 100);
}

function run(event: PageTransitionEvent): void {
  const navEntry = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  const manage = shouldManageFocus({
    navType: navEntry?.type,
    referrer: document.referrer,
    origin: location.origin,
    hash: location.hash,
    persisted: event.persisted,
  });
  if (!manage) return;

  const main = document.querySelector<HTMLElement>('main');
  main?.focus({ preventScroll: true });
  announce(document.title);
}

window.addEventListener('pageshow', run, { once: true });
