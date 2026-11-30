// Motor_Animaciones (Req. 19): GSAP + ScrollTrigger.
//
// Principios:
//  - Entrada del hero sin congelamientos: corre en CSS (`@keyframes pc-hero-enter`
//    en `global.css`) sobre el hilo compositor (solo `opacity` y `transform`),
//    coordinada con las View Transitions mediante `pagereveal` (`html.pc-vt`).
//    Así el hilo principal puede cargar GSAP y el resto de módulos sin frenar
//    los títulos. Este motor espera a que termine `pc-hero-enter` (`getAnimations`)
//    para añadir `html.pc-hero-done` y activar reveals, parallax y hover magnético.
//  - Sin parpadeo en reveals: el estado inicial lo aplica el CSS ANTES del primer
//    pintado con `html.js:not(.pc-anim)`. En cuanto GSAP aplica sus estados en
//    línea añade `html.pc-anim` en el mismo instante.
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
  HERO_DONE_CLASS,
  needsScrollReveal,
  resolvePreset,
  STAGGER_SECONDS,
  VT_CLASS,
  VT_END_EVENT,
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
      const heroEls: HTMLElement[] = [];
      const reveal: HTMLElement[] = [];

      for (const el of all) {
        const preset = resolvePreset(el.dataset.animate, reducedMotion);
        if (!preset) continue; // valor desconocido: se ignora

        if (preset.kind === 'hero') {
          heroEls.push(el);
        } else if (preset.kind === 'stagger') {
          for (const item of el.querySelectorAll<HTMLElement>('[data-animate-item]')) reveal.push(item);
        } else {
          reveal.push(el);
        }
      }

      // 1) Reveals por scroll: se preparan todos en la primera carga (el CSS los
      //    ocultó); en un reinicio solo los que quedan bajo el pliegue.
      //    (La entrada del hero corre en CSS sobre el hilo compositor; ver `global.css`.)
      const pending = fresh
        ? reveal
        : reveal.filter((el) => needsScrollReveal(el.getBoundingClientRect().top, vh));
      const revealFrom = resolvePreset('fade-up', reducedMotion)!;
      // Solo el estado inicial en línea (barato). Los ScrollTrigger se crean después.
      if (pending.length > 0) gsap.set(pending, { ...revealFrom.from });

      // GSAP ya aplicó los estados iniciales en línea de los reveals: el CSS deja de ocultar.
      root.classList.add(READY_CLASS);

      // 3) Trabajo no crítico para la entrada. Crear los ScrollTrigger lee la
      //    geometría de cada elemento (diseño forzado) y el parallax/hover
      //    magnético no se ven hasta después: se hace al terminar el hero para no
      //    bloquear el hilo principal a mitad de la entrada (se veía como una pausa).
      const cleanups: Array<() => void> = [];
      let alive = true;
      let started = false;
      const detachEarly: Array<() => void> = [];

      const startExtras = () => {
        if (started || !alive) return;
        started = true;
        detachEarly.forEach((fn) => fn());
        ctx.add(() => {
          if (pending.length > 0) {
            ScrollTrigger.batch(pending, {
              start: 'top 90%',
              once: true,
              onEnter: (batch) => {
                gsap.set(batch, { willChange: reducedMotion ? 'opacity' : 'transform, opacity' });
                gsap.to(batch, {
                  ...restState(revealFrom.from),
                  duration: revealFrom.duration,
                  ease: 'power2.out',
                  stagger: reducedMotion ? 0 : STAGGER_SECONDS,
                  overwrite: 'auto',
                  clearProps: 'opacity,transform,willChange',
                });
              },
            });
          }

          if (!allowsDecorativeMotion(reducedMotion)) return;

          // Parallax suave del hero-media (transform, ligado al scroll).
          const media = document.querySelector<HTMLElement>('[data-animate="hero-media"]');
          if (media && ctx.conditions?.wide) {
            gsap.to(media, {
              y: -36,
              ease: 'none',
              scrollTrigger: { trigger: media, start: 'top top', end: 'bottom top', scrub: 0.6 },
            });
          }

          // Hover magnético en los CTA del hero (solo puntero fino).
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
        });
      };

      // Fin de la entrada del hero: se reanudan las animaciones decorativas (CSS) y
      // se crea lo diferido en un tick posterior para no sumar ambos al mismo fotograma.
      let heroCompleted = false;
      const heroDone = () => {
        if (!alive || heroCompleted) return;
        heroCompleted = true;
        root.classList.add(HERO_DONE_CLASS);
        setTimeout(startExtras, 0);
      };

      const awaitHeroCss = () => {
        if (!alive) return;
        const running: Promise<unknown>[] = [];
        for (const el of heroEls) {
          if (typeof el.getAnimations !== 'function') continue;
          for (const anim of el.getAnimations()) {
            if (
              'animationName' in anim &&
              (anim as CSSAnimation).animationName === 'pc-hero-enter' &&
              anim.playState !== 'finished'
            ) {
              running.push(anim.finished.catch(() => {}));
            }
          }
        }
        if (running.length === 0) {
          heroDone();
        } else {
          void Promise.all(running).then(heroDone);
        }
      };

      if (fresh && heroEls.length > 0 && !root.classList.contains(HERO_DONE_CLASS)) {
        if (root.classList.contains(VT_CLASS)) {
          // View Transition activa: esperar a que termine y el navegador arranque `pc-hero-enter`.
          const onVtEnd = () => {
            if (!alive) return;
            requestAnimationFrame(awaitHeroCss);
          };
          window.addEventListener(VT_END_EVENT, onVtEnd, { once: true });
          cleanups.push(() => window.removeEventListener(VT_END_EVENT, onVtEnd));
        } else {
          awaitHeroCss();
        }
        // Si la persona ya se desplaza (ancla, scroll restaurado o rueda durante la
        // entrada), los reveals no pueden esperar: se crean en ese momento.
        const early = () => startExtras();
        if (window.scrollY > 0) {
          startExtras();
        } else {
          window.addEventListener('scroll', early, { once: true, passive: true });
          detachEarly.push(() => window.removeEventListener('scroll', early));
        }
      } else if (root.classList.contains(VT_CLASS)) {
        // Sin hero pero con View Transition activa: esperar a que termine antes de
        // disparar ScrollTrigger.batch para no animar sobre la instantánea.
        const onVtEnd = () => heroDone();
        window.addEventListener(VT_END_EVENT, onVtEnd, { once: true });
        cleanups.push(() => window.removeEventListener(VT_END_EVENT, onVtEnd));
      } else {
        // Sin hero (o reinicio desde bfcache): no hay entrada que proteger.
        heroDone();
      }

      return () => {
        alive = false;
        detachEarly.forEach((fn) => fn());
        cleanups.forEach((fn) => fn());
      };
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
