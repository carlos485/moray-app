import { describe, expect, it } from 'vitest';
import {
  applyParamsToUrl,
  applyPathParams,
  applyUrlToParams,
  extractPathParams,
  joinBaseAndPath,
  normalizeBaseUrl,
  parseQuery,
  resolveRequestUrl,
  stripBaseUrl,
  usesBaseUrl,
} from './url';

const BASE = 'https://qa.api.com/v1';

describe('normalizeBaseUrl', () => {
  it('should_remove_trailing_slashes_and_spaces', () => {
    expect(normalizeBaseUrl(' https://qa.api.com/v1// ')).toBe(BASE);
  });
});

describe('joinBaseAndPath', () => {
  it.each([
    ['/users', `${BASE}/users`],
    ['users', `${BASE}/users`],
    ['', BASE],
  ])('should_join_%j_with_a_single_slash', (path, expected) => {
    expect(joinBaseAndPath(`${BASE}/`, path)).toBe(expected);
  });
});

describe('resolveRequestUrl', () => {
  it('should_use_absolute_url_as_is_even_when_base_url_exists', () => {
    expect(resolveRequestUrl('https://httpbin.org/get', BASE)).toEqual({
      ok: true,
      url: 'https://httpbin.org/get',
    });
  });

  it('should_prefix_base_url_when_url_is_relative', () => {
    expect(resolveRequestUrl('/users/1', BASE)).toEqual({ ok: true, url: `${BASE}/users/1` });
  });

  it('should_fail_when_url_is_relative_and_there_is_no_base_url', () => {
    expect(resolveRequestUrl('/users', null)).toEqual({
      ok: false,
      reason: 'relative-without-base',
    });
    expect(resolveRequestUrl('/users', '  ')).toEqual({
      ok: false,
      reason: 'relative-without-base',
    });
  });
});

describe('stripBaseUrl', () => {
  it('should_trim_pasted_url_to_its_path_when_it_starts_with_base_url', () => {
    expect(stripBaseUrl(`${BASE}/users?x=1`, BASE)).toEqual({
      value: '/users?x=1',
      stripped: true,
    });
  });

  it('should_return_root_path_when_pasted_url_equals_base_url', () => {
    expect(stripBaseUrl(BASE, BASE)).toEqual({ value: '/', stripped: true });
  });

  it('should_keep_url_when_it_only_shares_a_prefix_with_base_url', () => {
    const input = 'https://qa.api.com/v10/users';

    expect(stripBaseUrl(input, BASE)).toEqual({ value: input, stripped: false });
  });

  it('should_keep_url_when_there_is_no_base_url', () => {
    expect(stripBaseUrl('https://a.com/x', null).stripped).toBe(false);
  });
});

describe('usesBaseUrl', () => {
  it('should_be_false_for_absolute_urls_or_missing_base', () => {
    expect(usesBaseUrl('/users', BASE)).toBe(true);
    expect(usesBaseUrl('https://other.com', BASE)).toBe(false);
    expect(usesBaseUrl('/users', null)).toBe(false);
  });
});

describe('query params', () => {
  it('should_parse_query_pairs_keeping_raw_text', () => {
    expect(parseQuery('/a?x=1&flag&v={{id}}')).toEqual([
      { key: 'x', value: '1', enabled: true },
      { key: 'flag', value: '', enabled: true },
      { key: 'v', value: '{{id}}', enabled: true },
    ]);
  });

  it('should_write_only_enabled_params_into_the_url', () => {
    const params = [
      { key: 'a', value: '1', enabled: true },
      { key: 'b', value: '2', enabled: false },
    ];

    expect(applyParamsToUrl('/p?old=1', params)).toBe('/p?a=1');
    expect(applyParamsToUrl('/p?old=1', [])).toBe('/p');
  });

  it('should_keep_disabled_params_in_place_when_url_changes', () => {
    const current = [
      { key: 'a', value: '1', enabled: true },
      { key: 'off', value: 'x', enabled: false },
      { key: 'b', value: '2', enabled: true },
    ];

    const result = applyUrlToParams('/p?a=9&b=2&c=3', current);

    expect(result.map((p) => `${p.key}=${p.value}:${p.enabled}`)).toEqual([
      'a=9:true',
      'off=x:false',
      'b=2:true',
      'c=3:true',
    ]);
  });

  it('should_drop_enabled_params_removed_from_url', () => {
    const current = [
      { key: 'a', value: '1', enabled: true },
      { key: 'b', value: '2', enabled: true },
    ];

    expect(applyUrlToParams('/p?a=1', current)).toEqual([{ key: 'a', value: '1', enabled: true }]);
  });
});

describe('path params', () => {
  it('should_extract_colon_params_ignoring_host_port_and_query', () => {
    expect(extractPathParams('http://localhost:8080/users/:id/orders/:orderId?x=:no')).toEqual([
      'id',
      'orderId',
    ]);
  });

  it('should_not_treat_variables_as_path_params', () => {
    expect(extractPathParams('/users/{{id}}')).toEqual([]);
  });

  it('should_replace_provided_values_and_keep_the_rest', () => {
    expect(applyPathParams('http://h:80/u/:id/o/:oid?q=1', { id: '7' })).toBe(
      'http://h:80/u/7/o/:oid?q=1',
    );
  });
});
