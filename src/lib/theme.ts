// Lógica del Sistema_Temas (Req. 21.3, 21.4), sin dependencias del DOM.
//
// Modelo de datos (selector de dos estados, CLARO por defecto):
//   - Sin valor guardado → `<meta name="color-scheme" content="light">`: el
//     Sitio_Web se ve en modo claro para todos los Visitantes, sin importar la
//     preferencia del sistema operativo.
//   - Valor guardado `dark` → el `<meta>` fija el modo oscuro; el CSS de
//     `src/styles/global.css` lo traslada a la propiedad `color-scheme`.
//   - Pasar de nuevo a claro BORRA el valor guardado (claro es el valor por
//     defecto, no hace falta recordarlo). Un `light` guardado por versiones
//     anteriores se acepta y equivale al valor por defecto.
//
// El modo se cambia SOLO con el contenido del `<meta name="color-scheme">`.

/** Clave de `localStorage` donde se guarda el modo oscuro elegido por el Visitante. */
export const THEME_STORAGE_KEY = 'color-scheme';

export type ColorScheme = 'light' | 'dark';

/** Modo por defecto de todos los Visitantes (y contenido inicial del `<meta>`). */
export const DEFAULT_SCHEME: ColorScheme = 'light';

/** Contenido del `<meta>` cuando no hay un modo guardado. */
export const DEFAULT_META_CONTENT: ColorScheme = DEFAULT_SCHEME;

export type MetaContent = ColorScheme;

/** Interpreta el valor guardado; cualquier valor desconocido equivale a "sin valor". */
export function parseStoredScheme(value: string | null | undefined): ColorScheme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

/** Contenido del `<meta name="color-scheme">` para un valor guardado. */
export function metaContentFor(stored: ColorScheme | null): MetaContent {
  return stored ?? DEFAULT_META_CONTENT;
}

/** Modo que el Visitante ve ahora: el guardado o, si no hay, el claro por defecto. */
export function renderedScheme(stored: ColorScheme | null): ColorScheme {
  return stored ?? DEFAULT_SCHEME;
}

/**
 * Valor a guardar tras activar el selector (Req. 21.4).
 *
 * Alterna entre claro y oscuro: desde oscuro devuelve `null` (se borra el valor
 * guardado y vuelve el modo claro por defecto); desde claro devuelve `'dark'`.
 * La preferencia del sistema operativo no interviene.
 */
export function nextStoredScheme(stored: ColorScheme | null): ColorScheme | null {
  return renderedScheme(stored) === 'dark' ? null : 'dark';
}

/**
 * Script en línea de prevención del destello del modo contrario (Req. 21.5).
 *
 * BaseLayout debe colocarlo INMEDIATAMENTE después del `<meta>`, como script
 * clásico en línea (no `type="module"`, no `defer`):
 *
 * ```astro
 * ---
 * import { THEME_INIT_SCRIPT } from '../lib/theme';
 * ---
 * <meta name="color-scheme" content="light" />
 * <script is:inline set:html={THEME_INIT_SCRIPT} />
 * ```
 *
 * Código resultante:
 * `(function(){try{if(localStorage.getItem("color-scheme")==="dark")document.querySelector('meta[name="color-scheme"]').content="dark"}catch(e){}})()`
 *
 * Solo el valor `dark` cambia el `<meta>`. Si `localStorage` falla o no hay
 * valor, el `<meta>` queda en `light`.
 */
export const THEME_INIT_SCRIPT =
  `(function(){try{if(localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})==="dark")` +
  `document.querySelector('meta[name="color-scheme"]').content="dark"}catch(e){}})()`;
