import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import Footer from '../../src/components/Footer.astro';
import { businessLines, site } from '../../src/config/site';

async function renderFooter() {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Footer);
  return parse(html);
}

describe('Footer (Pie_Pagina)', () => {
  it('es un único <footer> con WhatsApp, correo y ciudad (Req. 1.9)', async () => {
    const root = await renderFooter();
    expect(root.querySelectorAll('footer')).toHaveLength(1);

    const whatsapp = root.querySelector('a[data-footer-link="whatsapp"]');
    expect(whatsapp?.getAttribute('href')).toMatch(new RegExp(`^https://wa\\.me/${site.whatsapp.numero}\\?text=`));
    expect(whatsapp?.text).toContain(site.whatsapp.numeroVisible);

    const email = root.querySelector('a[data-footer-link="email"]');
    expect(email?.getAttribute('href')).toBe(`mailto:${site.email}`);
    expect(email?.getAttribute('target')).toBeUndefined();

    expect(root.querySelector('address [data-footer-city]')?.text).toContain(site.city);
  });

  it('enlaza las líneas de negocio y las Paginas_Legales (Req. 24.1)', async () => {
    const root = await renderFooter();
    const hrefs = root.querySelectorAll('a').map((a) => a.getAttribute('href'));
    for (const linea of businessLines) {
      expect(hrefs).toContain(linea.ruta);
    }
    const legal = root.querySelector('nav[aria-label="Legal"]');
    const legalHrefs = legal?.querySelectorAll('a').map((a) => a.getAttribute('href'));
    expect(legalHrefs).toEqual(['/legal/politica-de-datos', '/legal/terminos']);
  });

  it('abre redes y WhatsApp en pestaña nueva con rel="noopener noreferrer" (Req. 26.4)', async () => {
    const root = await renderFooter();
    const nuevas = root.querySelectorAll('a[target="_blank"]');
    // Redes sociales + WhatsApp.
    expect(nuevas).toHaveLength(site.social.length + 1);
    for (const enlace of nuevas) {
      expect(enlace.getAttribute('rel')).toBe('noopener noreferrer');
    }
    for (const perfil of site.social) {
      const enlace = root.querySelector(`a[data-footer-link="social-${perfil.red}"]`);
      expect(enlace?.getAttribute('href')).toBe(perfil.url);
      expect(enlace?.text).toContain(perfil.etiqueta);
    }
  });

  it('oculta los iconos SVG a las tecnologías de asistencia', async () => {
    const root = await renderFooter();
    const svgs = root.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
    }
  });
});
