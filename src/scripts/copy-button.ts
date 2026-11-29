// Isla del CopyButton.
//
// Un único manejador delegado atiende todos los `[data-copy-value]`. Los
// botones nacen ocultos (sin JavaScript no hacen nada) y este módulo los
// revela con `data-ready`. El aviso para lectores de pantalla va en una sola
// región `role="status"` compartida. Sin analítica.

const FEEDBACK_MS = 2000;
const MSG_OK = 'Copiado';
const MSG_ERROR = 'No se pudo copiar';

const timers = new WeakMap<HTMLElement, number>();
let statusEl: HTMLElement | null = null;

function getStatus(): HTMLElement {
  if (statusEl?.isConnected) return statusEl;
  statusEl = document.getElementById('copy-status');
  if (!statusEl) {
    statusEl = document.createElement('div');
    statusEl.id = 'copy-status';
    statusEl.setAttribute('role', 'status');
    statusEl.className = 'sr-only';
    document.body.append(statusEl);
  }
  return statusEl;
}

/** Copia con la API asíncrona y, si no existe o falla, con `execCommand`. */
export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permiso denegado o documento sin foco: se prueba el método antiguo.
    }
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.cssText = 'position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0;pointer-events:none;';
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  document.body.append(area);
  try {
    area.select();
    area.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
    previous?.focus({ preventScroll: true });
  }
}

/** Deja seleccionado el texto contiguo al botón para que se pueda copiar a mano. */
function selectNeighbourText(button: HTMLElement): void {
  const target = button.previousElementSibling;
  if (!target) return;
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(target);
  selection.removeAllRanges();
  selection.addRange(range);
}

function showFeedback(button: HTMLElement, ok: boolean): void {
  const message = ok ? MSG_OK : MSG_ERROR;
  const label = button.querySelector('[data-copy-label]');
  if (label) label.textContent = message;
  button.dataset.state = ok ? 'copied' : 'error';

  const status = getStatus();
  status.textContent = '';
  // Reasignar en el siguiente cuadro asegura que se vuelva a anunciar.
  requestAnimationFrame(() => {
    status.textContent = message;
  });

  const previous = timers.get(button);
  if (previous) window.clearTimeout(previous);
  timers.set(
    button,
    window.setTimeout(() => {
      delete button.dataset.state;
      if (label) label.textContent = '';
      timers.delete(button);
    }, FEEDBACK_MS),
  );
}

async function onClick(event: Event): Promise<void> {
  const origin = event.target instanceof Element ? event.target : null;
  const button = origin?.closest<HTMLElement>('[data-copy-value]');
  if (!button) return;
  const value = button.dataset.copyValue ?? '';
  if (!value) return;
  event.preventDefault();
  const ok = await copyText(value);
  if (!ok) selectNeighbourText(button);
  showFeedback(button, ok);
}

function init(): void {
  if (document.documentElement.dataset.copyButtonInit === 'true') return;
  document.documentElement.dataset.copyButtonInit = 'true';
  getStatus();
  document.addEventListener('click', (event) => void onClick(event));
  document.querySelectorAll<HTMLElement>('[data-copy-value]').forEach((button) => {
    button.dataset.ready = '';
  });
}

init();
