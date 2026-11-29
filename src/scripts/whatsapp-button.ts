// Isla del Boton_WhatsApp flotante (Req. 12.5).
//
// En pantallas menores a 768 px, mientras algún Formulario_Contacto
// (`[data-contact-form]`) esté visible en el viewport, el botón se retira por
// el borde derecho para no cubrir ningún campo ni el botón de envío. El
// formulario ofrece WhatsApp en sus mensajes de confirmación y de error, así
// que el canal sigue disponible.
//
// Sin JavaScript o sin IntersectionObserver el botón permanece visible.

export const FAB_SELECTOR = '[data-whatsapp-fab]';
export const CONTACT_FORM_SELECTOR = '[data-contact-form]';
/** Atributo que activa la reubicación en el CSS del componente. */
export const RETIRADO_ATTR = 'data-retirado';
/** Mismo corte que el CSS del componente y el breakpoint `md` de Tailwind. */
export const MOBILE_QUERY = '(width < 48rem)';

/**
 * Decide si el botón debe retirarse. No se retira mientras tiene el foco,
 * para no devolver el foco al `<body>`; se reevalúa al perderlo.
 */
export function shouldRetire(formularioVisible: boolean, pantallaPequena: boolean, conFoco: boolean): boolean {
  return formularioVisible && pantallaPequena && !conFoco;
}

export function initWhatsAppFab(): void {
  const fabs = Array.from(document.querySelectorAll<HTMLElement>(FAB_SELECTOR));
  const formularios = Array.from(document.querySelectorAll<HTMLElement>(CONTACT_FORM_SELECTOR));
  if (fabs.length === 0 || formularios.length === 0 || !('IntersectionObserver' in window)) return;

  const visibles = new Set<Element>();
  const pantalla = window.matchMedia(MOBILE_QUERY);

  const actualizar = (): void => {
    for (const fab of fabs) {
      const retirar = shouldRetire(visibles.size > 0, pantalla.matches, fab.contains(document.activeElement));
      fab.toggleAttribute(RETIRADO_ATTR, retirar);
      // `inert` lo saca del orden de tabulación y del árbol de accesibilidad mientras no se ve.
      fab.inert = retirar;
    }
  };

  const observador = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      if (entrada.isIntersecting) visibles.add(entrada.target);
      else visibles.delete(entrada.target);
    }
    actualizar();
  });
  for (const formulario of formularios) observador.observe(formulario);

  pantalla.addEventListener('change', actualizar);
  for (const fab of fabs) fab.addEventListener('focusout', actualizar);
}
