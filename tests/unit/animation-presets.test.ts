import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ANIMATABLE_PROPS,
  ANIMATE_VALUES,
  FALLBACK_REVEAL_MS,
  JS_CLASS_SCRIPT,
  HERO_MAX_SECONDS,
  REDUCED_MAX_SECONDS,
  allowsDecorativeMotion,
  heroSequenceDuration,
  needsScrollReveal,
  resolvePreset,
} from '../../src/lib/animation-presets';

describe('animation-presets', () => {
  it('ignora valores desconocidos o vacíos', () => {
    expect(resolvePreset('nope', false)).toBeNull();
    expect(resolvePreset('', false)).toBeNull();
    expect(resolvePreset(undefined, true)).toBeNull();
  });

  it.each([false, true])('solo anima opacity/transform (reducido=%s)', (reduced) => {
    for (const v of ANIMATE_VALUES) {
      const p = resolvePreset(v, reduced)!;
      expect(p).not.toBeNull();
      for (const k of Object.keys(p.from)) expect(ANIMATABLE_PROPS).toContain(k);
    }
  });

  it('la secuencia del hero dura ≤ 1,5 s', () => {
    const hero = ANIMATE_VALUES.filter((v) => v.startsWith('hero-'));
    expect(heroSequenceDuration(hero, false)).toBeLessThanOrEqual(HERO_MAX_SECONDS);
    expect(heroSequenceDuration(hero, false)).toBeGreaterThan(0);
  });

  it('con movimiento reducido solo hay fundido ≤ 200 ms', () => {
    for (const v of ANIMATE_VALUES) {
      const p = resolvePreset(v, true)!;
      expect(Object.keys(p.from)).toEqual(['opacity']);
      expect(p.duration).toBeLessThanOrEqual(REDUCED_MAX_SECONDS);
      expect(p.delay).toBe(0);
    }
    expect(allowsDecorativeMotion(true)).toBe(false);
    expect(allowsDecorativeMotion(false)).toBe(true);
  });

  it('solo oculta para revelar lo que empieza bajo el pliegue', () => {
    expect(needsScrollReveal(100, 800)).toBe(false);
    expect(needsScrollReveal(900, 800)).toBe(true);
  });

  it('el hero y los reveals parten de opacidad 0 (igual que el CSS inicial)', () => {
    for (const v of ANIMATE_VALUES) {
      expect(resolvePreset(v, false)!.from.opacity).toBe(0);
    }
  });

  describe('estado inicial en CSS (anti-parpadeo)', () => {
    const css = readFileSync('src/styles/global.css', 'utf8');

    it('cubre cada gancho animable, solo con html.js y sin pc-anim', () => {
      for (const v of ANIMATE_VALUES) {
        expect(css).toContain(`[data-animate="${v}"]`);
      }
      expect(css).toContain('html.js:not(.pc-anim)');
      expect(JS_CLASS_SCRIPT).toContain('"js"');
    });

    it('la red de seguridad CSS coincide con FALLBACK_REVEAL_MS', () => {
      expect(css).toContain(`pc-reveal-fallback 0.2s linear ${FALLBACK_REVEAL_MS / 1000}s both`);
    });
  });
});