import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import ThemeToggle from '../../src/components/ThemeToggle.astro';
import {
  DEFAULT_SCHEME,
  THEME_INIT_SCRIPT,
  THEME_STORAGE_KEY,
  metaContentFor,
  nextStoredScheme,
  parseStoredScheme,
  renderedScheme,
} from '../../src/lib/theme';

describe('parseStoredScheme y metaContentFor', () => {
  it('acepta solo "light" y "dark"', () => {
    expect(parseStoredScheme('light')).toBe('light');
    expect(parseStoredScheme('dark')).toBe('dark');
    expect(parseStoredScheme('light dark')).toBeNull();
    expect(parseStoredScheme('azul')).toBeNull();
    expect(parseStoredScheme(null)).toBeNull();
  });

  it('sin valor guardado el <meta> es "light" (claro por defecto)', () => {
    expect(DEFAULT_SCHEME).toBe('light');
    expect(metaContentFor(null)).toBe('light');
    expect(metaContentFor('dark')).toBe('dark');
  });

  it('el modo visible es el guardado o, si no hay, el claro (nunca el del sistema)', () => {
    expect(renderedScheme(null)).toBe('light');
    expect(renderedScheme('dark')).toBe('dark');
    expect(renderedScheme('light')).toBe('light');
  });
});

describe('nextStoredScheme', () => {
  it('desde el claro por defecto guarda "dark"', () => {
    expect(nextStoredScheme(null)).toBe('dark');
  });

  it('desde el oscuro borra el valor guardado y vuelve al claro por defecto', () => {
    expect(nextStoredScheme('dark')).toBeNull();
  });

  it('un "light" guardado por versiones anteriores equivale al valor por defecto', () => {
    expect(nextStoredScheme('light')).toBe('dark');
  });

  it('dos pulsaciones vuelven al estado inicial', () => {
    expect(nextStoredScheme(nextStoredScheme(null))).toBeNull();
  });
});

describe('THEME_INIT_SCRIPT', () => {
  function run(storage: { getItem(key: string): string | null }) {
    const meta = { content: 'light' };
    const document = { querySelector: (selector: string) => (selector === 'meta[name="color-scheme"]' ? meta : null) };
    new Function('localStorage', 'document', THEME_INIT_SCRIPT)(storage, document);
    return meta.content;
  }

  it('aplica el modo oscuro guardado al <meta>', () => {
    const stored = new Map([[THEME_STORAGE_KEY, 'dark']]);
    expect(run({ getItem: (key) => stored.get(key) ?? null })).toBe('dark');
  });

  it('deja el <meta> en "light" sin valor, con "light" o con valores desconocidos', () => {
    expect(run({ getItem: () => null })).toBe('light');
    expect(run({ getItem: () => 'light' })).toBe('light');
    expect(run({ getItem: () => 'azul' })).toBe('light');
    expect(run({ getItem: () => 'light dark' })).toBe('light');
  });

  it('no consulta la preferencia del sistema operativo', () => {
    expect(THEME_INIT_SCRIPT).not.toContain('matchMedia');
    expect(THEME_INIT_SCRIPT).not.toContain('prefers-color-scheme');
  });

  it('no falla si localStorage lanza un error', () => {
    expect(
      run({
        getItem: () => {
          throw new Error('SecurityError');
        },
      }),
    ).toBe('light');
  });
});
describe('ThemeToggle.astro', () => {
  it('es un botón con área táctil y las dos acciones en español', async () => {
    const container = await AstroContainer.create();
    const root = parse(await container.renderToString(ThemeToggle));
    const button = root.querySelector('button[data-theme-toggle]')!;
    expect(button.getAttribute('type')).toBe('button');
    expect(button.classList.contains('touch-target')).toBe(true);
    const labels = button.querySelectorAll('.sr-only').map((el) => el.text.trim());
    expect(labels).toEqual(['Cambiar a modo oscuro', 'Cambiar a modo claro']);
    for (const svg of button.querySelectorAll('svg')) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
    }
  });
});
