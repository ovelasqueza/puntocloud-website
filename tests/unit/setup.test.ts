import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parse } from 'node-html-parser';

// Prueba de humo del entorno: Vitest, fast-check y el parser de HTML funcionan.
describe('entorno de pruebas', () => {
  it('ejecuta propiedades con fast-check', () => {
    fc.assert(
      fc.property(fc.integer(), (n) => n + 0 === n),
      { numRuns: 100 },
    );
  });

  it('analiza HTML con node-html-parser', () => {
    const root = parse('<html lang="es-CO"><body><h1>PuntoCloud</h1></body></html>');
    expect(root.querySelector('html')?.getAttribute('lang')).toBe('es-CO');
    expect(root.querySelectorAll('h1')).toHaveLength(1);
  });
});
