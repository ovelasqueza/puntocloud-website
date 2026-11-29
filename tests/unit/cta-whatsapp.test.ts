import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import Cta from '../../src/components/Cta.astro';
import WhatsAppButton from '../../src/components/WhatsAppButton.astro';
import { site, whatsappMessages } from '../../src/config/site';
import { shouldRetire } from '../../src/scripts/whatsapp-button';

async function render(component: typeof Cta | typeof WhatsAppButton, props: Record<string, unknown>, slot?: string) {
  const container = await AstroContainer.create();
  const html = await container.renderToString(component, { props, slots: slot ? { default: slot } : undefined });
  return parse(html);
}

function textParam(href: string | undefined): string | null {
  return new URL(href ?? '').searchParams.get('text');
}

describe('Cta', () => {
  it('renderiza un enlace con data-cta-id y sin pestaña nueva para destinos internos (Req. 13.1)', async () => {
    const root = await render(Cta, { ctaId: 'hero-contacto', href: '/contacto' }, 'Solicitar demostración');
    const a = root.querySelector('a');
    expect(a?.getAttribute('href')).toBe('/contacto');
    expect(a?.getAttribute('data-cta-id')).toBe('hero-contacto');
    expect(a?.getAttribute('data-cta-variant')).toBe('primary');
    expect(a?.hasAttribute('data-whatsapp')).toBe(false);
    expect(a?.getAttribute('target')).toBeUndefined();
    expect(a?.text).toContain('Solicitar demostración');
  });

  it('la variante whatsapp construye el enlace, abre en pestaña nueva y marca data-whatsapp (Req. 12.2, 13.2)', async () => {
    const root = await render(
      Cta,
      { ctaId: 'pos-whatsapp', variant: 'whatsapp', whatsapp: { tipo: 'linea', linea: 'software-pos' } },
      'Escríbenos',
    );
    const a = root.querySelector('a');
    expect(a?.getAttribute('href')).toMatch(new RegExp(`^https://wa\\.me/${site.whatsapp.numero}\\?text=`));
    expect(textParam(a?.getAttribute('href'))).toBe(whatsappMessages['software-pos']);
    expect(a?.hasAttribute('data-whatsapp')).toBe(true);
    expect(a?.getAttribute('target')).toBe('_blank');
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a?.text).toContain('se abre en una pestaña nueva');
  });

  it('detiene la compilación con un ctaId inválido o sin destino', async () => {
    await expect(render(Cta, { ctaId: 'con espacios', href: '/' })).rejects.toThrow(/CTA inválido/);
    await expect(render(Cta, { ctaId: 'sin-destino' })).rejects.toThrow(/href/);
  });
});

describe('WhatsAppButton', () => {
  it('tiene el nombre accesible, el enlace con el mensaje y abre en pestaña nueva (Req. 12.2, 12.4)', async () => {
    const root = await render(WhatsAppButton, {});
    const a = root.querySelector('a[data-whatsapp-fab]');
    expect(a?.getAttribute('aria-label')).toBe('Escribir a PuntoCloud por WhatsApp');
    expect(a?.hasAttribute('data-whatsapp')).toBe(true);
    expect(a?.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(a?.getAttribute('target')).toBe('_blank');
    expect(a?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(a?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('usa el Mensaje_Prellenado de la Ficha_Producto (Req. 12.3)', async () => {
    const root = await render(WhatsAppButton, {
      contexto: { tipo: 'producto', nombre: 'Impresora térmica 80 mm', url: '/hardware-pos/impresora-termica-80mm' },
    });
    const mensaje = textParam(root.querySelector('a')?.getAttribute('href'));
    expect(mensaje).toContain('Impresora térmica 80 mm');
    expect(mensaje).toContain('https://puntocloud.com.co/hardware-pos/impresora-termica-80mm');
  });

  it('no se renderiza con oculto (Pagina_Error_404, Req. 12.1)', async () => {
    const root = await render(WhatsAppButton, { oculto: true });
    expect(root.querySelector('a')).toBeNull();
  });

  it('solo se retira con el formulario visible en pantalla pequeña y sin foco (Req. 12.5)', () => {
    expect(shouldRetire(true, true, false)).toBe(true);
    expect(shouldRetire(true, false, false)).toBe(false);
    expect(shouldRetire(false, true, false)).toBe(false);
    expect(shouldRetire(true, true, true)).toBe(false);
  });
});
