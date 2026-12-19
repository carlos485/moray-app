import { describe, expect, it } from 'vitest';
import { HttpMethod, type Endpoint } from '../model';
import { editParams, editUrl, tabIndicators } from './endpoint-edit';

const BASE_URL = 'https://qa.api.empresa.com/v1';

function endpointWith(overrides: Partial<Endpoint> = {}): Endpoint {
  return {
    method: HttpMethod.Get,
    url: '/users',
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    ...overrides,
  };
}

describe('editUrl', () => {
  it('should_create_param_when_query_is_typed_in_url', () => {
    const { endpoint } = editUrl(endpointWith(), '/users?page=2', BASE_URL);

    expect(endpoint.params).toEqual([{ key: 'page', value: '2', enabled: true }]);
  });

  it('should_trim_url_to_path_when_pasted_url_starts_with_base_url', () => {
    const result = editUrl(endpointWith(), `${BASE_URL}/users/7?a=1`, BASE_URL);

    expect(result.endpoint.url).toBe('/users/7?a=1');
    expect(result.baseUrlStripped).toBe(true);
  });

  it('should_not_trim_url_when_base_url_is_typed_one_character_at_a_time', () => {
    const previous = endpointWith({ url: BASE_URL.slice(0, -1) });

    const result = editUrl(previous, BASE_URL, BASE_URL);

    expect(result.endpoint.url).toBe(BASE_URL);
    expect(result.baseUrlStripped).toBe(false);
  });

  it('should_keep_absolute_url_when_it_does_not_start_with_base_url', () => {
    const result = editUrl(endpointWith(), 'https://httpbin.org/get', BASE_URL);

    expect(result.endpoint.url).toBe('https://httpbin.org/get');
    expect(result.baseUrlStripped).toBe(false);
  });

  it('should_keep_full_url_untouched_when_there_is_no_base_url', () => {
    const result = editUrl(endpointWith(), 'https://httpbin.org/get', null);

    expect(result.endpoint.url).toBe('https://httpbin.org/get');
    expect(result.baseUrlStripped).toBe(false);
  });
});

describe('editParams', () => {
  it('should_rewrite_query_when_param_is_added', () => {
    const edited = editParams(endpointWith(), [{ key: 'q', value: 'a', enabled: true }]);

    expect(edited.url).toBe('/users?q=a');
  });

  it('should_drop_disabled_param_from_url_when_it_is_unchecked', () => {
    const edited = editParams(endpointWith({ url: '/users?q=a' }), [
      { key: 'q', value: 'a', enabled: false },
    ]);

    expect(edited.url).toBe('/users');
    expect(edited.params).toHaveLength(1);
  });
});

describe('tabIndicators', () => {
  it('should_count_only_enabled_entries_with_a_key_when_counting_params_and_headers', () => {
    const indicators = tabIndicators(
      endpointWith({
        params: [
          { key: 'a', value: '', enabled: true },
          { key: 'b', value: '', enabled: false },
          { key: '', value: 'x', enabled: true },
        ],
        headers: [{ key: 'X-Id', value: '1', enabled: true }],
      }),
    );

    expect(indicators.params).toBe(1);
    expect(indicators.headers).toBe(1);
  });

  it('should_flag_body_only_when_it_has_content', () => {
    expect(tabIndicators(endpointWith({ body: { type: 'json', content: '  ' } })).body).toBe(false);
    expect(tabIndicators(endpointWith({ body: { type: 'json', content: '{}' } })).body).toBe(true);
  });

  it('should_flag_auth_when_it_is_not_inherited', () => {
    expect(tabIndicators(endpointWith()).auth).toBe(false);
    expect(tabIndicators(endpointWith({ auth: { type: 'none' } })).auth).toBe(true);
  });
});
