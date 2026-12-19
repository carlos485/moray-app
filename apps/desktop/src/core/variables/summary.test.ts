import { describe, expect, it } from 'vitest';
import { HttpMethod, type Endpoint } from '../model';
import { collectUsedNames, summarizeVariables } from './summary';
import { context, customVariable, variable } from './test-fixtures';

function rowFor(name: string, rows: ReturnType<typeof summarizeVariables>) {
  const row = rows.find((candidate) => candidate.name === name);
  if (!row) throw new Error(`No summary row for "${name}"`);
  return row;
}

function endpointWith(overrides: Partial<Endpoint>): Endpoint {
  return {
    method: HttpMethod.Get,
    url: '',
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    ...overrides,
  };
}

describe('summarizeVariables', () => {
  it('should_report_ok_when_only_one_level_defines_the_variable', () => {
    const rows = summarizeVariables(context({ collectionVariables: [variable('host', 'a')] }), []);

    expect(rowFor('host', rows)).toMatchObject({
      status: 'ok',
      effective: { value: 'a', source: 'collection' },
    });
  });

  it('should_report_shadowed_and_the_winning_level_when_several_levels_define_it', () => {
    const rows = summarizeVariables(
      context({
        collectionVariables: [variable('host', 'col')],
        environmentVariables: [variable('host', 'env')],
      }),
      [],
    );

    expect(rowFor('host', rows)).toMatchObject({
      status: 'shadowed',
      collection: { value: 'col' },
      environment: { value: 'env' },
      effective: { value: 'env', source: 'environment' },
    });
  });

  it('should_show_the_custom_variable_as_effective_when_it_covers_the_collection', () => {
    const rows = summarizeVariables(
      context({
        collectionVariables: [variable('host', 'col')],
        customVariables: [
          customVariable('host', 'mine', [{ kind: 'collection', collectionId: 'c1' }]),
        ],
      }),
      [],
    );

    expect(rowFor('host', rows)).toMatchObject({
      status: 'shadowed',
      custom: { value: 'mine' },
      effective: { value: 'mine', source: 'custom' },
    });
  });

  it('should_report_undefined_when_an_endpoint_uses_a_name_nobody_defines', () => {
    const rows = summarizeVariables(context(), ['ghost']);

    expect(rowFor('ghost', rows)).toMatchObject({ status: 'undefined', effective: null });
  });

  it('should_report_disabled_when_a_defined_variable_is_off_and_unused', () => {
    const rows = summarizeVariables(
      context({ collectionVariables: [variable('host', 'a', { enabled: false })] }),
      [],
    );

    expect(rowFor('host', rows).status).toBe('disabled');
  });

  it('should_hide_the_value_when_the_variable_is_secret', () => {
    const rows = summarizeVariables(
      context({ collectionVariables: [variable('token', 's3cret', { isSecret: true })] }),
      [],
    );

    expect(rowFor('token', rows)).toMatchObject({
      collection: { value: null },
      effective: { value: null },
    });
  });

  it('should_sort_rows_by_name', () => {
    const rows = summarizeVariables(
      context({ collectionVariables: [variable('b', '1'), variable('a', '2')] }),
      [],
    );

    expect(rows.map((row) => row.name)).toEqual(['a', 'b']);
  });
});

describe('collectUsedNames', () => {
  it('should_find_names_in_url_headers_body_and_auth', () => {
    const names = collectUsedNames([
      endpointWith({
        url: '{{host}}/users/{{id}}',
        headers: [{ key: 'X-Trace', value: '{{trace}}', enabled: true }],
        body: { type: 'json', content: '{"a":"{{payload}}"}' },
        auth: { type: 'bearer', token: '{{token}}' },
      }),
    ]);

    expect(names.sort()).toEqual(['host', 'id', 'payload', 'token', 'trace']);
  });

  it('should_ignore_dynamic_variables', () => {
    expect(collectUsedNames([endpointWith({ url: '/{{$uuid}}' })])).toEqual([]);
  });

  it('should_list_each_name_once_when_it_repeats', () => {
    const names = collectUsedNames([endpointWith({ url: '{{a}}/{{a}}' })], ['{{a}}']);

    expect(names).toEqual(['a']);
  });
});
