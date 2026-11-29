// Precarga de las fuentes autoalojadas (Req. 18.8). Las URL deben coincidir con el
// `src` de las reglas @font-face de 'Inter' y 'Plus Jakarta Sans' en `src/styles/fonts.css`.

export const PRIMARY_FONT_URL = '/fonts/inter-latin-wght-normal.woff2';
export const DISPLAY_FONT_URL = '/fonts/plus-jakarta-sans-latin-wght-normal.woff2';

/**
 * Atributos del `<link rel="preload">` de la fuente de cuerpo (Inter). `crossorigin`
 * es obligatorio en las precargas de fuentes (aunque sean del mismo origen); sin él,
 * el navegador descarta la precarga y vuelve a pedir el archivo. No lleva
 * `fetchpriority`: las fuentes ya se piden con prioridad alta.
 *
 * HTML equivalente:
 * <link rel="preload" href="/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin="anonymous">
 */
export const PRIMARY_FONT_PRELOAD = {
  rel: 'preload',
  href: PRIMARY_FONT_URL,
  as: 'font',
  type: 'font/woff2',
  crossorigin: 'anonymous',
} as const;

/** Precarga de la fuente de títulos, marca y navegación (Plus Jakarta Sans). */
export const DISPLAY_FONT_PRELOAD = {
  rel: 'preload',
  href: DISPLAY_FONT_URL,
  as: 'font',
  type: 'font/woff2',
  crossorigin: 'anonymous',
} as const;

/** Todas las precargas, en el orden en que se emiten (títulos primero: llevan el LCP). */
export const FONT_PRELOADS = [DISPLAY_FONT_PRELOAD, PRIMARY_FONT_PRELOAD] as const;