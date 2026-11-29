import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { copyButtonLabel, isPhoneLike, normalizeCopyValue } from '../../src/lib/copy-value';
import { site } from '../../src/config/site';

describe('normalizeCopyValue', () => {
  it('copia el celular en formato internacional sin separadores', () => {
    expect(normalizeCopyValue(site.whatsapp.numeroVisible)).toBe('+573108844273');
    expect(normalizeCopyValue('+57 310 884 4273')).toBe('+573108844273');
    expect(normalizeCopyValue('310-884-4273')).toBe('3108844273');
    expect(normalizeCopyValue('  (602) 555 1234 ')).toBe('6025551234');
  });

  it('deja los correos tal cual (recortando extremos)', () => {
    expect(normalizeCopyValue('ventas@puntocloud.com.co')).toBe('ventas@puntocloud.com.co');
    expect(normalizeCopyValue(' soporte@puntocloud.com.co ')).toBe('soporte@puntocloud.com.co');
    expect(normalizeCopyValue('a1234567@x.co')).toBe('a1234567@x.co');
  });

  it('distingue teléfonos de otro texto', () => {
    expect(isPhoneLike('+57 310 884 4273')).toBe(true);
    expect(isPhoneLike('123')).toBe(false);
    expect(isPhoneLike('hola')).toBe(false);
  });

  it('es idempotente', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const once = normalizeCopyValue(s);
        expect(normalizeCopyValue(once)).toBe(once);
      }),
    );
  });

  it('construye el nombre accesible', () => {
    expect(copyButtonLabel('correo de ventas')).toBe('Copiar correo de ventas');
  });
});