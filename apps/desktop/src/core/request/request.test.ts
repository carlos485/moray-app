import { describe, expect, it } from 'vitest';
import { HttpMethod, type Endpoint } from '../model';
import { context, variable } from '../variables/test-fixtures';
import { buildRequest } from './build';
import { toCurl } from './curl';
import type { BuildRequestInput } from './types';

function endpoint(overrides: Partial<Endpoint> = {}): Endpoint {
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

function input(overrides: Partial<BuildRequestInput> = {}): BuildRequestInput {
  return {
    endpoint: endpoint(),
    variables: context(),
    baseUrl: 'https://qa.api.com/v1',
    environmentAuth: null,
    collectionAuth: null,
    ...overrides,
  };
}

describe('buildRequest', () => {
  it('should_join_base_url_and_relative_path', () => {
    const result = buildRequest(input());

    expect(result).toMatchObject({ ok: true, request: { url: 'https://qa.api.com/v1/users' } });
  });

  it('should_use_each_environment_base_url_when_switching', () => {
    const qa = buildRequest(input({ baseUrl: 'https://qa.api.com' }));
    const prod = buildRequest(input({ baseUrl: 'https://api.com' }));

    expect(qa.ok && qa.request.url).toBe('https://qa.api.com/users');
    expect(prod.ok && prod.request.url).toBe('https://api.com/users');
  });

  it('should_fail_without_sending_when_url_is_relative_and_base_url_is_missing', () => {
    expect(buildRequest(input({ baseUrl: null }))).toMatchObject({
      ok: false,
      reason: 'relative-without-base',
    });
  });

  it('should_resolve_variables_in_url_headers_and_body', () => {
    const variables = context({
      collectionVariables: [variable('id', '7'), variable('name', 'ana')],
    });
    const result = buildRequest(
      input({
        variables,
        endpoint: endpoint({
          method: HttpMethod.Post,
          url: '/users/{{id}}',
          headers: [{ key: 'X-Name', value: '{{name}}', enabled: true }],
          body: { type: 'json', content: '{"n":"{{name}}"}' },
        }),
      }),
    );

    expect(result).toMatchObject({
      ok: true,
      request: {
        url: 'https://qa.api.com/v1/users/7',
        headers: [
          { name: 'X-Name', value: 'ana' },
          { name: 'Content-Type', value: 'application/json' },
        ],
        body: { type: 'raw', content: '{"n":"ana"}' },
      },
    });
  });

  it('should_report_unresolved_variables_without_duplicates', () => {
    const result = buildRequest(
      input({
        endpoint: endpoint({
          url: '/{{a}}/{{a}}',
          headers: [{ key: 'h', value: '{{b}}', enabled: true }],
        }),
      }),
    );

    expect(result.unresolved).toEqual(['a', 'b']);
  });

  it('should_skip_disabled_headers', () => {
    const result = buildRequest(
      input({ endpoint: endpoint({ headers: [{ key: 'X', value: '1', enabled: false }] }) }),
    );

    expect(result.ok && result.request.headers).toEqual([]);
  });

  it('should_not_override_a_user_defined_content_type', () => {
    const result = buildRequest(
      input({
        endpoint: endpoint({
          headers: [{ key: 'content-type', value: 'application/vnd.api+json', enabled: true }],
          body: { type: 'json', content: '{}' },
        }),
      }),
    );

    expect(result.ok && result.request.headers).toEqual([
      { name: 'content-type', value: 'application/vnd.api+json' },
    ]);
  });

  it('should_inherit_auth_from_environment_before_collection', () => {
    const result = buildRequest(
      input({
        environmentAuth: { type: 'bearer', token: 'env' },
        collectionAuth: { type: 'bearer', token: 'col' },
      }),
    );

    expect(result.ok && result.request.headers).toEqual([
      { name: 'Authorization', value: 'Bearer env' },
    ]);
  });

  it('should_interpolate_auth_fields_and_append_api_key_query', () => {
    const result = buildRequest(
      input({
        variables: context({ collectionVariables: [variable('k', 'secret key')] }),
        endpoint: endpoint({
          url: '/users?a=1',
          auth: { type: 'apikey', key: 'api_key', value: '{{k}}', in: 'query' },
        }),
      }),
    );

    expect(result.ok && result.request.url).toBe(
      'https://qa.api.com/v1/users?a=1&api_key=secret%20key',
    );
  });

  it('should_encode_urlencoded_body_and_set_content_type', () => {
    const result = buildRequest(
      input({
        endpoint: endpoint({
          method: HttpMethod.Post,
          body: {
            type: 'urlencoded',
            fields: [
              { key: 'a b', value: 'c&d', enabled: true },
              { key: 'off', value: 'x', enabled: false },
            ],
          },
        }),
      }),
    );

    expect(result).toMatchObject({
      ok: true,
      request: {
        body: { type: 'raw', content: 'a%20b=c%26d' },
        headers: [{ name: 'Content-Type', value: 'application/x-www-form-urlencoded' }],
      },
    });
  });

  it('should_keep_protected_values_as_opaque_markers', () => {
    const secret = variable('pwd', 'hunter2', { id: 'v9', isSecret: true, isProtected: true });

    const result = buildRequest(
      input({
        variables: context({ collectionVariables: [secret] }),
        endpoint: endpoint({ headers: [{ key: 'X-Pwd', value: '{{pwd}}', enabled: true }] }),
      }),
    );

    expect(JSON.stringify(result)).not.toContain('hunter2');
    expect(result.ok && result.request.headers[0].value).toBe('⟦protected:v9⟧');
  });
});

describe('buildRequest with path params', () => {
  it('should_replace_each_segment_with_its_resolved_and_encoded_value', () => {
    const result = buildRequest(
      input({
        endpoint: endpoint({
          url: '/customers/:customerId/orders/:orderId',
          pathParams: [
            { name: 'customerId', value: '{{customer}}' },
            { name: 'orderId', value: 'a/b c' },
          ],
        }),
        baseUrl: 'https://api.test',
        variables: context({ collectionVariables: [variable('customer', 'cus_1')] }),
      }),
    );

    expect(result).toMatchObject({
      request: { url: 'https://api.test/customers/cus_1/orders/a%2Fb%20c' },
    });
  });
});

describe('toCurl', () => {
  it('should_omit_method_for_get_and_quote_url', () => {
    expect(
      toCurl({
        method: 'GET',
        url: 'https://a.com/x?y=1&z=2',
        headers: [],
        body: { type: 'none' },
      }),
    ).toBe("curl 'https://a.com/x?y=1&z=2'");
  });

  it('should_include_method_headers_and_escaped_body', () => {
    expect(
      toCurl({
        method: 'POST',
        url: 'https://a.com',
        headers: [{ name: 'Content-Type', value: 'application/json' }],
        body: { type: 'raw', content: `{"q":"it's"}` },
      }),
    ).toBe(
      `curl -X POST 'https://a.com' -H 'Content-Type: application/json' --data-raw '{"q":"it'\\''s"}'`,
    );
  });

  it('should_render_form_fields_with_file_references', () => {
    expect(
      toCurl({
        method: 'POST',
        url: 'https://a.com',
        headers: [],
        body: {
          type: 'form',
          fields: [
            { name: 'a', kind: 'text', value: '1' },
            { name: 'f', kind: 'file', value: '', filePath: 'C:\\x.png' },
          ],
        },
      }),
    ).toBe("curl -X POST 'https://a.com' -F 'a=1' -F 'f=@C:\\x.png'");
  });
});
