/**
 * Paleta de la marca PuntoCloud (Sistema_Temas).
 *
 * Fuente de verdad de los colores en modo claro y oscuro. `src/styles/global.css`
 * expone estos mismos valores como variables CSS (`--pc-<token>-light` y
 * `--pc-<token>-dark`) y los combina con `light-dark()`; una prueba unitaria
 * verifica que ambos archivos no se desincronicen.
 *
 * Identidad: azul eléctrico (primario) y cian (secundario y acento), una
 * combinación vibrante para una empresa de tecnología, sobre neutros azulados. Los colores semánticos (éxito, error, advertencia) se acompañan
 * siempre de icono o texto en la interfaz: el color nunca es la única señal.
 *
 * Requisitos: 21.1 (paleta por modo), 21.2 (contraste mínimo), 23.4 (foco).
 */

export type ThemeMode = 'light' | 'dark';

/** Nombres de los tokens de color, en el mismo formato que las variables CSS. */
export const colorTokens = [
  // Neutros: fondos, texto y bordes
  'canvas', // fondo de la página
  'surface', // tarjetas, encabezado, paneles
  'surface-alt', // secciones alternas y campos de formulario
  'fg', // texto principal
  'fg-muted', // texto secundario
  'border', // separadores decorativos (sin requisito de contraste)
  'border-strong', // límites de controles (campos, casillas): ≥ 3:1
  // Marca
  'primary',
  'primary-hover',
  'on-primary', // texto sobre `primary` y `primary-hover`
  'secondary',
  'on-secondary',
  'accent',
  'on-accent',
  // Semánticos
  'success',
  'on-success',
  'error',
  'on-error',
  'warning',
  'on-warning',
  // Indicador de foco
  'focus',
] as const;

export type ColorToken = (typeof colorTokens)[number];

export type Palette = Readonly<Record<ThemeMode, Readonly<Record<ColorToken, string>>>>;

export const palette: Palette = {
  light: {
    canvas: '#f8f9fe',
    surface: '#ffffff',
    'surface-alt': '#eef1fb',
    fg: '#0f1530',
    'fg-muted': '#3f4864',
    border: '#d8ddef',
    'border-strong': '#6b7594',
    primary: '#1a56f0',
    'primary-hover': '#1240c4',
    'on-primary': '#ffffff',
    secondary: '#0b7189',
    'on-secondary': '#ffffff',
    accent: '#0e7490',
    'on-accent': '#ffffff',
    success: '#047857',
    'on-success': '#ffffff',
    error: '#c01c28',
    'on-error': '#ffffff',
    warning: '#a14f00',
    'on-warning': '#ffffff',
    focus: '#1a56f0',
  },
  dark: {
    canvas: '#0a0f24',
    surface: '#121a36',
    'surface-alt': '#1a2447',
    fg: '#f2f4fc',
    'fg-muted': '#aab3cf',
    border: '#2b3760',
    'border-strong': '#7b87ad',
    primary: '#6b97ff',
    'primary-hover': '#a3bfff',
    'on-primary': '#0a0f24',
    secondary: '#2fd6ee',
    'on-secondary': '#03222a',
    accent: '#67e8f9',
    'on-accent': '#021c22',
    success: '#3ddc97',
    'on-success': '#03241a',
    error: '#ff7b7b',
    'on-error': '#2b0606',
    warning: '#ffc23d',
    'on-warning': '#2a1a00',
    focus: '#ffd84d',
  },
};

/** Tipo de uso de un par de colores, que determina el contraste mínimo exigido. */
export type ContrastKind = 'text' | 'large-text' | 'ui';

/** Mínimos de WCAG 2.2 AA: 1.4.3 (texto) y 1.4.11 (componentes de interfaz). */
export const minContrast: Readonly<Record<ContrastKind, number>> = {
  text: 4.5,
  'large-text': 3,
  ui: 3,
};

export interface ContrastPair {
  readonly foreground: ColorToken;
  readonly background: ColorToken;
  readonly kind: ContrastKind;
}

const backgrounds = ['canvas', 'surface', 'surface-alt'] as const satisfies readonly ColorToken[];

const onEach = (foreground: ColorToken, kind: ContrastKind): ContrastPair[] =>
  backgrounds.map((background) => ({ foreground, background, kind }));

/**
 * Pares (texto o componente, fondo) que la interfaz usa y que deben cumplir el
 * contraste mínimo en ambos modos (Property 30).
 */
export const contrastPairs: readonly ContrastPair[] = [
  // Texto sobre los fondos neutros
  ...onEach('fg', 'text'),
  ...onEach('fg-muted', 'text'),
  // Colores de marca y semánticos usados como texto (enlaces, mensajes)
  ...onEach('primary', 'text'),
  ...onEach('secondary', 'text'),
  ...onEach('accent', 'text'),
  ...onEach('success', 'text'),
  ...onEach('error', 'text'),
  ...onEach('warning', 'text'),
  // Texto sobre botones y avisos rellenos
  { foreground: 'on-primary', background: 'primary', kind: 'text' },
  { foreground: 'on-primary', background: 'primary-hover', kind: 'text' },
  // Texto sobre los degradados de marca (primary → accent): extremo accent
  { foreground: 'on-primary', background: 'accent', kind: 'text' },
  { foreground: 'on-secondary', background: 'secondary', kind: 'text' },
  { foreground: 'on-accent', background: 'accent', kind: 'text' },
  { foreground: 'on-success', background: 'success', kind: 'text' },
  { foreground: 'on-error', background: 'error', kind: 'text' },
  { foreground: 'on-warning', background: 'warning', kind: 'text' },
  // Componentes de interfaz: límites de controles, rellenos de botón e indicador de foco
  ...onEach('border-strong', 'ui'),
  ...onEach('primary-hover', 'ui'),
  ...onEach('focus', 'ui'),
];

// ---------------------------------------------------------------------------
// Degradados y resplandores (fondos con tinte de marca)
// ---------------------------------------------------------------------------

/**
 * Intensidad máxima (en %) con que un tinte de marca se mezcla con su fondo,
 * por modo. `global.css` las expone como `--pc-glow-soft | mid | strong` (los
 * valores del modo oscuro se redefinen bajo el `<meta>` `dark`). En oscuro los
 * tintes son más bajos porque el azul y el cian aclaran el fondo oscuro mucho
 * más de lo que oscurecen el claro. Ningún degradado de fondo del sitio puede
 * superar `strong`. La prueba unitaria verifica que ambos archivos coincidan y
 * que ningún degradado de `src/` pase del máximo.
 */
export const glowStrength = {
  light: { soft: 8, mid: 10, strong: 18 },
  dark: { soft: 6, mid: 9, strong: 12 },
} as const satisfies Record<ThemeMode, Record<string, number>>;

export type GlowLevel = keyof (typeof glowStrength)['light'];

export interface BackdropLayer {
  readonly token: ColorToken;
  readonly level: GlowLevel;
}

/**
 * Texto que se escribe sobre un fondo con degradado y el contraste que exige.
 *  - `stack`: se evalúa contra el peor caso, con TODAS las capas superpuestas
 *    (texto neutro: puede quedar en cualquier punto del fondo).
 *  - `single`: se evalúa contra cada capa por separado (texto de color de marca
 *    en lugares concretos: enlaces, pie de tarjeta), sin superposición.
 */
export interface BackdropText {
  readonly token: ColorToken;
  readonly kind: ContrastKind;
  readonly scope: 'stack' | 'single';
}

/** Fondo de texto: color base más capas de tinte apiladas. */
export interface Backdrop {
  readonly id: string;
  readonly base: ColorToken;
  readonly layers: readonly BackdropLayer[];
  readonly text: readonly BackdropText[];
}

const neutralText: readonly BackdropText[] = [
  { token: 'fg', kind: 'text', scope: 'stack' },
  { token: 'fg-muted', kind: 'text', scope: 'stack' },
];
const brandText: readonly BackdropText[] = [{ token: 'primary', kind: 'text', scope: 'single' }];

/**
 * Fondos con degradado sobre los que se escribe texto, con el texto que cada
 * uno admite. Los textos de marca (`primary`, `accent`) solo se usan donde
 * aparecen aquí; el resto del sitio los coloca sobre `canvas`/`surface`.
 */
export const backdrops: readonly Backdrop[] = [
  // Hero: tres resplandores sobre el lienzo. La palabra resaltada del titular
  // (degradado primary → accent) es texto grande: 3:1.
  {
    id: 'hero',
    base: 'canvas',
    layers: [
      { token: 'primary', level: 'strong' },
      { token: 'accent', level: 'strong' },
      { token: 'secondary', level: 'mid' },
    ],
    text: [
      ...neutralText,
      { token: 'primary', kind: 'large-text', scope: 'single' },
      { token: 'accent', kind: 'large-text', scope: 'single' },
    ],
  },
  // Bandas de sección alternas y fondo ambiental de la página
  {
    id: 'banda',
    base: 'canvas',
    layers: [
      { token: 'primary', level: 'mid' },
      { token: 'accent', level: 'mid' },
    ],
    text: [...neutralText, ...brandText],
  },
  // Tarjetas con halo de color
  {
    id: 'tarjeta',
    base: 'surface',
    layers: [
      { token: 'primary', level: 'mid' },
      { token: 'accent', level: 'soft' },
    ],
    text: [...neutralText, ...brandText],
  },
  // Bandas de llamado a la acción final (los botones llevan su propio relleno)
  {
    id: 'cta-final',
    base: 'surface',
    layers: [
      { token: 'primary', level: 'strong' },
      { token: 'accent', level: 'strong' },
    ],
    text: neutralText,
  },
  // Botones secundarios con tinte
  {
    id: 'boton-secundario',
    base: 'surface',
    layers: [
      { token: 'primary', level: 'soft' },
      { token: 'accent', level: 'soft' },
    ],
    text: [...neutralText, ...brandText],
  },
  // Campos y paneles sobre `surface-alt`
  {
    id: 'panel-alterno',
    base: 'surface-alt',
    layers: [
      { token: 'primary', level: 'soft' },
      { token: 'accent', level: 'soft' },
    ],
    text: [...neutralText, ...brandText],
  },
];
/** Intensidad (en %) del marcador de texto `.pc-mark` (`--pc-mark` en global.css). */
export const markerStrength = 32;

/** Mezcla `top` sobre `bottom` con el porcentaje indicado (equivale a `color-mix(in srgb, top N%, bottom)`). */
export function mixHex(top: string, bottom: string, percent: number): string {
  const a = hexToRgb(top);
  const b = hexToRgb(bottom);
  const channel = (i: number) => Math.round((a[i]! * percent + b[i]! * (100 - percent)) / 100);
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`;
}

/** Color de un fondo con degradado tras apilar `layers` (todas superpuestas) sobre su base. */
export function backdropColor(mode: ThemeMode, backdrop: Backdrop, layers: readonly BackdropLayer[] = backdrop.layers): string {
  return layers.reduce(
    (current, layer) => mixHex(palette[mode][layer.token], current, glowStrength[mode][layer.level]),
    palette[mode][backdrop.base],
  );
}
/** Área táctil mínima de los controles interactivos en pantallas táctiles (Req. 22.2). */
export const TOUCH_TARGET_PX = 44;

/** Nombre de la variable CSS de un token; con `mode`, la del valor crudo de ese modo. */
export function cssVarName(token: ColorToken, mode?: ThemeMode): string {
  return mode ? `--pc-${token}-${mode}` : `--pc-${token}`;
}

/** Convierte `#rrggbb` (o `#rgb`) en sus canales sRGB de 0 a 255. */
export function hexToRgb(hex: string): [number, number, number] {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`Color hexadecimal inválido: "${hex}"`);
  let digits = match[1]!;
  if (digits.length === 3) digits = [...digits].map((d) => d + d).join('');
  return [0, 2, 4].map((i) => Number.parseInt(digits.slice(i, i + 2), 16)) as [number, number, number];
}

/** Luminancia relativa según la definición de WCAG 2.x. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Relación de contraste de WCAG 2.x entre dos colores (de 1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [light, dark] = la >= lb ? [la, lb] : [lb, la];
  return (light + 0.05) / (dark + 0.05);
}
