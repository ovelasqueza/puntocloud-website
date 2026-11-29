import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import CopyButton from '../../src/components/CopyButton.astro';
import Footer from '../../src/components/Footer.astro';

async function render(props: { valor: string; etiqueta: string }) {
  const container = await AstroContainer.create();
  return parse(await container.renderToString(CopyButton, { props }));
}

describe('CopyButton', () => {
  it('es un <button type="button"> con nombre accesible y valor a copiar', async () => {
    const root = await render({ valor: 'ventas@puntocloud.com.co', etiqueta: 'correo de ventas' });
    const button = root.querySelector('button[data-copy-value]');
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.getAttribute('aria-label')).toBe('Copiar correo de ventas');
    expect(button?.getAttribute('data-copy-value')).toBe('ventas@puntocloud.com.co');
    expect(button?.getAttribute('class')).toContain('touch-target');
    expect(button?.querySelectorAll('svg[aria-hidden="true"]').length).toBeGreaterThan(0);
  });

  it('normaliza los teléfonos a formato internacional', async () => {
    const root = await render({ valor: '+57 310 884 4273', etiqueta: 'número de WhatsApp' });
    expect(root.querySelector('button')?.getAttribute('data-copy-value')).toBe('+573108844273');
  });

  it('aparece en el pie junto al WhatsApp y al correo', async () => {
    const container = await AstroContainer.create();
    const root = parse(await container.renderToString(Footer));
    const labels = root.querySelectorAll('button[data-copy-value]').map((b) => b.getAttribute('aria-label'));
    expect(labels).toEqual(['Copiar número de WhatsApp', 'Copiar correo de ventas']);
  });
});