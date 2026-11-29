import { describe, expect, it } from 'vitest';
import {
  firstParagraph,
  firstSentence,
  productMetaDescription,
  productPageTitle,
  quoteFormHref,
} from '../../src/lib/product-page';
import { readPrefill } from '../../src/lib/form-prefill';
import {
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  TITLE_MAX,
  TITLE_MIN,
} from '../../src/lib/seo';

const len = (s: string) => Array.from(s).length;

describe('firstParagraph / firstSentence', () => {
  it('ignora comentarios HTML y devuelve texto plano del primer párrafo', () => {
    const md = '<!-- PROVISIONAL -->\n\nLa **impresora** [térmica](/x) imprime. Segunda oración.\n\nOtro párrafo.';
    expect(firstParagraph(md)).toBe('La impresora térmica imprime. Segunda oración.');
    expect(firstSentence(firstParagraph(md))).toBe('La impresora térmica imprime.');
  });

  it('devuelve vacío sin cuerpo', () => {
    expect(firstParagraph(undefined)).toBe('');
    expect(firstParagraph('<!-- solo comentario -->')).toBe('');
  });
});

describe('productPageTitle', () => {
  it('añade la marca y respeta 30–60 caracteres', () => {
    const t = productPageTitle('Impresora térmica de 80 mm USB + Ethernet');
    expect(t.endsWith('| PuntoCloud')).toBe(true);
    expect(len(t)).toBeGreaterThanOrEqual(TITLE_MIN);
    expect(len(t)).toBeLessThanOrEqual(TITLE_MAX);
  });

  it('recorta nombres largos y completa los cortos', () => {
    const largo = productPageTitle('Combo Restaurante Profesional con software POS y capacitación presencial');
    expect(len(largo)).toBeLessThanOrEqual(TITLE_MAX);
    expect(largo).toContain('…');
    const corto = productPageTitle('Lector 2D');
    expect(len(corto)).toBeGreaterThanOrEqual(TITLE_MIN);
  });
});

describe('productMetaDescription', () => {
  const base = { nombre: 'Lector 2D de escritorio', precio: 189000, ivaIncluido: true };

  it('usa la primera oración del cuerpo cuando cabe', () => {
    const cuerpo = 'Lector de códigos de barras 1D y 2D para el mostrador, con lectura rápida de QR.\n\nMás texto.';
    expect(productMetaDescription({ ...base, cuerpo })).toBe(
      'Lector de códigos de barras 1D y 2D para el mostrador, con lectura rápida de QR.',
    );
  });

  it('recorta oraciones largas a 160 caracteres', () => {
    const cuerpo = 'palabra '.repeat(40).trim() + '.';
    const d = productMetaDescription({ ...base, cuerpo });
    expect(len(d)).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(len(d)).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(d.endsWith('…')).toBe(true);
  });

  it('completa oraciones cortas y usa respaldo sin cuerpo, con el precio formateado', () => {
    const corta = productMetaDescription({ ...base, cuerpo: 'Lector rápido.' });
    expect(len(corta)).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(corta).toContain('$ 189.000');
    const sin = productMetaDescription(base);
    expect(len(sin)).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(len(sin)).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(sin).toContain('Lector 2D de escritorio');
  });
});

describe('quoteFormHref', () => {
  it('preselecciona interés y producto; readPrefill recupera el nombre', () => {
    const nombre = 'Impresora térmica de 80 mm USB + Ethernet';
    const href = quoteFormHref(nombre);
    expect(href.startsWith('/contacto?interes=hardware-pos&producto=')).toBe(true);
    expect(href.endsWith('#formulario')).toBe(true);
    const query = href.slice(href.indexOf('?') + 1, href.indexOf('#'));
    expect(readPrefill(query)).toEqual({ interes: 'hardware-pos', producto: nombre });
  });
});
