import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import ResponsiveImage from '../../src/components/ResponsiveImage.astro';
import FontPreload from '../../src/components/FontPreload.astro';
import sample from '../fixtures/sample-1600x900.jpg';
import {
  defaultSizes,
  displayDimensions,
  loadingAttributes,
  responsiveWidths,
} from '../../src/lib/responsive-image';

describe('responsive-image (lógica pura)', () => {
  it('deriva la altura de la proporción original', () => {
    expect(displayDimensions({ width: 1600, height: 900 }, { width: 800 })).toEqual({
      width: 800,
      height: 450,
    });
    expect(displayDimensions({ width: 1600, height: 900 })).toEqual({ width: 1600, height: 900 });
  });

  it('no escala por encima del ancho original', () => {
    expect(displayDimensions({ width: 400, height: 300 }, { width: 800 })).toEqual({
      width: 400,
      height: 300,
    });
  });

  it('genera anchos ordenados, sin duplicados y con tope de 2x o del original', () => {
    expect(responsiveWidths(480, 1600)).toEqual([320, 480, 640, 768, 960]);
    expect(responsiveWidths(1200, 1600)).toEqual([320, 480, 640, 768, 960, 1200, 1280, 1600]);
    expect(responsiveWidths(300, 200)).toEqual([200]);
  });

  it('rechaza dimensiones no positivas', () => {
    expect(() => responsiveWidths(0, 100)).toThrow(RangeError);
    expect(() => displayDimensions({ width: 100, height: 0 })).toThrow(RangeError);
  });

  it('nunca combina fetchpriority="high" con loading="lazy"', () => {
    expect(loadingAttributes(true)).toEqual({ loading: 'eager', decoding: 'sync', fetchpriority: 'high' });
    expect(loadingAttributes(false)).toEqual({ loading: 'lazy', decoding: 'async' });
    expect(defaultSizes(800)).toBe('(min-width: 800px) 800px, 100vw');
  });
});

describe('ResponsiveImage.astro', () => {
  async function render(props: Record<string, unknown>) {
    const container = await AstroContainer.create();
    return parse(await container.renderToString(ResponsiveImage, { props }));
  }

  it('emite <picture> con AVIF y WebP, srcset por ancho, dimensiones y lazy por defecto', async () => {
    const root = await render({ src: sample, alt: 'Terminal POS', width: 800 });
    const sources = root.querySelectorAll('picture > source');
    expect(sources.map((s) => s.getAttribute('type'))).toEqual(['image/avif', 'image/webp']);
    for (const source of sources) {
      expect(source.getAttribute('srcset')).toMatch(/ \d+w(,|$)/);
      expect(source.getAttribute('sizes')).toBe('(min-width: 800px) 800px, 100vw');
    }
    const img = root.querySelector('picture > img')!;
    expect(img.getAttribute('alt')).toBe('Terminal POS');
    expect(img.getAttribute('width')).toBe('800');
    expect(img.getAttribute('height')).toBe('450');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.hasAttribute('fetchpriority')).toBe(false);
  });

  it('marca la imagen LCP con fetchpriority="high" y sin loading="lazy"', async () => {
    const root = await render({ src: sample, alt: 'Hero', priority: true });
    const img = root.querySelector('img')!;
    expect(img.getAttribute('fetchpriority')).toBe('high');
    expect(img.getAttribute('loading')).not.toBe('lazy');
  });

  it('acepta alt vacío para imágenes decorativas y rechaza alt solo con espacios', async () => {
    const root = await render({ src: sample, alt: '' });
    expect(root.querySelector('img')!.getAttribute('alt')).toBe('');
    await expect(render({ src: sample, alt: '   ' })).rejects.toThrow(/alt/);
  });

  it('emite <img> con dimensiones explícitas para rutas de public/', async () => {
    const root = await render({ src: '/images/logo.png', alt: 'Logo', width: 120, height: 60 });
    expect(root.querySelector('picture')).toBeNull();
    const img = root.querySelector('img')!;
    expect(img.getAttribute('width')).toBe('120');
    expect(img.getAttribute('height')).toBe('60');
    expect(img.getAttribute('loading')).toBe('lazy');
  });
});

describe('FontPreload.astro', () => {
  it('precarga la fuente de títulos y la de cuerpo con crossorigin', async () => {
    const container = await AstroContainer.create();
    const links = parse(await container.renderToString(FontPreload)).querySelectorAll('link');
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/fonts/plus-jakarta-sans-latin-wght-normal.woff2',
      '/fonts/inter-latin-wght-normal.woff2',
    ]);
    for (const link of links) {
      expect(link.getAttribute('rel')).toBe('preload');
      expect(link.getAttribute('as')).toBe('font');
      expect(link.getAttribute('type')).toBe('font/woff2');
      expect(link.hasAttribute('crossorigin')).toBe(true);
    }
  });
});
