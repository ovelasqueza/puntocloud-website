// Isla del Formulario_Contacto (Req. 10.4, 10.6–10.10, 13.3).
//
// Mejora progresiva sobre el formulario HTML nativo de `ContactForm.astro`:
// - Valida con `validateLead` (las mismas reglas del Servicio_Leads) y aplica el
//   resultado con `setCustomValidity`; el error se muestra con `:user-invalid`
//   solo después de que el Visitante edita y abandona el campo.
// - Sincroniza `aria-invalid` y `aria-describedby` con ese estado y anuncia el
//   error en una única región viva.
// - Al enviar con errores mueve el foco al primer campo inválido.
// - Envía con `fetch` (límite de 15 s), muestra progreso, confirmación o error
//   con WhatsApp como alternativa, y registra `lead_enviado`.
// - Lee `interes` y `producto` de la URL (`readPrefill`) y el estado que deja la
//   redirección del envío sin JavaScript (`?estado=...`).

import {
  SUBMIT_TIMEOUT_MS,
  classifyLeadResponse,
  clientFieldErrors,
  failureMessage,
  fieldErrorMap,
  readServerStatus,
  serverStatusMessage,
  stripStatusParams,
  successMessage,
  validationSummary,
  type SubmitOutcome,
} from '../lib/contact-form';
import { readPrefill } from '../lib/form-prefill';
import { LEAD_FORM_FIELDS, leadFromFormData, type LeadField, type LeadInterest } from '../lib/lead-validation';
import { installClickTracking, trackEvent } from './tracker';

interface TurnstileApi {
  reset(widget?: string | HTMLElement): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

type Control = HTMLInputElement | HTMLTextAreaElement;

/** Espera antes de anunciar un error, para no pisar el anuncio del campo que recibe el foco. */
const ANNOUNCE_DELAY_MS = 500;

function init(root: HTMLElement): void {
  const form = root.querySelector<HTMLFormElement>('form[data-contact-form]');
  const feedback = root.querySelector<HTMLElement>('[data-form-feedback]');
  const feedbackText = root.querySelector<HTMLElement>('[data-feedback-text]');
  const success = root.querySelector<HTMLElement>('[data-form-success]');
  const successText = root.querySelector<HTMLElement>('[data-success-text]');
  const announcer = root.querySelector<HTMLElement>('[data-form-announcer]');
  const submit = root.querySelector<HTMLButtonElement>('[data-submit]');
  const submitLabel = root.querySelector<HTMLElement>('[data-submit-label]');
  const spinner = root.querySelector<SVGElement>('[data-spinner]');
  if (!form || !feedback || !feedbackText || !success || !successText || !announcer || !submit || !submitLabel) return;

  const idleLabel = submitLabel.textContent ?? 'Enviar solicitud';
  const controls = Array.from(form.querySelectorAll<Control>('[data-campo]'));
  const controlsOf = (campo: LeadField): Control[] => controls.filter((c) => c.dataset.campo === campo);

  let intentado = false;
  let enviando = false;
  let announceTimer: number | undefined;
  /** Campos cuyo error actual ya se anunció o se leyó al recibir el foco. */
  const announced = new Set<Control>();

  // Con JavaScript la validación la hace la isla; sin él, el navegador valida.
  form.noValidate = true;

  // -- Región viva ----------------------------------------------------------

  const announce = (message: string, delay = 0): void => {
    window.clearTimeout(announceTimer);
    announcer.textContent = '';
    if (message === '') return;
    announceTimer = window.setTimeout(() => {
      announcer.textContent = message;
    }, delay);
  };

  // -- Estado de error de cada campo -----------------------------------------

  /** Texto del error tal como lo lee un lector de pantalla. */
  const spokenText = (node: Element): string => {
    const copy = node.cloneNode(true) as Element;
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => n.replaceWith(`${n.getAttribute('aria-label')}: `));
    return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
  };

  const isShownInvalid = (el: Control): boolean =>
    el.matches(':user-invalid') || (intentado && !el.validity.valid);

  const linkError = (el: Control, shown: boolean): void => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length > 0) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announceFieldError = (el: Control): void => {
    const error = el.dataset.error ? document.getElementById(el.dataset.error) : null;
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
    announce(label + spokenText(error), ANNOUNCE_DELAY_MS);
  };

  /** Sincroniza `aria-invalid` y `aria-describedby` con el estado visual del campo. */
  const syncAria = (el: Control, anunciar = false): void => {
    const group = el.type === 'radio' ? controlsOf('interes') : [el];
    const invalid = group.some(isShownInvalid);
    for (const member of group) {
      member.setAttribute('aria-invalid', invalid ? 'true' : 'false');
      // Solo el primer radio referencia el error para no repetirlo en cada opción.
      linkError(member, invalid && member === group[0]);
    }
    if (invalid) {
      if (anunciar && !announced.has(el)) {
        announceFieldError(group[0] ?? el);
        announced.add(el);
      }
    } else {
      announced.delete(el);
    }
  };

  const syncAll = (): void => controls.forEach((el) => syncAria(el));

  /** Aplica los errores por campo como validez personalizada y actualiza el texto visible. */
  const applyErrors = (errores: ReadonlyMap<LeadField, string>): void => {
    for (const campo of LEAD_FORM_FIELDS) {
      const motivo = errores.get(campo) ?? '';
      for (const el of controlsOf(campo)) el.setCustomValidity(motivo);
      const errorId = controlsOf(campo)[0]?.dataset.error;
      const textNode = errorId ? document.getElementById(errorId)?.querySelector('[data-error-text]') : null;
      if (textNode && motivo !== '') textNode.textContent = motivo;
    }
  };

  const validateNow = (): Map<LeadField, string> => {
    const errores = clientFieldErrors(leadFromFormData(new FormData(form)));
    applyErrors(errores);
    return errores;
  };

  // -- Mensajes y estados -----------------------------------------------------

  const showFeedback = (message: string, focus = true): void => {
    feedbackText.textContent = message;
    feedback.hidden = false;
    if (focus) feedback.focus();
  };
  const hideFeedback = (): void => {
    feedback.hidden = true;
    feedbackText.textContent = '';
  };

  const setSubmitting = (value: boolean): void => {
    enviando = value;
    submit.disabled = value;
    form.setAttribute('aria-busy', String(value));
    if (spinner) spinner.classList.toggle('hidden', !value);
    submitLabel.textContent = value ? 'Enviando…' : idleLabel;
  };

  const resetTurnstile = (): void => {
    try {
      const widget = form.querySelector<HTMLElement>('.cf-turnstile');
      if (widget) window.turnstile?.reset(widget);
    } catch {
      // El widget aún no se cargó: no hay token que renovar.
    }
  };

  const focusFirstInvalid = (): void => {
    const first = controls.find((el) => !el.validity.valid);
    first?.focus();
  };

  // -- Validación al interactuar ---------------------------------------------

  form.addEventListener(
    'blur',
    (event) => {
      const el = event.target as Control;
      if (!el.matches?.('[data-campo]')) return;
      validateNow();
      syncAll();
      syncAria(el, true);
    },
    true,
  );

  const onEdit = (event: Event): void => {
    const el = event.target as Control;
    if (!el.matches?.('[data-campo]')) return;
    const eraInvalido = el.getAttribute('aria-invalid') === 'true';
    validateNow();
    if (event.type === 'change') {
      syncAll();
      syncAria(el, true);
    } else if (eraInvalido) {
      // Mientras escribe, solo se retira el error cuando se corrige.
      syncAria(el);
    }
  };
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);

  form.addEventListener('reset', () => {
    window.setTimeout(() => {
      intentado = false;
      delete form.dataset.intentado;
      announced.clear();
      applyErrors(new Map());
      syncAll();
      hideFeedback();
    });
  });

  // -- Envío --------------------------------------------------------------------

  const showErrorsAndFocus = (errores: ReadonlyMap<LeadField, string>): void => {
    intentado = true;
    form.dataset.intentado = '';
    applyErrors(errores);
    controls.forEach((el) => announced.add(el));
    syncAll();
    focusFirstInvalid();
    announce(validationSummary(Array.from(errores.keys())), ANNOUNCE_DELAY_MS);
  };

  const post = async (): Promise<SubmitOutcome> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);
    try {
      const body = new URLSearchParams();
      new FormData(form).forEach((value, key) => {
        if (typeof value === 'string') body.append(key, value);
      });
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: controller.signal,
        credentials: 'same-origin',
      });
      const json: unknown = await response.json().catch(() => null);
      return classifyLeadResponse(response.status, json, response.headers.get('Retry-After'));
    } catch (error) {
      return error instanceof DOMException && error.name === 'AbortError' ? { tipo: 'tiempo' } : { tipo: 'red' };
    } finally {
      window.clearTimeout(timer);
    }
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (enviando) return;
    hideFeedback();

    const errores = validateNow();
    if (errores.size > 0) {
      showErrorsAndFocus(errores);
      return;
    }

    const interes = leadFromFormData(new FormData(form)).interes as LeadInterest;
    setSubmitting(true);
    announce('Enviando tu solicitud…');
    const outcome = await post();
    setSubmitting(false);

    if (outcome.tipo === 'exito') {
      form.hidden = true;
      successText.textContent = successMessage(outcome.eta);
      success.hidden = false;
      success.focus();
      announce('');
      trackEvent('lead_enviado', { interes, paginaOrigen: window.location.pathname });
      return;
    }

    // El token de Turnstile es de un solo uso: se renueva tras cualquier respuesta distinta de 200.
    resetTurnstile();

    if (outcome.tipo === 'invalido' && outcome.errores.length > 0) {
      showErrorsAndFocus(fieldErrorMap(outcome.errores));
      return;
    }
    showFeedback(failureMessage(outcome));
    announce('');
  });

  // -- Preselección y estado de la redirección sin JavaScript ----------------

  const prefill = readPrefill(window.location.search);
  if (prefill.interes) {
    const radio = controlsOf('interes').find((el) => el.value === prefill.interes);
    if (radio instanceof HTMLInputElement) radio.checked = true;
  }
  if (prefill.producto) {
    const producto = controlsOf('producto')[0];
    if (producto) {
      producto.value = prefill.producto;
      producto.closest<HTMLElement>('.field-producto')?.setAttribute('data-has-value', '');
    }
  }

  const status = readServerStatus(window.location.search);
  if (status) {
    showFeedback(serverStatusMessage(status));
    const limpia = `${window.location.pathname}${stripStatusParams(window.location.search)}${window.location.hash}`;
    window.history.replaceState(null, '', limpia);
  }

  validateNow();
  syncAll();
}

installClickTracking();
document.querySelectorAll<HTMLElement>('[data-contact-form-root]').forEach(init);
