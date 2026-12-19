import { describe, expect, it } from 'vitest';
import { diffRows, formatValue, rowLabel } from './conflict-diff';

describe('diffRows', () => {
  const mine = {
    id: 'e1',
    collection_id: 'c1',
    name: 'Mine',
    url: '/same',
    params: [{ key: 'a', value: '1', enabled: true }],
    deleted_at: null,
  };

  it('should_list_only_the_user_visible_columns_that_differ', () => {
    const theirs = { ...mine, name: 'Theirs', rev: 9, updated_at: 'x', params: mine.params };

    expect(diffRows('endpoints', mine, theirs)).toEqual([
      { column: 'name', mine: 'Mine', theirs: 'Theirs' },
    ]);
  });

  it('should_compare_nested_values_regardless_of_key_order', () => {
    const theirs = { ...mine, params: [{ enabled: true, value: '1', key: 'a' }] };

    expect(diffRows('endpoints', mine, theirs)).toEqual([]);
  });

  it('should_compare_secret_variables_without_their_private_value', () => {
    const local = { id: 'v1', key: 'token', value: 'hunter2', is_secret: 1 };
    const server = { id: 'v1', key: 'token', value: '', is_secret: true };

    expect(diffRows('variables', local, server)).toEqual([]);
  });

  it('should_report_a_changed_nested_value', () => {
    const theirs = { ...mine, params: [] };

    expect(diffRows('endpoints', mine, theirs).map((difference) => difference.column)).toEqual([
      'params',
    ]);
  });
});

describe('rowLabel', () => {
  it.each([
    [{ id: 'abcdef123456', name: 'List' }, 'List'],
    [{ id: 'abcdef123456', key: 'host' }, 'host'],
    [{ id: 'abcdef123456' }, 'abcdef12'],
  ])('should_label_%j_as_%s', (row, expected) => {
    expect(rowLabel(row)).toBe(expected);
  });
});

describe('formatValue', () => {
  it('should_show_a_dash_for_empty_values', () => {
    expect(formatValue(null)).toBe('—');
    expect(formatValue(undefined)).toBe('—');
  });

  it('should_keep_strings_and_stringify_objects', () => {
    expect(formatValue('text')).toBe('text');
    expect(formatValue({ a: 1 })).toContain('"a": 1');
  });

  it('should_truncate_long_values', () => {
    expect(formatValue('x'.repeat(500))).toHaveLength(241);
  });
});
