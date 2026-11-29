import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import SectionHeading from '../../src/components/sections/SectionHeading.astro';
import { DISPLAY_FONT_URL, PRIMARY_FONT_URL } from '../../src/lib/fonts';

async function render(props: Record<string, unknown>, html = 'Título <span class="pc-mark">clave</span>') {
  const container = await AstroContainer.create();
  const out = await container.renderToString(SectionHeading, {
    props,
    slots: { default: html },
  });
  return parse(out);
}

describe('SectionHeading', () => {
  it('renderiza un h2 con id, gancho de animación y marcador', async () => {
    const root = await render({ id: 'x-titulo' });
    const header = root.querySelector('header.pc-heading')!;
    expect(header.getAttribute('data-animate')).toBe('fade-up');
    const h2 = root.querySelector('h2')!;
    expect(h2.getAttribute('id')).toBe('x-titulo');
    expect(h2.querySelector('.pc-mark')?.text).toBe('clave');
    expect(root.querySelector('.pc-heading__eyebrow')).toBeNull();
    expect(root.querySelector('.pc-heading__sub')).toBeNull();
  });

  it('admite rótulo, subtítulo, nivel y desactivar la animación', async () => {
    const root = await render({ nivel: 3, eyebrow: 'Rótulo', subtitulo: 'Apoyo', animate: false });
    expect(root.querySelector('h3')).not.toBeNull();
    expect(root.querySelector('h2')).toBeNull();
    expect(root.querySelector('.pc-heading__eyebrow')?.text).toBe('Rótulo');
    expect(root.querySelector('.pc-heading__sub')?.text).toBe('Apoyo');
    expect(root.querySelector('header')?.hasAttribute('data-animate')).toBe(false);
  });
});

describe('fuentes autoalojadas', () => {
  it('los archivos de las dos familias y sus licencias existen en public/fonts', () => {
    for (const url of [PRIMARY_FONT_URL, DISPLAY_FONT_URL]) {
      expect(existsSync(`public${url}`)).toBe(true);
    }
    expect(existsSync('public/fonts/PlusJakartaSans-LICENSE.txt')).toBe(true);
  });

  it('fonts.css declara la fuente de títulos con swap y respaldo métrico', () => {
    const css = readFileSync('src/styles/fonts.css', 'utf8');
    expect(css).toContain(DISPLAY_FONT_URL);
    expect(css).toMatch(/font-family: 'Plus Jakarta Sans Fallback'[\s\S]*?size-adjust/);
    expect(css).toContain('--font-family-display');
    expect(css).not.toMatch(/https?:\/\//);
  });
});