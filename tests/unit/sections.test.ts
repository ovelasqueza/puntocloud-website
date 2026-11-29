import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import ArticleCard from '../../src/components/sections/ArticleCard.astro';
import Faq from '../../src/components/sections/Faq.astro';
import Hero from '../../src/components/sections/Hero.astro';
import PriceTag from '../../src/components/sections/PriceTag.astro';
import PricingTable from '../../src/components/sections/PricingTable.astro';
import ProductCard from '../../src/components/sections/ProductCard.astro';
import ServiceCard from '../../src/components/sections/ServiceCard.astro';
import TrustSignals from '../../src/components/sections/TrustSignals.astro';
import { businessLines, posPlans } from '../../src/config/site';
import { fromJsonLd, type FaqPageLd } from '../../src/lib/structured-data';
import { productTransitionName } from '../../src/lib/view-transition';

async function render(
  component: Parameters<AstroContainer['renderToString']>[0],
  props: Record<string, unknown> = {},
  slots?: Record<string, string>,
) {
  const container = await AstroContainer.create();
  return parse(await container.renderToString(component, { props, slots }));
}

describe('PriceTag', () => {
  it('formatea con formatCOP y muestra "IVA incluido" solo si corresponde (Req. 9.1, 9.5)', async () => {
    const incluido = await render(PriceTag, { precio: 1250000, ivaIncluido: true });
    expect(incluido.querySelector('data')?.text).toBe('$ 1.250.000');
    expect(incluido.querySelector('data')?.getAttribute('value')).toBe('1250000');
    expect(incluido.text).toContain('IVA incluido');

    const sinIva = await render(PriceTag, { precio: 100000, ivaIncluido: false, periodo: '/mes', desde: true });
    expect(sinIva.text).not.toContain('IVA incluido');
    expect(sinIva.text).toContain('más IVA');
    expect(sinIva.text).toContain('Desde');
    expect(sinIva.text).toContain('/mes');

    const omitido = await render(PriceTag, { precio: 100000, ivaIncluido: false, mostrarIva: false, periodo: '/mes' });
    expect(omitido.text).not.toContain('IVA');
    expect(omitido.querySelector('small')).toBeNull();
    expect(omitido.querySelector('data')?.text).toBe('$ 100.000');
  });
});

describe('Hero', () => {
  it('contiene un único h1, el subtítulo y los ganchos de animación; el contenido no está oculto (Req. 2.1, 19.4)', async () => {
    const root = await render(
      Hero,
      { titulo: 'Vende más', resaltado: 'con PuntoCloud', subtitulo: 'POS, hardware, web e IA.' },
      { default: '<a href="/contacto">Cotizar</a>' },
    );
    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('h1')?.text).toContain('Vende más');
    expect(root.querySelector('h1 .hero__highlight')?.text).toBe('con PuntoCloud');
    expect(root.querySelector('[data-animate="hero-subtitle"]')?.text).toBe('POS, hardware, web e IA.');
    expect(root.querySelector('[data-animate="hero-actions"] a')?.getAttribute('href')).toBe('/contacto');
    expect(root.querySelector('[hidden]')).toBeNull();
  });
});

describe('ServiceCard', () => {
  it('enlaza la línea de negocio desde el encabezado y respeta el nivel (Req. 2.2, 2.3)', async () => {
    const linea = businessLines[0]!;
    const root = await render(ServiceCard, {
      nombre: linea.nombre,
      descripcion: 'Vende, factura y controla tu inventario.',
      href: linea.ruta,
      icono: linea.id,
      nivel: 3,
    });
    const link = root.querySelector('h3 a');
    expect(link?.getAttribute('href')).toBe(linea.ruta);
    expect(link?.text).toBe(linea.nombre);
    expect(root.querySelectorAll('a')).toHaveLength(1);
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('article')?.getAttribute('data-animate')).toBe('fade-up');
  });
});

describe('ProductCard', () => {
  const base = {
    id: 'impresora-termica-80',
    nombre: 'Impresora térmica 80 mm',
    categoria: 'Impresoras',
    precio: 450000,
    ivaIncluido: true,
    imagen: { src: '/images/impresora.jpg', alt: 'Impresora térmica de 80 mm' },
    href: '/hardware-pos/impresora-termica-80',
  };

  it('muestra imagen con view-transition-name único, precio y enlace (Req. 6.1, 20.2)', async () => {
    const root = await render(ProductCard, base);
    const img = root.querySelector('img');
    expect(img?.getAttribute('alt')).toBe(base.imagen.alt);
    expect(img?.getAttribute('style')).toContain(`view-transition-name: ${productTransitionName(base.id)}`);
    expect(img?.getAttribute('style')).toContain('product-impresora-termica-80');
    expect(root.querySelector('h3 a')?.getAttribute('href')).toBe(base.href);
    expect(root.querySelector('data')?.text).toBe('$ 450.000');
    expect(root.text).toContain('IVA incluido');
  });

  it('distingue combos de productos con el mismo id (nombres de transición distintos)', async () => {
    const combo = await render(ProductCard, { ...base, tipo: 'combo' });
    expect(combo.querySelector('img')?.getAttribute('style')).toContain('combo-impresora-termica-80');
    expect(combo.text).toContain('Combo');
    expect(productTransitionName('a', 'producto')).not.toBe(productTransitionName('a', 'combo'));
  });
});

describe('productTransitionName', () => {
  it('produce identificadores CSS válidos a partir de ids con acentos o símbolos', () => {
    expect(productTransitionName('Cajón Monedero #2')).toBe('product-Cajon-Monedero-2');
    expect(() => productTransitionName('///')).toThrow(RangeError);
  });
});

describe('ArticleCard', () => {
  it('muestra categoría, título enlazado, extracto y fecha en es-CO (Req. 17.1)', async () => {
    const root = await render(ArticleCard, {
      titulo: 'Cómo elegir un POS',
      extracto: 'Guía rápida para comerciantes.',
      categoria: 'Software POS',
      fecha: new Date('2025-03-05T12:00:00Z'),
      href: '/blog/como-elegir-un-pos',
      imagen: { src: '/images/blog.jpg', alt: 'Caja registradora' },
      minutosLectura: 4,
    });
    expect(root.querySelector('h3 a')?.getAttribute('href')).toBe('/blog/como-elegir-un-pos');
    expect(root.querySelector('time')?.getAttribute('datetime')).toBe('2025-03-05T12:00:00.000Z');
    expect(root.querySelector('time')?.text).toContain('marzo');
    expect(root.text).toContain('Software POS');
    expect(root.text).toContain('4 min de lectura');
  });
});

describe('TrustSignals', () => {
  it('renderiza cifras, clientes y testimonios con autor y negocio (Req. 2.4)', async () => {
    const root = await render(TrustSignals, {
      cifras: [{ valor: '+500', etiqueta: 'Comercios activos' }],
      clientes: [{ nombre: 'Droguería Central' }],
      testimonios: [{ texto: 'Nos ahorró horas.', autor: 'Ana Gómez', negocio: 'Tienda, Cali' }],
    });
    expect(root.querySelector('dl dd')?.text).toBe('+500');
    expect(root.querySelector('dl dt')?.text).toBe('Comercios activos');
    expect(root.querySelector('ul li')?.text).toContain('Droguería Central');
    expect(root.querySelector('figure figcaption')?.text).toContain('Ana Gómez');
    expect(root.querySelector('figure figcaption')?.text).toContain('Tienda, Cali');
  });

  it('omite los bloques vacíos', async () => {
    const root = await render(TrustSignals, { cifras: [{ valor: '1', etiqueta: 'x' }] });
    expect(root.querySelector('figure')).toBeNull();
    expect(root.querySelector('.trust__clients')).toBeNull();
  });
});

describe('Faq', () => {
  const items = [
    { pregunta: '¿Incluye facturación electrónica?', respuesta: 'Sí, en todos los planes.' },
    { pregunta: '¿Funciona sin internet?', respuesta: ' Sí, sincroniza al reconectar. ' },
  ];

  it('renderiza <details> y un FAQPage con las mismas preguntas y respuestas (Req. 15.4)', async () => {
    const root = await render(Faq, { items });
    const details = root.querySelectorAll('details');
    expect(details).toHaveLength(2);
    expect(root.querySelectorAll('summary h2, summary h3')).toHaveLength(0);

    const script = root.querySelector('script[type="application/ld+json"]');
    const ld = fromJsonLd(script!.text) as FaqPageLd;
    const visibles = details.map((d) => ({
      pregunta: d.querySelector('summary')!.text,
      respuesta: d.querySelector('p')!.text,
    }));
    const estructurados = ld.mainEntity.map((q) => ({ pregunta: q.name, respuesta: q.acceptedAnswer.text }));
    expect(estructurados).toEqual(visibles);
  });

  it('el título enlaza con la sección por aria-labelledby y no emite nada sin preguntas', async () => {
    const root = await render(Faq, { items, id: 'faq-pos', titulo: 'Dudas del POS' });
    expect(root.querySelector('section')?.getAttribute('aria-labelledby')).toBe('faq-pos-titulo');
    expect(root.querySelector('#faq-pos-titulo')?.text).toBe('Dudas del POS');

    const vacio = await render(Faq, { items: [] });
    expect(vacio.querySelector('section')).toBeNull();
    expect(vacio.querySelector('script')).toBeNull();
  });
});

describe('PricingTable', () => {
  it('muestra nombre, precio mensual, funciones y CTA por cada plan POS (Req. 3.2)', async () => {
    const root = await render(PricingTable, {
      planes: posPlans,
      titulo: 'Planes del software POS',
      ctaHref: '/contacto?interes=software-pos',
      ctaPrefijo: 'pos-plan',
    });
    const planes = root.querySelectorAll('article.plan');
    expect(planes).toHaveLength(posPlans.length);
    expect(root.querySelector('ul')?.getAttribute('aria-label')).toBe('Planes del software POS');

    const primero = planes[0]!;
    expect(primero.querySelector('h3')?.text).toBe(posPlans[0]!.nombre);
    expect(primero.querySelector('data')?.text).toBe('$ 100.000');
    expect(primero.text).toContain('/mes');
    expect(primero.querySelectorAll('.plan__features li')).toHaveLength(posPlans[0]!.funciones.length);
    expect(primero.querySelector('a')?.getAttribute('data-cta-id')).toBe('pos-plan-esencial');

    expect(root.querySelectorAll('.plan--featured')).toHaveLength(1);
    expect(root.text).toContain('Más popular');
  });

  it('omite la leyenda de IVA con mostrarIva=false y acepta un href por plan', async () => {
    const root = await render(PricingTable, {
      planes: posPlans,
      titulo: 'Planes del software POS',
      ctaHref: (p: { id: string; nombre: string }) => `/contacto?interes=software-pos&producto=${encodeURIComponent(`Plan ${p.nombre}`)}#formulario`,
      ctaEtiqueta: 'Hablar con un asesor',
      mostrarIva: false,
    });
    expect(root.text).not.toContain('IVA');
    expect(root.text).toContain('Hablar con un asesor');
    expect(root.text).not.toContain('Solicitar demostración');
    expect(root.querySelector('a')?.getAttribute('href')).toBe(
      '/contacto?interes=software-pos&producto=Plan%20Esencial#formulario',
    );
  });

  it('acepta paquetes con precio "desde" y leyenda de IVA propia (Req. 4.4, 9.5)', async () => {
    const root = await render(PricingTable, {
      planes: [{ id: 'landing', nombre: 'Landing', precio: 1500000, funciones: ['1 página'], ivaIncluido: true }],
      titulo: 'Paquetes web',
      desde: true,
    });
    expect(root.text).toContain('Desde');
    expect(root.querySelector('data')?.text).toBe('$ 1.500.000');
    expect(root.text).toContain('IVA incluido');
    expect(root.querySelector('a')).toBeNull();
  });
});
