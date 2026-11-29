// Isla del ThemeToggle (Req. 21.3, 21.4).
//
// Se ejecuta en cada carga de página. Las View Transitions del sitio son de
// documento cruzado (recargas completas), así que no hace falta reinicializar
// tras eventos de un enrutador cliente: cada documento nuevo vuelve a ejecutar
// este módulo. El modo guardado ya lo aplicó antes del primer pintado el script
// en línea `THEME_INIT_SCRIPT` de BaseLayout; aquí solo se maneja la conmutación.

import {
  THEME_STORAGE_KEY,
  metaContentFor,
  nextStoredScheme,
  parseStoredScheme,
  type ColorScheme,
} from '../lib/theme';

const META_SELECTOR = 'meta[name="color-scheme"]';

function getMeta(): HTMLMetaElement {
  let meta = document.querySelector<HTMLMetaElement>(META_SELECTOR);
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'color-scheme';
    meta.content = metaContentFor(null);
    document.head.prepend(meta);
  }
  return meta;
}

/**
 * Estado en memoria de la página. Parte del `<meta>` (que refleja lo que
 * aplicó el script en línea) y es el respaldo cuando `localStorage` no está
 * disponible o falla: el modo cambia igualmente, aunque no se conserve.
 */
let current: ColorScheme | null = parseStoredScheme(getMeta().content) === 'dark' ? 'dark' : null;

function persist(value: ColorScheme | null): void {
  try {
    if (value === null) localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, value);
  } catch {
    // Sin persistencia (datos del sitio bloqueados, modo privado estricto…).
  }
}

function apply(value: ColorScheme | null): void {
  current = value;
  getMeta().content = metaContentFor(value);
}

function toggle(): void {
  const next = nextStoredScheme(current);
  persist(next);
  apply(next);
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')) {
  button.addEventListener('click', toggle);
}

// Mantiene sincronizadas las pestañas abiertas del Sitio_Web
// (`key === null` corresponde a `localStorage.clear()`).
window.addEventListener('storage', (event) => {
  if (event.key === THEME_STORAGE_KEY || event.key === null) {
    apply(parseStoredScheme(event.newValue) === 'dark' ? 'dark' : null);
  }
});
