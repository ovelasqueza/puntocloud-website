import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import HeroPosVisual from '../../src/components/sections/HeroPosVisual.astro';
import HeroWebVisual from '../../src/components/sections/HeroWebVisual.astro';
import HeroAiVisual from '../../src/components/sections/HeroAiVisual.astro';

const visuals = [
  { nombre: 'HeroPosVisual', componente: HeroPosVisual, selector: '[data-pos-visual]' },
  { nombre: 'HeroWebVisual', componente: HeroWebVisual, selector: '[data-web-visual]' },
  { nombre: 'HeroAiVisual', componente: HeroAiVisual, selector: '[data-ai-visual]' },
] as const;

async function render(componente: (typeof visuals)[number]['componente']) {
  const container = await AstroContainer.create();
  return parse(await container.renderToString(componente));
}

describe('HeroPosVisual: módulos rotulados', () => {
  it('muestra los módulos del POS y la insignia DIAN', async () => {
    const root = await render(HeroPosVisual);
    const text = root.querySelector('[data-pos-visual]')?.text.replace(/\s+/g, ' ') ?? '';
    for (const palabra of ['Ventas', 'Inventario', 'Facturación', 'Estadísticas', 'Reportes', 'Controles', 'DIAN', 'Stock bajo', 'Aceptada', 'En la nube']) {
      expect(text).toContain(palabra);
    }
  });
});

describe.each(visuals)('$nombre', ({ componente, selector }) => {
  it('es decorativo: el contenedor raíz tiene aria-hidden="true"', async () => {
    const root = await render(componente);
    expect(root.querySelector(selector)?.getAttribute('aria-hidden')).toBe('true');
  });

  it('no contiene elementos enfocables ni tabindex', async () => {
    const root = await render(componente);
    expect(root.querySelectorAll('a, button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]')).toHaveLength(0);
    for (const svg of root.querySelectorAll('svg')) {
      expect(svg.getAttribute('focusable')).toBe('false');
    }
  });

  it('no muestra precios ni cifras', async () => {
    const root = await render(componente);
    const text = root.querySelector(selector)?.text.replace(/\s+/g, ' ').trim() ?? '';
    expect(text).not.toMatch(/[$€]|COP|\d/);
  });

  it('no usa imágenes ni vídeo y no introduce púrpura ni magenta', async () => {
    const root = await render(componente);
    expect(root.querySelectorAll('img, image, video, canvas, picture')).toHaveLength(0);
    expect(root.toString()).not.toMatch(/purple|magenta|violet|fuchsia/i);
  });
});
