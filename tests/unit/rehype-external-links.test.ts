import { describe, expect, it } from 'vitest';
import { externalLinkProperties, externalLinksPlugin } from '../../src/integrations/rehype-external-links';

describe('externalLinkProperties', () => {
  it.each(['https://example.com/x', 'HTTPS://example.com', '//example.com/x', 'https://www.puntocloud.com.co/'])(
    'marca %s como externo',
    (href) => {
      expect(externalLinkProperties({ href })).toEqual({ target: '_blank', rel: ['noopener', 'noreferrer'] });
    },
  );

  it.each([
    '/contacto',
    'software-pos',
    '#faq',
    'https://puntocloud.com.co/blog',
    'mailto:a@b.co',
    'tel:+573001112233',
  ])('no modifica %s', (href) => {
    expect(externalLinkProperties({ href })).toBeNull();
  });

  it('fusiona rel existente (arreglo o cadena) sin duplicar', () => {
    expect(
      externalLinkProperties({ href: 'https://example.com', target: '_blank', rel: ['nofollow', 'noopener'] })?.rel,
    ).toEqual(['nofollow', 'noopener', 'noreferrer']);
    expect(externalLinkProperties({ href: 'https://example.com', rel: 'nofollow noreferrer' })?.rel).toEqual([
      'nofollow',
      'noreferrer',
      'noopener',
    ]);
  });

  it('añade noopener a un enlace interno con target _blank', () => {
    expect(externalLinkProperties({ href: '/contacto', target: '_blank' })).toEqual({
      target: '_blank',
      rel: ['noopener'],
    });
  });
});

describe('externalLinksPlugin (visitante hast de Sätteri)', () => {
  const plugin = externalLinksPlugin();
  const visitar = (properties: Record<string, unknown>) => {
    const llamadas: Array<[string, unknown]> = [];
    const ctx = { setProperty: (_n: never, k: string, v: unknown) => void llamadas.push([k, v]) };
    plugin.element.visit({ properties }, ctx);
    return llamadas;
  };

  it('filtra por <a> y fija target y rel en enlaces externos', () => {
    expect(plugin.element.filter).toEqual(['a']);
    expect(visitar({ href: 'https://example.com' })).toEqual([
      ['target', '_blank'],
      ['rel', ['noopener', 'noreferrer']],
    ]);
  });

  it('no toca enlaces internos', () => {
    expect(visitar({ href: '/contacto' })).toEqual([]);
  });
});