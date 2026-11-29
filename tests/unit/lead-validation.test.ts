import { describe, expect, it } from 'vitest';
import {
  LEAD_ERROR_MESSAGES,
  TURNSTILE_FIELD,
  leadFromFormData,
  validateLead,
  type LeadFormValues,
} from '../../src/lib/lead-validation';

function values(overrides: Partial<LeadFormValues> = {}): LeadFormValues {
  return {
    nombre: 'Ana Pérez',
    negocio: '',
    email: 'ana@tienda.com.co',
    celular: '',
    ciudad: '',
    interes: 'software-pos',
    producto: '',
    mensaje: '',
    autorizacionDatos: true,
    paginaOrigen: '/software-pos',
    turnstileToken: 'tok',
    ...overrides,
  };
}

describe('validateLead', () => {
  it('acepta un lead mínimo con correo y omite los opcionales vacíos', () => {
    const result = validateLead(values());
    expect(result).toEqual({
      ok: true,
      lead: {
        nombre: 'Ana Pérez',
        email: 'ana@tienda.com.co',
        interes: 'software-pos',
        autorizacionDatos: true,
        paginaOrigen: '/software-pos',
        turnstileToken: 'tok',
      },
    });
  });

  it('acepta solo celular y lo normaliza a E.164', () => {
    const result = validateLead(values({ email: '', celular: '+57 300 123 4567', interes: 'otro' }));
    expect(result.ok && result.lead.celular).toBe('+573001234567');
  });

  it('exige al menos un medio de contacto y marca ambos campos', () => {
    const result = validateLead(values({ email: ' ', celular: '' }));
    expect(result).toEqual({
      ok: false,
      errores: [
        { campo: 'email', motivo: LEAD_ERROR_MESSAGES.contactoFaltante },
        { campo: 'celular', motivo: LEAD_ERROR_MESSAGES.contactoFaltante },
      ],
    });
  });

  it('rechaza un celular escrito con formato inválido aunque el correo sea válido', () => {
    const result = validateLead(values({ celular: '2001234567' }));
    expect(result).toEqual({
      ok: false,
      errores: [{ campo: 'celular', motivo: LEAD_ERROR_MESSAGES.celularInvalido }],
    });
  });

  it('informa los errores en el orden de los campos del formulario', () => {
    const result = validateLead(
      values({ nombre: '', email: 'sin-arroba', interes: 'cripto', autorizacionDatos: false }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errores.map((e) => e.campo)).toEqual(['nombre', 'email', 'interes', 'autorizacionDatos']);
    }
  });

  it('trata entradas que no son objetos o con tipos inesperados como inválidas', () => {
    expect(validateLead(null).ok).toBe(false);
    expect(validateLead({ ...values(), autorizacionDatos: 'true' as unknown as boolean }).ok).toBe(false);
    expect(validateLead({ ...values(), nombre: 42 as unknown as string }).ok).toBe(false);
  });
});

describe('leadFromFormData', () => {
  it('convierte FormData y URLSearchParams de la misma forma', () => {
    const entries: [string, string][] = [
      ['nombre', 'Ana'],
      ['email', 'ana@tienda.com.co'],
      ['interes', 'hardware-pos'],
      ['producto', 'Combo Tienda'],
      ['autorizacionDatos', 'on'],
      ['paginaOrigen', '/hardware-pos/combo-tienda'],
      [TURNSTILE_FIELD, 'tok'],
    ];
    const fd = new FormData();
    for (const [k, v] of entries) fd.append(k, v);

    const fromFormData = leadFromFormData(fd);
    expect(fromFormData).toEqual(leadFromFormData(new URLSearchParams(entries)));
    expect(fromFormData.autorizacionDatos).toBe(true);
    expect(fromFormData.turnstileToken).toBe('tok');
    expect(validateLead(fromFormData).ok).toBe(true);
  });

  it('deja la autorización desmarcada si la casilla no se envía', () => {
    expect(leadFromFormData(new URLSearchParams()).autorizacionDatos).toBe(false);
  });
});
