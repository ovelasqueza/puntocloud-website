import { describe, expect, it } from 'vitest';
import { externalLinkAttrs, isExternalHref, SITE_ORIGIN } from '../../src/lib/links';

describe('isExternalHref', () => {
  it('usa https://puntocloud.com.co como origen propio', () => {
    expect(SITE_ORIGIN).toBe('https://puntocloud.com.co');
  });

  it.each(['/contacto', 'contacto', '#faq', '?interes=software-pos', 'https://puntocloud.com.co/blog/'])(
    'trata %s como interno',
    (href) => {
      expect(isExternalHref(href)).toBe(false);
    },
  );

  it.each([
    'https://facebook.com/puntocloud',
    '//ejemplo.com/ruta',
    'http://puntocloud.com.co/',
    'https://www.puntocloud.com.co/',
    'https://puntocloud.com.co:8443/',
    'mailto:ventas@puntocloud.com.co',
    'https://wa.me/573000000000',
  ])('trata %s como externo', (href) => {
    expect(isExternalHref(href)).toBe(true);
  });
});

describe('externalLinkAttrs', () => {
  it('añade target y rel="noopener noreferrer" a enlaces externos en pestaña nueva', () => {
    expect(externalLinkAttrs('https://instagram.com/puntocloud', true)).toEqual({
      target: '_blank',
      rel: 'noopener noreferrer',
    });
  });

  it('no añade atributos si el enlace no se abre en pestaña nueva', () => {
    expect(externalLinkAttrs('https://instagram.com/puntocloud', false)).toEqual({});
    expect(externalLinkAttrs('/contacto', false)).toEqual({});
  });

  it('usa rel="noopener" para enlaces internos en pestaña nueva', () => {
    expect(externalLinkAttrs('/legal/politica-de-datos', true)).toEqual({
      target: '_blank',
      rel: 'noopener',
    });
  });
});
