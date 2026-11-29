import { describe, expect, it } from 'vitest';
import { sanitizeLeadField } from '../../src/lib/sanitize';

describe('sanitizeLeadField', () => {
  it('elimina etiquetas HTML y conserva el texto', () => {
    expect(sanitizeLeadField('<b>Hola</b> <script>alert(1)</script>mundo')).toBe('Hola alert(1)mundo');
    expect(sanitizeLeadField('<a href="https://x.co">enlace</a>')).toBe('enlace');
    expect(sanitizeLeadField('Antes<!-- comentario -->después')).toBe('Antesdespués');
  });

  it('elimina etiquetas que se forman al quitar otras o caracteres de control', () => {
    expect(sanitizeLeadField('<<b>script>x')).toBe('x');
    expect(sanitizeLeadField('<\u0000b>negrita')).toBe('negrita');
  });

  it('conserva comparaciones que no son etiquetas', () => {
    expect(sanitizeLeadField('precio < 100 y > 50')).toBe('precio < 100 y > 50');
  });

  it('elimina caracteres de control C0, DEL y C1 y recorta espacios', () => {
    expect(sanitizeLeadField('  Ana\u0000\u0007\u001B\u007F\u0085 Pérez\t\n ')).toBe('Ana Pérez');
  });

  it('en modo multilínea conserva y normaliza los saltos de línea', () => {
    expect(sanitizeLeadField('Línea 1\r\nLínea 2\rLínea 3\u0000', { multiline: true })).toBe(
      'Línea 1\nLínea 2\nLínea 3',
    );
    expect(sanitizeLeadField('Línea 1\nLínea 2')).toBe('Línea 1Línea 2');
  });

  it('es idempotente en ejemplos de borde', () => {
    for (const input of ['', '   ', '<<<b>>>', '<\u0001/\u0002p>x', 'a\r\n<br>\r\nb']) {
      for (const multiline of [false, true]) {
        const once = sanitizeLeadField(input, { multiline });
        expect(sanitizeLeadField(once, { multiline })).toBe(once);
      }
    }
  });
});
