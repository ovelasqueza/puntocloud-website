import { describe, expect, it } from 'vitest';
import {
  ContentIntegrityError,
  assertNoContentIssues,
  checkContentIntegrity,
  formatFieldPath,
  formatSchemaError,
  onlyPublished,
  validateComboReferences,
  validateUniqueness,
  type ComboRef,
  type HardwareRef,
} from '../../src/lib/content-integrity';
import { hardwareSchema } from '../../src/content/schemas';

const hw = (id: string, estado: HardwareRef['estado'] = 'publicado'): HardwareRef => ({
  archivo: `src/content/hardware/${id}.md`,
  id,
  estado,
});

const combo = (
  id: string,
  productos: string[],
  estado: ComboRef['estado'] = 'publicado',
): ComboRef => ({ archivo: `src/content/combos/${id}.md`, id, estado, productos });

describe('formatSchemaError', () => {
  it('informa ruta del archivo, campo y motivo con un error real de Zod', () => {
    const result = hardwareSchema.safeParse({
      id: 'imp-1',
      nombre: 'Impresora',
      categoria: 'impresora',
      precio: 10.5,
      imagenes: [{ src: 'a.png', alt: '' }],
      especificaciones: [],
      disponibilidad: 'disponible',
      estado: 'publicado',
    });
    expect(result.success).toBe(false);
    if (result.success) return;

    const mensaje = formatSchemaError('src/content/hardware/imp-1.md', result.error);
    expect(mensaje).toContain('src/content/hardware/imp-1.md: campo "precio":');
    expect(mensaje).toContain('campo "imagenes[0].alt":');
    expect(mensaje).toContain('texto alternativo');
  });

  it('formatea rutas de campo anidadas y vacías', () => {
    expect(formatFieldPath(['imagenes', 0, 'alt'])).toBe('imagenes[0].alt');
    expect(formatFieldPath([])).toBe('(raíz)');
  });
});

describe('validateComboReferences', () => {
  it('no informa nada si todas las referencias existen y están publicadas', () => {
    expect(validateComboReferences([combo('c1', ['a', 'b'])], [hw('a'), hw('b')])).toEqual([]);
  });

  it('informa el identificador inexistente', () => {
    const problemas = validateComboReferences([combo('c1', ['a', 'zzz'])], [hw('a')]);
    expect(problemas).toEqual([
      {
        tipo: 'referencia-inexistente',
        archivo: 'src/content/combos/c1.md',
        combo: 'c1',
        producto: 'zzz',
      },
    ]);
  });

  it('rechaza que un combo publicado referencie un producto en borrador', () => {
    const problemas = validateComboReferences(
      [combo('c1', ['a', 'b'])],
      [hw('a'), hw('b', 'borrador')],
    );
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({ tipo: 'referencia-borrador', producto: 'b' });
  });

  it('permite que un combo en borrador referencie productos en borrador', () => {
    expect(
      validateComboReferences([combo('c1', ['a', 'b'], 'borrador')], [hw('a'), hw('b', 'borrador')]),
    ).toEqual([]);
  });
});

describe('validateUniqueness', () => {
  it('informa ambos archivos ante un identificador repetido', () => {
    const problemas = validateUniqueness('hardware', [
      { archivo: 'x.md', id: 'a' },
      { archivo: 'y.md', id: 'b' },
      { archivo: 'z.md', id: 'a' },
    ]);
    expect(problemas).toEqual([
      { tipo: 'id-duplicado', coleccion: 'hardware', valor: 'a', archivos: ['x.md', 'z.md'] },
    ]);
  });

  it('detecta URL repetidas sin distinguir mayúsculas ni barra final', () => {
    const problemas = validateUniqueness('blog', [
      { archivo: 'x.md', url: '/blog/hola' },
      { archivo: 'y.md', url: '/Blog/Hola/' },
    ]);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({ tipo: 'url-duplicada', archivos: ['x.md', 'y.md'] });
  });

  it('no informa nada sin repetidos', () => {
    expect(
      validateUniqueness('hardware', [
        { archivo: 'x.md', id: 'a', url: '/hardware-pos/a' },
        { archivo: 'y.md', id: 'b', url: '/hardware-pos/b' },
      ]),
    ).toEqual([]);
  });
});

describe('checkContentIntegrity', () => {
  it('acepta contenido íntegro', () => {
    expect(
      checkContentIntegrity({
        hardware: [hw('a'), hw('b')],
        combos: [combo('c1', ['a', 'b'])],
        blog: [{ archivo: 'p.mdx', slug: 'post' }],
      }),
    ).toEqual([]);
  });

  it('informa una URL compartida entre un producto y un combo', () => {
    const problemas = checkContentIntegrity({
      hardware: [hw('a'), hw('b')],
      combos: [combo('a', ['a', 'b'])],
    });
    expect(problemas).toEqual([
      {
        tipo: 'url-duplicada',
        coleccion: 'hardware-pos',
        valor: '/hardware-pos/a',
        archivos: ['src/content/hardware/a.md', 'src/content/combos/a.md'],
      },
    ]);
  });

  it('assertNoContentIssues lanza un error que lista los archivos', () => {
    const problemas = checkContentIntegrity({
      hardware: [hw('a'), hw('a')],
      combos: [combo('c1', ['a', 'nope'])],
    });
    expect(() => assertNoContentIssues(problemas)).toThrow(ContentIntegrityError);
    expect(() => assertNoContentIssues(problemas)).toThrow(/"nope", que no existe/);
    expect(() => assertNoContentIssues([])).not.toThrow();
  });
});

describe('onlyPublished', () => {
  it('excluye borradores de objetos planos y de entradas de Astro', () => {
    const planos = [hw('a'), hw('b', 'borrador'), hw('c')];
    expect(onlyPublished(planos).map((p) => p.id)).toEqual(['a', 'c']);

    const entradas = [
      { id: 'x', data: { estado: 'borrador' as const } },
      { id: 'y', data: { estado: 'publicado' as const } },
    ];
    expect(onlyPublished(entradas).map((e) => e.id)).toEqual(['y']);
    expect(planos).toHaveLength(3);
  });
});
