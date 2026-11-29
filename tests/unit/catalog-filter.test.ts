import { describe, expect, it } from 'vitest';
import {
  type CatalogItem,
  applyFilters,
  catalogView,
  emptyFilterState,
  filterStateToSearchParams,
  searchParamsToFilterState,
} from '../../src/lib/catalog-filter';

const items: CatalogItem[] = [
  { id: 'imp-1', categoria: 'impresora', tipo: 'producto' },
  { id: 'lec-1', categoria: 'lector', tipo: 'producto' },
  { id: 'combo-1', categoria: 'impresora', tipo: 'combo' },
  { id: 'caj-1', categoria: 'cajon', tipo: 'producto' },
];

const ids = (list: CatalogItem[]) => list.map((i) => i.id);

describe('applyFilters', () => {
  it('sin filtros devuelve todo en el orden original', () => {
    expect(ids(applyFilters(items, emptyFilterState()))).toEqual(['imp-1', 'lec-1', 'combo-1', 'caj-1']);
  });

  it('combina categorías con O y dimensiones con Y', () => {
    expect(ids(applyFilters(items, { categorias: ['impresora', 'lector'], tipo: 'producto' }))).toEqual([
      'imp-1',
      'lec-1',
    ]);
    expect(ids(applyFilters(items, { categorias: ['impresora'], tipo: 'combo' }))).toEqual(['combo-1']);
  });

  it('devuelve lista vacía cuando nada cumple los filtros', () => {
    expect(catalogView(items, { categorias: ['cajon'], tipo: 'combo' })).toEqual({ visibles: [], conteo: 0 });
  });
});

describe('catalogView', () => {
  it('el conteo es la cantidad de visibles', () => {
    const view = catalogView(items, { categorias: [], tipo: 'producto' });
    expect(view.conteo).toBe(3);
    expect(view.visibles).toHaveLength(3);
  });
});

describe('filtros ↔ URL', () => {
  it('serializa con claves repetidas y omite dimensiones vacías', () => {
    expect(filterStateToSearchParams({ categorias: ['lector', 'impresora'], tipo: 'combo' }).toString()).toBe(
      'categoria=impresora&categoria=lector&tipo=combo',
    );
    expect(filterStateToSearchParams(emptyFilterState()).toString()).toBe('');
  });

  it('lee, normaliza y descarta valores desconocidos', () => {
    const params = new URLSearchParams('categoria=Lector,impresora&categoria=lector&categoria=<x>&tipo=otro&utm=1');
    expect(searchParamsToFilterState(params)).toEqual({ categorias: ['impresora', 'lector'], tipo: 'todos' });
  });

  it('descarta categorías no presentes en el catálogo si se indican', () => {
    const params = new URLSearchParams('categoria=impresora&categoria=nevera&tipo=producto');
    expect(searchParamsToFilterState(params, { categoriasConocidas: ['impresora', 'lector'] })).toEqual({
      categorias: ['impresora'],
      tipo: 'producto',
    });
  });

  it('ida y vuelta de un estado normalizado', () => {
    const state = { categorias: ['cajon', 'impresora'], tipo: 'producto' as const };
    expect(searchParamsToFilterState(filterStateToSearchParams(state))).toEqual(state);
  });
});
