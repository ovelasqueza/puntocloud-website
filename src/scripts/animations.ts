// Motor_Animaciones (Req. 19): GSAP + ScrollTrigger.
//
// Principios:
//  - Sin parpadeo: el estado inicial de lo que se va a animar (opacity 0 + un
//    pequeño desplazamiento) lo aplica el CSS ANTES del primer pintado, con la
//    clase `html.js` que añade un script en línea del <head> (ver `global.css`).
//    GSAP anima desde ese mismo estado (`fromTo`) y al terminar limpia sus
//    estilos en línea. En cuanto GSAP aplica su propio estado inicial se añade
//    `html.pc-anim`, que desactiva las reglas CSS en el mismo instante (sin
//    pintado intermedio), así que nada se ve → se oculta → se anima.
//  - Contenido visible por defecto (Req. 19.4): sin JS no hay `html.js` y no se
//    oculta nada; si GSAP no arranca, una animación CSS revela todo a los 2,5 s.
//  - El motor arranca en cuanto el módulo está listo (no espera a `load` ni a un
//    momento de inactividad), para que el hero aparezca cuanto antes (LCP). GSAP
//    se importa de forma dinámica y queda en sus propios chunks (Req. 19.7).
//  - Solo opacity y transform (x, y, scale) (Req. 19.3).
//  - Movimiento reducido: solo fundidos ≤ 200 ms, sin parallax ni magnetismo
//    (Req. 19.5). `gsap.matchMedia` reacciona si la preferencia cambia.
//  - Limpieza al salir de la página (pagehide/pageswap) y reinicio al volver
//    desde bfcache (Req. 19.6): la página restaurada ya es visible, así que solo
//    se re-preparan los reveals que están bajo el pliegue (sin repetir el hero).
//  - No hay animaciones en bucle ni > 5 s, por lo que no se requiere control de
//    pausa (Req. 19.9).

import {
  allowsDecorativeMotion,
  needsScrollReveal,
  resolvePreset,
  STAGGER_SECONDS,
} from '../lib/animation-presets';

type Gsap = typeof import('gsap').gsap;
type ScrollTriggerType = typeof import('gsap/ScrollTrigger').ScrollTrigger;
type MatchMedia = ReturnType<Gsap['matchMedia']>;
type Preset = NonNullable<ReturnType<typeof resolvePreset>>;

let mm: MatchMedia | null = null;
let loading: Promise<void> | null = null;
let libs: { gsap: Gsap; ScrollTrigger: ScrollTriggerType } | null = null;

const SELECTOR = '[data-animate]';
const READY_CLASS = 'pc-anim';

/** Valores finales (reposo) de las propiedades que el preset anima. */
function restState(from: Preset['from']): Record<string, number> {
  const to: Record<string, number> = { opacity: 1 };
  if (from.x !== undefined) to.x = 0;
  if (from.y !== undefined) to.y = 0;
  if (from.scale !== undefined) to.scale = 1;
  return to;
}

function setup(gsap: Gsap, ScrollTrigger: ScrollTriggerType): void {
  const all = Array.from(document.querySelectorAll<HTMLElement>(SELECTOR));
  if (all.length === 0) return;
  const root = document.documentElement;
  const vh = window.innerHeight;

  mm = gsap.matchMedia();
  mm.add(
    {
      motion: '(prefers-reduced-motion: no-preference)',
      fine: '(hover: hover) and (pointer: fine)',
      wide: '(min-width: 768px)',
    },
    (ctx) => {
      const reducedMotion = !ctx.conditions?.motion;
      // Primera carga: el CSS ya ocultó todo lo animable. Reinicios (bfcache o
      // cambio de preferencia): la página es visible y no se repite el hero.
      const fresh = !root.classList.contains(READY_CLASS);
      const hero: Array<{ el: HTMLElement; p: Preset }> = [];
      const reveal: HTMLElement[] = [];

      for (const el of all) {
        const preset = resolvePreset(el.dataset.animate, reducedMotion);
        if (!preset) continue; // valor desconocido: se ignora

        if (preset.kind === 'hero') {
          hero.push({ el, p: preset });
        } else if (preset.kind === 'stagger') {
          for (const item of el.querySelectorAll<HTMLElement>('[data-animate-item]')) reveal.push(item);
        } else {
          reveal.push(el);
        }
      }

      // 1) Secuencia de entrada del hero (≤ 1,5 s), desde el estado inicial del CSS.
      if (fresh && hero.length > 0) {
        // Estado inicial en línea AHORA, de forma síncrona: un `fromTo` dentro de
        // una línea de tiempo se dibuja en el siguiente tick de GSAP, y entre
        // quitar el CSS inicial y ese tick habría un fotograma visible (parpadeo).
        for (const { el, p } of hero) gsap.set(el, { ...p.from });
        const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        for (const { el, p } of hero) {
          tl.fromTo(
            el,
            { ...p.from },
            {
              ...restState(p.from),
              duration: p.duration,
              clearProps: 'opacity,transform,willChange',
            },
            p.delay,
          );
        }
      }

      // 2) Reveals por scroll. En la primera carga se preparan todos (el CSS los
      //    ocultó) y los que ya están a la vista se revelan de inmediato; en un
      //    reinicio solo los que quedan bajo el pliegue.
      const pending = fresh
        ? reveal
        : reveal.filter((el) => needsScrollReveal(el.getBoundingClientRect().top, vh));
      if (pending.length > 0) {
        const from = resolvePreset('fade-up', reducedMotion)!;
        gsap.set(pending, { ...from.from, willChange: reducedMotion ? 'opacity' : 'transform, opacity' });
        ScrollTrigger.batch(pending, {
          start: 'top 90%',
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              ...restState(from.from),
              duration: from.duration,
              ease: 'power2.out',
              stagger: reducedMotion ? 0 : STAGGER_SECONDS,
              overwrite: 'auto',
              clearProps: 'opacity,transform,willChange',
            });
          },
        });
      }

      // GSAP ya aplicó los estados iniciales en línea: el CSS deja de ocultar.
      root.classList.add(READY_CLASS);

      if (!allowsDecorativeMotion(reducedMotion)) return;

      // 3) Parallax suave del hero-media (transform, ligado al scroll).
      const media = document.querySelector<HTMLElement>('[data-animate="hero-media"]');
      if (media && ctx.conditions?.wide) {
        gsap.to(media, {
          y: -36,
          ease: 'none',
          scrollTrigger: { trigger: media, start: 'top top', end: 'bottom top', scrub: 0.6 },
        });
      }

      // 4) Hover magnético en los CTA del hero (solo puntero fino).
      const cleanups: Array<() => void> = [];
      if (ctx.conditions?.fine) {
        const targets = document.querySelectorAll<HTMLElement>(
          '[data-animate="hero-actions"] a, [data-animate="hero-actions"] button',
        );
        targets.forEach((t) => {
          const qx = gsap.quickTo(t, 'x', { duration: 0.4, ease: 'power3.out' });
          const qy = gsap.quickTo(t, 'y', { duration: 0.4, ease: 'power3.out' });
          const move = (e: PointerEvent) => {
            const r = t.getBoundingClientRect();
            const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
            const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
            qx(dx * 8);
            qy(dy * 8);
          };
          const leave = () => {
            qx(0);
            qy(0);
          };
          t.addEventListener('pointermove', move);
          t.addEventListener('pointerleave', leave);
          cleanups.push(() => {
            t.removeEventListener('pointermove', move);
            t.removeEventListener('pointerleave', leave);
          });
        });
      }
      return () => cleanups.forEach((fn) => fn());
    },
  );
}
/** Limpia animaciones y ScrollTriggers de la página actual (Req. 19.6). */
export function destroyAnimations(): void {
  mm?.revert();
  mm = null;
}

async function start(): Promise<void> {
  if (mm || !document.querySelector(SELECTOR)) return;
  if (!libs) {
    loading ??= (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      gsap.registerPlugin(ScrollTrigger);
      libs = { gsap, ScrollTrigger };
    })();
    await loading;
  }
  if (mm || !libs) return;
  setup(libs.gsap, libs.ScrollTrigger);
}

export function initAnimations(): void {
  if (typeof window === 'undefined') return;
  // Arranca ya: lo que está sobre el pliegue empieza oculto por CSS y no debe esperar.
  start().catch(() => {
    /* Si GSAP no carga, el CSS revela el contenido a los 2,5 s (Req. 19.4). */
  });
  window.addEventListener('pagehide', destroyAnimations);
  window.addEventListener('pageswap', destroyAnimations);
  window.addEventListener('pageshow', (e) => {
    // Restauración desde bfcache: la limpieza previa dejó el contenido visible.
    if (e.persisted) void start().catch(() => {});
  });
}

initAnimations();
