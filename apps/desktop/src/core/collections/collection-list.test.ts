import { describe, expect, it } from 'vitest';
import { CollectionFilter, CollectionSort, listForHome } from './collection-list';

function collection(id: string, name: string, description = '') {
  return { id, name, description };
}

const COLLECTIONS = [
  collection('a', 'Pagos API', 'Cobros'),
  collection('b', 'Inventario'),
  collection('c', 'Catálogo'),
];
const UPDATED_AT = { a: '2026-12-01T10:00:00Z', b: '2026-12-20T10:00:00Z' };
const ALL = { query: '', filter: CollectionFilter.All, sort: CollectionSort.Recent };

const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe('listForHome', () => {
  it('should_order_by_latest_edit_and_leave_collections_without_one_last', () => {
    expect(ids(listForHome(COLLECTIONS, UPDATED_AT, ALL))).toEqual(['b', 'a', 'c']);
  });

  it('should_order_by_name_ignoring_accents_and_case', () => {
    const sorted = listForHome(COLLECTIONS, UPDATED_AT, { ...ALL, sort: CollectionSort.Name });

    expect(ids(sorted)).toEqual(['c', 'b', 'a']);
  });

  it('should_search_name_and_description_ignoring_case', () => {
    expect(ids(listForHome(COLLECTIONS, UPDATED_AT, { ...ALL, query: ' INVENT ' }))).toEqual(['b']);
    expect(ids(listForHome(COLLECTIONS, UPDATED_AT, { ...ALL, query: 'cobros' }))).toEqual(['a']);
  });

  it('should_keep_every_collection_under_mine', () => {
    const mine = listForHome(COLLECTIONS, UPDATED_AT, { ...ALL, filter: CollectionFilter.Mine });

    expect(mine).toHaveLength(3);
  });

  it('should_list_nothing_under_shared_until_sharing_exists', () => {
    const shared = listForHome(COLLECTIONS, UPDATED_AT, {
      ...ALL,
      filter: CollectionFilter.Shared,
    });

    expect(shared).toEqual([]);
  });

  it('should_not_reorder_the_input', () => {
    const input = [...COLLECTIONS];

    listForHome(input, UPDATED_AT, ALL);

    expect(input).toEqual(COLLECTIONS);
  });
});
