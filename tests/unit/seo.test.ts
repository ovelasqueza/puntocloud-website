import { describe, expect, it } from 'vitest';
import {
  MetadatosError,
  buildMeta,
  buildMetaTags,
  canonicalUrl,
  isValidRoutePath,
  shouldNoindex,
  validateMetaSet,
  type MetaIssue,
} from '../../src/lib/seo';

const TITLE = 'Software POS para comercios en Colombia | PuntoCloud'; // 52
const DESCRIPTION =
  'Software POS con facturación electrónica, inventario y reportes para tiendas y restaurantes en Colombia.'; // > 70
const OG = { src: '/og/software-pos.png', width: 1200, height: 630 };

function issuesOf(fn: () => unknown): readonly MetaIssue[] {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(MetadatosError);
    return (error as MetadatosError).problemas;
  }
  throw new Error('Se esperaba MetadatosError');
}

describe('buildMeta', () => {
  it('produce los metadatos de una página válida', () => {
    const meta = buildMeta({ path: '/software-pos', title: TITLE, description: DESCRIPTION, ogImage: OG });
    expect(meta).toMatchObject({
      title: TITLE,
      description: DESCRIPTION,
      canonical: 'https://puntocloud.com.co/software-pos',
      ogImage: 'https://puntocloud.com.co/og/software-pos.png',
      ogImageAlt: TITLE,
      type: 'website',
      locale: 'es_CO',
      twitterCard: 'summary_large_image',
      noindex: false,
    });
  });

  it('normaliza la ruta de build.format "file"', () => {
    const meta = buildMeta({ path: '/software-pos.html', title: TITLE, description: DESCRIPTION, ogImage: OG });
    expect(meta.canonical).toBe('https://puntocloud.com.co/software-pos');
  });

  it('informa ruta y campo de cada problema', () => {
    const problemas = issuesOf(() =>
      buildMeta({ path: '/Software_POS', title: 'Corto', ogImage: { ...OG, width: 800 } }),
    );
    expect(problemas.map((p) => (p.tipo === 'duplicado' ? p.campo : `${p.tipo}:${p.campo}`))).toEqual([
      'invalido:path',
      'invalido:title',
      'faltante:description',
      'invalido:ogImage',
    ]);
    expect(problemas.every((p) => p.tipo === 'duplicado' || p.ruta === '/Software_POS')).toBe(true);
  });

  it('exige la imagen Open Graph', () => {
    const problemas = issuesOf(() => buildMeta({ path: '/', title: TITLE, description: DESCRIPTION }));
    expect(problemas).toEqual([expect.objectContaining({ tipo: 'faltante', campo: 'ogImage', ruta: '/' })]);
  });

  it('acepta los límites exactos de longitud', () => {
    expect(() =>
      buildMeta({ path: '/', title: 'a'.repeat(30), description: 'b'.repeat(160), ogImage: OG }),
    ).not.toThrow();
    expect(() =>
      buildMeta({ path: '/', title: 'a'.repeat(61), description: 'b'.repeat(70), ogImage: OG }),
    ).toThrow(MetadatosError);
  });

  it('emite las etiquetas Open Graph y Twitter Card', () => {
    const tags = buildMetaTags(buildMeta({ path: '/', title: TITLE, description: DESCRIPTION, ogImage: OG }));
    const byKey = Object.fromEntries(tags.map((t) => [t.key, t.content]));
    expect(byKey).toMatchObject({
      'og:title': TITLE,
      'og:description': DESCRIPTION,
      'og:url': 'https://puntocloud.com.co/',
      'og:image': 'https://puntocloud.com.co/og/software-pos.png',
      'og:type': 'website',
      'og:locale': 'es_CO',
      'twitter:card': 'summary_large_image',
    });
  });
});

describe('canonicalUrl', () => {
  it.each([
    ['/', 'https://puntocloud.com.co/'],
    ['/software-pos/', 'https://puntocloud.com.co/software-pos'],
    ['/hardware-pos?categoria=impresora#x', 'https://puntocloud.com.co/hardware-pos'],
    ['//blog//2', 'https://puntocloud.com.co/blog/2'],
    ['/index.html', 'https://puntocloud.com.co/'],
    ['https://puntocloud.com.co/contacto/?a=1', 'https://puntocloud.com.co/contacto'],
  ])('%s → %s', (input, expected) => {
    expect(canonicalUrl(input)).toBe(expected);
  });

  it('rechaza otros orígenes y rutas relativas', () => {
    expect(() => canonicalUrl('https://example.com/x')).toThrow(MetadatosError);
    expect(() => canonicalUrl('software-pos')).toThrow(MetadatosError);
  });
});

describe('isValidRoutePath', () => {
  it.each(['/', '/software-pos', '/hardware-pos/combos', '/blog/2'])('acepta %s', (path) => {
    expect(isValidRoutePath(path)).toBe(true);
  });

  it.each(['', 'software-pos', '/Software-POS', '/software_pos', '/software-pos/', '/a--b', '/-a', '/categoría', '/a?b=1'])(
    'rechaza %s',
    (path) => {
      expect(isValidRoutePath(path)).toBe(false);
    },
  );
});

describe('shouldNoindex', () => {
  it('indexa solo el dominio de producción sin marca', () => {
    expect(shouldNoindex({ host: 'puntocloud.com.co' })).toBe(false);
    expect(shouldNoindex({ host: 'https://PuntoCloud.com.co:443/' })).toBe(false);
    expect(shouldNoindex({ host: 'puntocloud.com.co', noindex: true })).toBe(true);
    expect(shouldNoindex({ host: 'rama.puntocloud.workers.dev' })).toBe(true);
    expect(shouldNoindex({ host: 'www.puntocloud.com.co' })).toBe(true);
    expect(shouldNoindex({ host: '' })).toBe(true);
  });
});

describe('validateMetaSet', () => {
  it('acepta páginas completas y únicas', () => {
    expect(() =>
      validateMetaSet([
        { ruta: '/', title: 'A', description: 'B', ogImage: 'x' },
        { ruta: '/blog', title: 'C', description: 'D', ogImage: 'x' },
      ]),
    ).not.toThrow();
  });

  it('informa ambas rutas ante duplicados y los campos faltantes', () => {
    const problemas = issuesOf(() =>
      validateMetaSet([
        { ruta: '/', title: 'A', description: 'B', ogImage: 'x' },
        { ruta: '/blog', title: ' A ', description: 'D' },
      ]),
    );
    expect(problemas).toEqual([
      { tipo: 'faltante', ruta: '/blog', campo: 'ogImage', motivo: expect.any(String) },
      { tipo: 'duplicado', campo: 'title', rutas: ['/', '/blog'], valor: 'A' },
    ]);
  });
});
