import { describe, expect, it } from 'vitest';
import {
  CAMPO_VACIO,
  buildLeadEmail,
  formatColombiaDateTime,
  type LeadNotificationInput,
} from '../../src/lib/lead-notification';

const leadCompleto: LeadNotificationInput = {
  nombre: 'Ana Pérez',
  negocio: 'Tienda La 14',
  email: 'ana@example.com',
  celular: '+573001234567',
  ciudad: 'Medellín',
  interes: 'hardware-pos',
  producto: 'Impresora térmica 80 mm',
  mensaje: 'Hola,\r\nquiero una cotización.',
  autorizacionDatos: true,
};

describe('formatColombiaDateTime', () => {
  it('convierte UTC a la hora de Colombia (UTC-5)', () => {
    expect(formatColombiaDateTime(new Date('2025-03-10T15:04:05Z'))).toBe('10/03/2025 10:04:05 (UTC-5)');
  });

  it('cambia de día cuando la hora UTC es anterior a las 05:00', () => {
    expect(formatColombiaDateTime(new Date('2025-01-01T03:30:00Z'))).toBe('31/12/2024 22:30:00 (UTC-5)');
  });

  it('rechaza fechas inválidas', () => {
    expect(() => formatColombiaDateTime(new Date('no es fecha'))).toThrow(RangeError);
  });
});

describe('buildLeadEmail', () => {
  const fecha = new Date('2025-03-10T15:04:05Z');

  it('incluye todos los campos, la página de origen y la hora de Colombia', () => {
    const { asunto, cuerpo } = buildLeadEmail(leadCompleto, '/hardware-pos/impresora-80mm', fecha);

    expect(asunto).toBe('Nuevo lead: Equipos POS - Ana Pérez');
    for (const valor of [
      'Ana Pérez',
      'Tienda La 14',
      'ana@example.com',
      '+573001234567',
      'Medellín',
      'Equipos POS',
      'Impresora térmica 80 mm',
      'Hola,\nquiero una cotización.',
      '/hardware-pos/impresora-80mm',
      '10/03/2025 10:04:05 (UTC-5)',
    ]) {
      expect(cuerpo).toContain(valor);
    }
    expect(cuerpo).toContain('Autorización de tratamiento de datos: Sí');
  });

  it('sanea etiquetas HTML y caracteres de control de los valores', () => {
    const { asunto, cuerpo } = buildLeadEmail(
      {
        ...leadCompleto,
        nombre: '<b>Ana</b>\u0007 Pérez',
        mensaje: '<script>alert(1)</script>Hola\nmundo\u0000',
      },
      '/contacto<img src=x>',
      fecha,
    );

    expect(asunto).toBe('Nuevo lead: Equipos POS - Ana Pérez');
    expect(cuerpo).toContain('Nombre: Ana Pérez');
    expect(cuerpo).toContain('alert(1)Hola\nmundo');
    expect(cuerpo).toContain('Página de origen: /contacto');
    expect(cuerpo).not.toMatch(/<[a-z/]/i);
    expect(cuerpo).not.toMatch(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F]/);
  });

  it('marca los campos opcionales ausentes y mantiene el asunto en una línea', () => {
    const { asunto, cuerpo } = buildLeadEmail(
      { nombre: 'Luis\nGómez', interes: 'otro', email: 'luis@example.com', autorizacionDatos: true },
      '/',
      fecha,
    );

    expect(asunto).toBe('Nuevo lead: Otro - LuisGómez');
    expect(asunto).not.toContain('\n');
    expect(cuerpo).toContain(`Celular: ${CAMPO_VACIO}`);
    expect(cuerpo).toContain(`Negocio: ${CAMPO_VACIO}`);
    expect(cuerpo).toContain(`Mensaje:\n${CAMPO_VACIO}`);
  });
});
