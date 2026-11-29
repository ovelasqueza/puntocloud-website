import { describe, expect, it } from 'vitest';
import {
  checkHtmlPages,
  extractPageInfo,
  routeFromHtmlFile,
} from '../../src/lib/html-checks';

function page(opts: {
  title?: string;
  description?: string;
  canonical?: string;
  body?: string;
  lang?: string;
  og?: string;
}): string {
  const { title, description, canonical, body = '<h1>Hola</h1><h2>Sub</h2>', lang = 'es-CO', og } = opts;
  return `<!doctype html><html lang="${lang}"><head>
${title ? `<title>${title}</title>` : ''}
${description ? `<meta name="description" content="${description}">` : ''}
${og ? `<meta property="og:image" content="${og}">` : ''}
${canonical ? `<link rel="canonical" href="${canonical}">` : ''}
</head><body>${body}</body></html>`;
}

const og = 'https://puntocloud.com.co/og/default.jpg';
const ok = (ruta: string, n: string) => ({
  ruta,
  html: page({
    title: `Titulo ${n}`,
    description: `Descripcion ${n}`,
    canonical: `https://puntocloud.com.co${ruta === '/' ? '/' : ruta}`,
    og,
  }),
});

describe('routeFromHtmlFile', () => {
  it('mapea archivos .html a rutas', () => {
    expect(routeFromHtmlFile('index.html')).toBe('/');
    expect(routeFromHtmlFile('software-pos.html')).toBe('/software-pos');
    expect(routeFromHtmlFile('blog\\categoria\\hardware-pos.html')).toBe('/blog/categoria/hardware-pos');
  });
});

describe('extractPageInfo', () => {
  it('extrae metadatos y encabezados', () => {
    const info = extractPageInfo(
      page({ title: 'T &amp; U', description: 'D', canonical: 'https://x/', og, body: '<h1>a</h1><h2>b</h2>' }),
    );
    expect(info).toMatchObject({ lang: 'es-CO', title: 'T & U', description: 'D', ogImage: og, headings: [1, 2] });
  });
});

describe('checkHtmlPages', () => {
  it('acepta un conjunto válido', () => {
    expect(checkHtmlPages([ok('/', 'a'), ok('/software-pos', 'b')])).toEqual([]);
  });

  it('detecta dos h1', () => {
    const p = { ruta: '/a', html: page({ title: 't', description: 'd', canonical: 'https://puntocloud.com.co/a', og, body: '<h1>1</h1><h1>2</h1>' }) };
    expect(checkHtmlPages([p]).join()).toMatch(/2 elementos h1/);
  });

  it('detecta salto de nivel', () => {
    const p = { ruta: '/a', html: page({ title: 't', description: 'd', canonical: 'https://puntocloud.com.co/a', og, body: '<h1>1</h1><h3>3</h3>' }) };
    expect(checkHtmlPages([p]).join()).toMatch(/h1 seguido de h3/);
  });

  it('detecta título duplicado informando ambas rutas', () => {
    const a = ok('/a', 'x');
    const b = { ruta: '/b', html: a.html.replace('/a', '/b').replace('Descripcion x', 'Otra') };
    const msg = checkHtmlPages([a, b]).join();
    expect(msg).toMatch(/title duplicado en "\/a" y "\/b"/);
  });

  it('detecta canónica distinta de la ruta o ausente', () => {
    const bad = { ruta: '/a', html: page({ title: 't', description: 'd', canonical: 'https://puntocloud.com.co/z', og }) };
    const none = { ruta: '/b', html: page({ title: 'u', description: 'e', og }) };
    const msg = checkHtmlPages([bad, none]).join('\n');
    expect(msg).toMatch(/no coincide con la ruta/);
    expect(msg).toMatch(/Falta <link rel="canonical">/);
  });

  it('detecta metadatos faltantes y ruta inválida', () => {
    const p = { ruta: '/Mala_Ruta', html: page({ canonical: 'https://puntocloud.com.co/Mala_Ruta' }) };
    const msg = checkHtmlPages([p]).join('\n');
    expect(msg).toMatch(/falta title/);
    expect(msg).toMatch(/falta description/);
    expect(msg).toMatch(/falta ogImage/);
    expect(msg).toMatch(/minúsculas/);
  });

  it('excluye rutas indicadas de la unicidad', () => {
    const a = ok('/404', 'x');
    const b = { ruta: '/gracias', html: a.html.replace('/404', '/gracias') };
    expect(
      checkHtmlPages([a, b], { excludeFromUniqueness: ['/404', '/gracias'] }),
    ).toEqual([]);
  });
});
