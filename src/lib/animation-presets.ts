// Decisiones puras del Motor_Animaciones (Req. 19), sin GSAP ni DOM.
//
// Mapea el valor de `data-animate` a un preset de animación y aplica la
// política de movimiento reducido. Mantenerlo aparte permite probarlo sin
// navegador y garantizar el Req. 19.3 (solo transform y opacidad).

/** Valores de `data-animate` que emiten los componentes y páginas. */
export const ANIMATE_VALUES = [
  'hero-eyebrow',
  'hero-title',
  'hero-subtitle',
  'hero-actions',
  'hero-media',
  'fade-up',
  'stagger',
  'footer',
] as const;

export type AnimateValue = (typeof ANIMATE_VALUES)[number];

/** Únicas propiedades que el Motor_Animaciones puede animar (Req. 19.3). */
export const ANIMATABLE_PROPS = ['opacity', 'x', 'y', 'scale'] as const;

export interface PresetFrom {
  opacity: number;
  x?: number;
  y?: number;
  scale?: number;
}

export interface Preset {
  /** `hero`: secuencia de entrada; `reveal`: al entrar al viewport; `stagger`: contenedor cuyos `data-animate-item` se revelan en cascada. */
  kind: 'hero' | 'reveal' | 'stagger';
  from: PresetFrom;
  /** Segundos. */
  duration: number;
  /** Segundos desde el inicio de la secuencia (solo `hero`). */
  delay: number;
}

/** Duración máxima de la secuencia del hero (Req. 19.1). */
export const HERO_MAX_SECONDS = 1.5;
/** Duración máxima de las transiciones con movimiento reducido (Req. 19.5). */
export const REDUCED_MAX_SECONDS = 0.2;
/** Si GSAP no arranca en este tiempo, el CSS revela todo (red de seguridad). */
export const FALLBACK_REVEAL_MS = 2500;
/** Script en línea del `<head>`: marca `html.js` antes del primer pintado. */
export const JS_CLASS_SCRIPT = 'document.documentElement.classList.add("js")';
/** Separación entre elementos revelados en el mismo lote. */
export const STAGGER_SECONDS = 0.08;

const HERO: Record<string, { from: PresetFrom; duration: number; delay: number }> = {
  // Anti-parpadeo: el estado inicial (opacity 0 + desplazamiento) lo aplica el CSS
  // antes del primer pintado (`html.js`, ver `global.css`) y GSAP anima desde ese
  // mismo estado con `fromTo`; estos valores deben coincidir con los de
  // `global.css`. Sin JS el CSS no oculta nada.
  'hero-eyebrow': { from: { opacity: 0, y: 16 }, duration: 0.6, delay: 0 },
  'hero-title': { from: { opacity: 0, y: 28 }, duration: 0.8, delay: 0.08 },
  'hero-subtitle': { from: { opacity: 0, y: 20 }, duration: 0.7, delay: 0.2 },
  'hero-actions': { from: { opacity: 0, y: 16 }, duration: 0.6, delay: 0.32 },
  'hero-media': { from: { opacity: 0, scale: 0.96 }, duration: 0.9, delay: 0.16 },
};

const REVEAL: Preset = { kind: 'reveal', from: { opacity: 0, y: 28 }, duration: 0.7, delay: 0 };

function reduced(preset: Preset): Preset {
  // Movimiento reducido: solo fundido, ≤ 200 ms, sin desplazamiento ni escala.
  return { kind: preset.kind, from: { opacity: 0 }, duration: REDUCED_MAX_SECONDS, delay: 0 };
}

/**
 * Preset para un valor de `data-animate`. Devuelve `null` para valores
 * desconocidos o vacíos (se ignoran sin error).
 */
export function resolvePreset(value: string | null | undefined, reducedMotion: boolean): Preset | null {
  if (!value) return null;
  let preset: Preset | null = null;

  if (value in HERO) {
    preset = { kind: 'hero', ...HERO[value]! };
  } else if (value === 'fade-up' || value === 'footer') {
    preset = { ...REVEAL, from: { ...REVEAL.from } };
  } else if (value === 'stagger') {
    preset = { ...REVEAL, kind: 'stagger', from: { ...REVEAL.from } };
  }
  if (!preset) return null;
  return reducedMotion ? reduced(preset) : preset;
}

/** Duración total de la secuencia del hero para los valores presentes. */
export function heroSequenceDuration(values: readonly string[], reducedMotion: boolean): number {
  let end = 0;
  for (const v of values) {
    const p = resolvePreset(v, reducedMotion);
    if (p?.kind === 'hero') end = Math.max(end, p.delay + p.duration);
  }
  return end;
}

/**
 * ¿Debe ocultarse el elemento y revelarse al desplazarse? Solo si empieza por
 * debajo de la zona visible: así nunca hay parpadeo de contenido ya visible.
 */
export function needsScrollReveal(rectTop: number, viewportHeight: number): boolean {
  return rectTop >= viewportHeight * 0.92;
}

/** Parallax y hover magnético: solo sin preferencia de movimiento reducido. */
export function allowsDecorativeMotion(reducedMotion: boolean): boolean {
  return !reducedMotion;
}
