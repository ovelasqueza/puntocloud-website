/**
 * Isla del Banner_Consentimiento (Req. 13.4, 13.6).
 *
 * Revela el banner solo si no hay una decisión vigente, guarda la decisión con
 * vencimiento de 12 meses (con respaldo en memoria si `localStorage` falla),
 * oculta el banner y despacha `pc:consent` para que el rastreador ajuste su
 * modo (Req. 13.5).
 */
import {
  CONSENT_EVENT,
  CONSENT_STORAGE_KEY,
  CONSENT_VALUES,
  createConsentRecord,
  readValidConsent,
  serializeConsent,
  type ConsentEventDetail,
  type ConsentValue,
} from '../lib/consent';

/** Respaldo cuando el almacenamiento no está disponible (modo privado, cuota, políticas). */
let enMemoria: string | null = null;

function leer(): string | null {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? enMemoria;
  } catch {
    return enMemoria;
  }
}

function guardar(valor: string): void {
  enMemoria = valor;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, valor);
  } catch {
    // Se conserva en memoria durante esta página.
  }
}

function borrar(): void {
  enMemoria = null;
  try {
    window.localStorage.removeItem(CONSENT_STORAGE_KEY);
  } catch {
    // Nada que borrar.
  }
}

function isConsentValue(value: string | undefined): value is ConsentValue {
  return value !== undefined && (CONSENT_VALUES as readonly string[]).includes(value);
}

function registrar(banner: HTMLElement, valor: ConsentValue): void {
  guardar(serializeConsent(createConsentRecord(valor, Date.now())));
  // Ocultar el banner no mueve el foco a otro control: el navegador conserva el
  // punto de partida de la navegación secuencial donde estaba el botón.
  banner.hidden = true;
  const detail: ConsentEventDetail = { aceptado: valor === 'aceptado' };
  window.dispatchEvent(new CustomEvent<ConsentEventDetail>(CONSENT_EVENT, { detail }));
}

function init(): void {
  const banner = document.querySelector<HTMLElement>('[data-consent-banner]');
  if (!banner) return;

  const guardado = leer();
  if (readValidConsent(guardado, Date.now())) return;
  // Decisión vencida o con un formato inválido: se descarta y se vuelve a preguntar.
  if (guardado !== null) borrar();

  banner.addEventListener('click', (event) => {
    const boton = (event.target as Element | null)?.closest<HTMLButtonElement>('[data-consent-choice]');
    const valor = boton?.dataset.consentChoice;
    if (!isConsentValue(valor)) return;
    registrar(banner, valor);
  });

  banner.hidden = false;
}

init();
