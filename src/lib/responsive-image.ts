// Lógica pura del componente ResponsiveImage (Req. 18.6, 18.7, 23.5).
// Se mantiene fuera del `.astro` para poder probarla sin compilar componentes.

/** Anchos candidatos (px) para el `srcset`; cubren móviles, tabletas y escritorio hasta 2560 px. */
export const BREAKPOINTS = [320, 480, 640, 768, 960, 1280, 1600, 1920, 2560] as const;

/** Densidad máxima servida: por encima de 2x el ahorro visual no compensa el peso. */
export const MAX_DENSITY = 2;

/** Formatos modernos que se ofrecen en `<source>`, en orden de preferencia. */
export const IMAGE_FORMATS = ['avif', 'webp'] as const;

export interface Dimensions {
  width: number;
  height: number;
}

/**
 * Dimensiones de presentación (atributos `width`/`height` del `<img>`), que reservan
 * el espacio y evitan CLS. Si solo se indica un lado, el otro se deriva de la
 * proporción original. Nunca supera el ancho original de la imagen.
 */
export function displayDimensions(
  original: Dimensions,
  requested: { width?: number; height?: number } = {},
): Dimensions {
  assertPositive(original.width, 'width original');
  assertPositive(original.height, 'height original');
  const ratio = original.width / original.height;
  let { width, height } = requested;
  if (width !== undefined) assertPositive(width, 'width');
  if (height !== undefined) assertPositive(height, 'height');

  if (width === undefined && height === undefined) {
    width = original.width;
    height = original.height;
  } else if (width === undefined) {
    width = Math.round(height! * ratio);
  } else if (height === undefined) {
    height = Math.round(width / ratio);
  }

  if (width! > original.width) {
    // No se escala por encima del original: se conserva la proporción solicitada.
    height = Math.round((height! * original.width) / width!);
    width = original.width;
  }
  return { width: Math.max(1, width!), height: Math.max(1, height!) };
}

/**
 * Anchos del `srcset` para una imagen que se muestra como máximo a `displayWidth`
 * px CSS. Incluye los BREAKPOINTS por debajo del tope, el propio `displayWidth` y
 * el tope (`displayWidth × MAX_DENSITY`, limitado por el ancho original). Ordenados
 * de menor a mayor y sin duplicados.
 */
export function responsiveWidths(displayWidth: number, originalWidth: number): number[] {
  assertPositive(displayWidth, 'displayWidth');
  assertPositive(originalWidth, 'originalWidth');
  const cap = Math.min(originalWidth, Math.round(displayWidth * MAX_DENSITY));
  const widths = new Set<number>(BREAKPOINTS.filter((w) => w < cap));
  widths.add(Math.min(displayWidth, cap));
  widths.add(cap);
  return [...widths].sort((a, b) => a - b);
}

/**
 * Valor por defecto de `sizes`: la imagen ocupa el ancho del viewport hasta llegar
 * a `displayWidth`. Es conservador (nunca se ve borrosa); los componentes con
 * columnas (tarjetas, galerías) deben pasar un `sizes` más preciso.
 */
export function defaultSizes(displayWidth: number): string {
  assertPositive(displayWidth, 'displayWidth');
  return `(min-width: ${displayWidth}px) ${displayWidth}px, 100vw`;
}

export interface LoadingAttributes {
  loading: 'lazy' | 'eager';
  decoding: 'async' | 'sync';
  fetchpriority?: 'high';
}

/**
 * Atributos de carga. La imagen LCP (`priority`) se pide con `fetchpriority="high"`
 * y carga inmediata; nunca se combina con `loading="lazy"`. El resto se difiere con
 * `loading="lazy"` y prioridad por defecto (se omite `fetchpriority`).
 */
export function loadingAttributes(priority: boolean): LoadingAttributes {
  return priority
    ? { loading: 'eager', decoding: 'sync', fetchpriority: 'high' }
    : { loading: 'lazy', decoding: 'async' };
}

function assertPositive(value: number, campo: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`ResponsiveImage: ${campo} debe ser un número positivo (recibido: ${value}).`);
  }
}
