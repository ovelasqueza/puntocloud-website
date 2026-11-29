import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import Header from '../../src/components/Header.astro';
import { contactPath, mainNav } from '../../src/config/site';

async function renderHeader(path: string) {
  const container = await AstroContainer.create();
  const html = await container.renderToString(Header, { props: { path } });
  return parse(html);
}

describe('Header (Encabezado)', () => {
  it('tiene una sola nav "Principal" con los enlaces de mainNav (Req. 1.2)', async () => {
    const root = await renderHeader('/');
    expect(root.querySelectorAll('nav')).toHaveLength(1);
    const nav = root.querySelector('nav[aria-label="Principal"]');
    const hrefs = nav?.querySelectorAll('a').map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(mainNav.map((i) => i.href));
  });

  it('usa un popover nativo controlado por un botón (Req. 1.4, 1.5)', async () => {
    const root = await renderHeader('/');
    const menu = root.querySelector('#site-menu');
    expect(menu?.getAttribute('popover')).toBe('auto');
    const button = root.querySelector('button[popovertarget="site-menu"]');
    expect(button?.getAttribute('aria-controls')).toBe('site-menu');
  });

  it('marca solo la página actual con aria-current="page" (Req. 1.6)', async () => {
    const root = await renderHeader('/software-pos');
    const current = root.querySelectorAll('[aria-current]');
    expect(current).toHaveLength(1);
    expect(current[0].getAttribute('aria-current')).toBe('page');
    expect(current[0].getAttribute('href')).toBe('/software-pos');
  });

  it('en una subruta no usa aria-current="page" sino data-seccion', async () => {
    const root = await renderHeader('/hardware-pos/combo-basico');
    expect(root.querySelectorAll('[aria-current]')).toHaveLength(0);
    expect(root.querySelectorAll('a[data-seccion]')).toHaveLength(1);
  });

  it('incluye el CTA principal a contacto y el ThemeToggle (Req. 1.3)', async () => {
    const root = await renderHeader('/');
    expect(root.querySelector(`a[data-cta-id="header-contacto"]`)?.getAttribute('href')).toBe(contactPath);
    expect(root.querySelector('[data-theme-toggle]')).not.toBeNull();
  });

  it('incluye la píldora decorativa dentro de la única nav, oculta a lectores de pantalla', async () => {
    const root = await renderHeader('/');
    const pill = root.querySelector('nav[aria-label="Principal"] [data-nav-pill]');
    expect(pill?.getAttribute('aria-hidden')).toBe('true');
    expect(pill?.text.trim()).toBe('');
  });

  it('numera cada elemento de la lista para la entrada escalonada', async () => {
    const root = await renderHeader('/');
    const items = root.querySelectorAll('#site-menu > li');
    expect(items.map((li) => li.getAttribute('style'))).toEqual(mainNav.map((_, i) => `--i:${i}`));
  });

  it('decide la entrada de la sesión antes del encabezado (sin parpadeo)', async () => {
    const container = await AstroContainer.create();
    const html = await container.renderToString(Header, { props: { path: '/' } });
    expect(html.indexOf('pc-hdr')).toBeGreaterThan(-1);
    expect(html.indexOf('pc-hdr')).toBeLessThan(html.indexOf('data-site-header'));
  });

  it('incluye el centinela de 80 px para la fijación (Req. 1.7)', async () => {
    const root = await renderHeader('/');
    expect(root.querySelector('[data-header-sentinel]')).not.toBeNull();
  });
});
