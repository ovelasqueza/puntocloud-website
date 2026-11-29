import { describe, expect, it } from 'vitest';
import { site } from '../../src/config/site';
import {
  buildLocalBusiness,
  buildOrganization,
  buildService,
  buildWebSite,
  fromJsonLd,
  toJsonLd,
} from '../../src/lib/structured-data';

describe('datos de contacto reales', () => {
  it('usa los correos, el WhatsApp y la ciudad confirmados', () => {
    expect(site.emails).toEqual({
      ventas: 'ventas@puntocloud.com.co',
      soporte: 'soporte@puntocloud.com.co',
      gerencia: 'gerencia@puntocloud.com.co',
    });
    expect(site.email).toBe(site.emails.ventas);
    expect(site.whatsapp).toEqual({ numero: '573108844273', numeroVisible: '+57 310 884 4273' });
    expect(site.city).toBe('Cali');
  });
});

describe('Organization y LocalBusiness', () => {
  it.each([buildOrganization(), buildLocalBusiness()])('publica teléfono, correo y dirección de Cali', (ld) => {
    expect(ld.telephone).toBe('+573108844273');
    expect(ld.email).toBe('ventas@puntocloud.com.co');
    expect(ld.address).toEqual({
      '@type': 'PostalAddress',
      addressLocality: 'Cali',
      addressRegion: 'Valle del Cauca',
      addressCountry: 'CO',
    });
  });

  it('areaServed usa Country para Colombia y Place para Latinoamérica', () => {
    expect(buildOrganization().areaServed).toEqual([
      { '@type': 'Country', name: 'Colombia' },
      { '@type': 'Place', name: 'Latinoamérica' },
    ]);
  });

  it('omite sameAs mientras no haya perfiles confirmados', () => {
    expect(site.social).toEqual([]);
    expect('sameAs' in buildOrganization()).toBe(false);
    expect('sameAs' in buildLocalBusiness()).toBe(false);
  });

  it('ida y vuelta JSON-LD', () => {
    for (const ld of [buildOrganization(), buildLocalBusiness(), buildWebSite()]) {
      expect(fromJsonLd(toJsonLd(ld))).toEqual(ld);
    }
  });
});

describe('Service', () => {
  it('usa el área de servicio como entidades schema.org', () => {
    const ld = buildService({ nombre: 'Software POS', descripcion: 'POS en la nube', ruta: '/software-pos' });
    expect(ld.areaServed.map((a) => a['@type'])).toEqual(['Country', 'Place']);
    expect(fromJsonLd(toJsonLd(ld))).toEqual(ld);
  });
});
