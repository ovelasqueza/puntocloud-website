import { describe, expect, it } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parse } from 'node-html-parser';
import ConsentBanner from '../../src/components/ConsentBanner.astro';
import {
  CONSENT_EVENT,
  CONSENT_STORAGE_KEY,
  consentExpiry,
  createConsentRecord,
  hasAcceptedConsent,
  isExpired,
  parseConsent,
  readValidConsent,
  serializeConsent,
} from '../../src/lib/consent';

describe('constantes del contrato', () => {
  it('usa la clave y el evento acordados con el rastreador', () => {
    expect(CONSENT_STORAGE_KEY).toBe('pc_consent');
    expect(CONSENT_EVENT).toBe('pc:consent');
  });
});

describe('consentExpiry', () => {
  it('vence 12 meses después, el mismo día y hora', () => {
    const now = Date.UTC(2025, 4, 15, 10, 30);
    expect(consentExpiry(now)).toBe(Date.UTC(2026, 4, 15, 10, 30));
    expect(consentExpiry(new Date(now))).toBe(Date.UTC(2026, 4, 15, 10, 30));
  });

  it('el 29 de febrero vence el último día de febrero del año siguiente', () => {
    expect(consentExpiry(Date.UTC(2024, 1, 29, 8))).toBe(Date.UTC(2025, 1, 28, 8));
  });

  it('el 31 de un mes cruza correctamente el cambio de año', () => {
    expect(consentExpiry(Date.UTC(2025, 11, 31))).toBe(Date.UTC(2026, 11, 31));
  });
});

describe('serializeConsent y parseConsent', () => {
  it('ida y vuelta con el formato JSON del contrato', () => {
    const record = createConsentRecord('aceptado', Date.UTC(2025, 0, 1));
    const raw = serializeConsent(record);
    expect(JSON.parse(raw)).toEqual({ valor: 'aceptado', expira: Date.UTC(2026, 0, 1) });
    expect(parseConsent(raw)).toEqual(record);
  });

  it('rechaza valores ausentes, mal formados o fuera del contrato', () => {
    for (const raw of [
      null,
      undefined,
      '',
      'aceptado',
      '{',
      'null',
      '[]',
      '{"valor":"si","expira":1}',
      '{"valor":"aceptado"}',
      '{"valor":"aceptado","expira":"1"}',
      '{"valor":"rechazado","expira":null}',
    ]) {
      expect(parseConsent(raw)).toBeNull();
    }
  });
});

describe('isExpired, readValidConsent y hasAcceptedConsent', () => {
  const now = Date.UTC(2025, 5, 1);
  const aceptado = serializeConsent(createConsentRecord('aceptado', now));
  const rechazado = serializeConsent(createConsentRecord('rechazado', now));
  const expira = Date.UTC(2026, 5, 1);

  it('la decisión vence exactamente en `expira`', () => {
    const record = parseConsent(aceptado)!;
    expect(isExpired(record, expira - 1)).toBe(false);
    expect(isExpired(record, expira)).toBe(true);
  });

  it('devuelve la decisión vigente y null cuando vence o no existe', () => {
    expect(readValidConsent(rechazado, now)?.valor).toBe('rechazado');
    expect(readValidConsent(rechazado, expira)).toBeNull();
    expect(readValidConsent(null, now)).toBeNull();
  });

  it('solo una aceptación vigente activa el modo con cookies', () => {
    expect(hasAcceptedConsent(aceptado, now)).toBe(true);
    expect(hasAcceptedConsent(aceptado, expira)).toBe(false);
    expect(hasAcceptedConsent(rechazado, now)).toBe(false);
    expect(hasAcceptedConsent(null, now)).toBe(false);
  });
});

describe('ConsentBanner.astro', () => {
  it('es una región oculta por defecto con nombre accesible, enlace a la política y botones equivalentes', async () => {
    const container = await AstroContainer.create();
    const root = parse(await container.renderToString(ConsentBanner));
    const banner = root.querySelector('[data-consent-banner]')!;
    expect(banner.tagName).toBe('SECTION');
    expect(banner.hasAttribute('hidden')).toBe(true);
    expect(banner.getAttribute('aria-label')).toBe('Aviso de cookies');
    expect(banner.hasAttribute('role')).toBe(false);
    expect(banner.hasAttribute('aria-modal')).toBe(false);
    expect(banner.querySelector('a[href="/legal/politica-de-datos"]')).not.toBeNull();

    const botones = banner.querySelectorAll('button[data-consent-choice]');
    expect(botones.map((b) => [b.getAttribute('data-consent-choice'), b.text.trim()])).toEqual([
      ['rechazado', 'Rechazar'],
      ['aceptado', 'Aceptar'],
    ]);
    for (const boton of botones) {
      expect(boton.getAttribute('type')).toBe('button');
    }
    // Igual prominencia: mismas clases en ambas opciones.
    expect(botones[0]!.getAttribute('class')).toBe(botones[1]!.getAttribute('class'));
  });
});
