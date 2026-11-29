import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import HeroEcosystem from '../../src/components/sections/HeroEcosystem.astro';

async function render() {
  const container = await AstroContainer.create();
  return parse(await container.renderToString(HeroEcosystem));
}

describe('HeroEcosystem', () => {
  it('es decorativo: el contenedor raíz tiene aria-hidden="true"', async () => {
    const root = await render();
    const eco = root.querySelector('[data-eco]');
    expect(eco?.getAttribute('aria-hidden')).toBe('true');
  });

  it('no contiene elementos enfocables ni tabindex', async () => {
    const root = await render();
    expect(root.querySelectorAll('a, button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]')).toHaveLength(0);
    for (const svg of root.querySelectorAll('svg')) {
      expect(svg.getAttribute('focusable')).toBe('false');
    }
  });

  it('no muestra precios ni cifras (solo etiquetas cortas)', async () => {
    const root = await render();
    const text = root.querySelector('[data-eco]')?.text.replace(/\s+/g, ' ').trim() ?? '';
    expect(text).not.toMatch(/[$€]|COP|\d/);
    const tags = root.querySelectorAll('.eco__tag').map((t) => t.text.trim());
    expect(tags).toEqual(['Software POS', 'Desarrollo web', 'IA y automatización', 'Equipos POS']);
  });

  it('dibuja el concentrador, cuatro nodos y cuatro conectores', async () => {
    const root = await render();
    expect(root.querySelectorAll('.eco__hub')).toHaveLength(1);
    expect(root.querySelectorAll('.eco__node')).toHaveLength(4);
    expect(root.querySelectorAll('.eco__link')).toHaveLength(4);
    expect(root.querySelectorAll('video, canvas, picture')).toHaveLength(0);
    // Órbita: cada tarjeta cuelga de pivote > brazo, y cada conector de un pivote gemelo (mismo ángulo y radio).
    expect(root.querySelectorAll('.eco__orbit > .eco__arm > .eco__node')).toHaveLength(4);
    const spokes = root.querySelectorAll('.eco__spoke');
    const orbits = root.querySelectorAll('.eco__orbit');
    expect(spokes).toHaveLength(4);
    spokes.forEach((spoke, i) => {
      expect(spoke.querySelectorAll('.eco__link')).toHaveLength(1);
      expect(spoke.getAttribute('style')).toBe(orbits[i]?.getAttribute('style')?.replace(/; --z: \d+/, ''));
      expect(spoke.querySelector('.eco__link')?.getAttribute('data-n')).toBe(orbits[i]?.querySelector('.eco__node')?.getAttribute('data-n'));
    });
    // Única imagen permitida: el glifo del logotipo (decorativo, con dimensiones explícitas).
    const images = root.querySelectorAll('img, image');
    expect(images).toHaveLength(1);
    expect(images[0]?.getAttribute('href')).toBe('/logo-glyph.webp');
    expect(images[0]?.getAttribute('width')).toBeTruthy();
    expect(images[0]?.getAttribute('height')).toBeTruthy();
  });

  it('no introduce colores fuera de los tokens en el código (sin púrpura ni magenta)', async () => {
    const root = await render();
    const html = root.toString();
    expect(html).not.toMatch(/purple|magenta|violet|fuchsia/i);
  });
});

