import { describe, expect, it } from 'vitest';
import { HttpMethod } from '../model';
import collectionFixture from './__fixtures__/postman-collection.json';
import environmentFixture from './__fixtures__/postman-environment.json';
import {
  importPostmanCollection,
  importPostmanEnvironment,
  readPostmanVariableNames,
  withBaseUrl,
} from './postman';
import type { ImportedCollection, ImportWarning } from './types';

function collectionOf(text = JSON.stringify(collectionFixture)): {
  collection: ImportedCollection;
  warnings: ImportWarning[];
} {
  const result = importPostmanCollection(text);
  if (!result.ok) throw new Error(`import failed: ${result.reason}`);
  return { collection: result.value, warnings: result.warnings };
}

describe('importPostmanCollection', () => {
  it('should_create_the_collection_with_name_description_and_bearer_auth', () => {
    const { collection } = collectionOf();

    expect(collection).toMatchObject({
      name: 'Pagos API',
      description: 'Colección de ejemplo',
      auth: { type: 'bearer', token: '{{token}}' },
    });
  });

  it('should_turn_collection_variables_into_variables_and_mark_credentials_secret', () => {
    const { collection } = collectionOf();

    expect(collection.variables).toEqual([
      { key: 'host', value: 'https://api.pagos.test', isSecret: false, enabled: true },
      { key: 'apiKey', value: 'abc123', isSecret: true, enabled: true },
    ]);
  });

  it('should_keep_folders_and_endpoints_in_order', () => {
    const { collection } = collectionOf();

    expect(collection.endpoints.map((endpoint) => endpoint.name)).toEqual(['Login', 'Con digest']);
    expect(collection.folders.map((folder) => folder.name)).toEqual(['Clientes']);
    expect(collection.folders[0].endpoints.map((endpoint) => endpoint.name)).toEqual([
      'Listar',
      'Subir foto',
      'Consulta GraphQL',
    ]);
  });

  it('should_map_a_raw_json_body_and_no_auth', () => {
    const login = collectionOf().collection.endpoints[0];

    expect(login).toMatchObject({
      method: HttpMethod.Post,
      url: '{{host}}/auth/login',
      body: { type: 'json', content: '{"user":"ana","password":"x"}' },
      auth: { type: 'none' },
    });
  });

  it('should_keep_only_enabled_query_in_the_url_and_all_params_in_the_list', () => {
    const list = collectionOf().collection.folders[0].endpoints[0];

    expect(list.url).toBe('{{host}}/clientes?page=1');
    expect(list.params).toEqual([
      { key: 'page', value: '1', enabled: true },
      { key: 'limit', value: '10', enabled: false },
    ]);
    expect(list.headers).toEqual([{ key: 'X-Debug', value: '1', enabled: false }]);
  });

  it('should_import_the_values_and_descriptions_of_path_variables', () => {
    const item = {
      name: 'Orders',
      request: {
        url: {
          raw: 'https://api.test/customers/:id/:blank',
          variable: [{ key: 'id', value: 'cus_1', description: 'Customer' }, { key: 'blank' }],
        },
      },
    };
    const document = { info: { ...collectionFixture.info }, item: [item] };

    const [endpoint] = collectionOf(JSON.stringify(document)).collection.endpoints;

    expect(endpoint.pathParams).toEqual([{ name: 'id', value: 'cus_1', description: 'Customer' }]);
  });

  it('should_pass_a_folder_auth_down_to_its_requests', () => {
    const list = collectionOf().collection.folders[0].endpoints[0];

    expect(list.auth).toEqual({ type: 'basic', username: 'ana', password: 's3cret' });
  });

  it('should_inherit_the_collection_auth_when_a_request_declares_none', () => {
    const digest = collectionOf().collection.endpoints[1];

    expect(digest.auth).toEqual({ type: 'inherit' });
  });

  it('should_import_form_data_with_files', () => {
    const upload = collectionOf().collection.folders[0].endpoints[1];

    expect(upload.url).toBe('{{host}}/clientes/:id/foto');
    expect(upload.body).toEqual({
      type: 'form',
      fields: [
        { key: 'titulo', value: 'Foto', enabled: true, kind: 'text' },
        { key: 'archivo', value: '', enabled: true, kind: 'file', filePath: '/tmp/foto.png' },
      ],
    });
  });

  it('should_list_what_could_not_be_converted_as_warnings', () => {
    const { warnings } = collectionOf();

    expect(warnings).toEqual(
      expect.arrayContaining([
        { kind: 'scripts-not-converted', endpoint: 'Login' },
        { kind: 'unsupported-body', endpoint: 'Consulta GraphQL', mode: 'graphql' },
        { kind: 'unsupported-auth', where: 'Con digest', type: 'digest' },
      ]),
    );
    expect(warnings).toHaveLength(3);
  });

  it('should_accept_a_request_written_as_a_plain_url', () => {
    const { collection } = collectionOf(
      JSON.stringify({
        info: { name: 'x' },
        item: [{ name: 'Ping', request: 'https://a.test/ping' }],
      }),
    );

    expect(collection.endpoints[0]).toMatchObject({
      method: HttpMethod.Get,
      url: 'https://a.test/ping',
    });
  });

  it('should_reject_other_documents_and_versions', () => {
    expect(importPostmanCollection('')).toEqual({ ok: false, reason: 'empty' });
    expect(importPostmanCollection('{oops')).toEqual({ ok: false, reason: 'invalid-json' });
    expect(importPostmanCollection('{"hello":1}')).toEqual({
      ok: false,
      reason: 'invalid-document',
    });
    expect(
      importPostmanCollection(
        '{"info":{"name":"x","schema":"https://schema.getpostman.com/json/collection/v1.0.0/collection.json"},"item":[]}',
      ),
    ).toEqual({ ok: false, reason: 'unsupported-version' });
  });
});

describe('importPostmanEnvironment', () => {
  const imported = () => {
    const result = importPostmanEnvironment(JSON.stringify(environmentFixture));
    if (!result.ok) throw new Error(result.reason);
    return result.value;
  };

  it('should_import_variables_with_secret_and_disabled_flags', () => {
    expect(imported().environment).toEqual({
      name: 'QA',
      baseUrl: null,
      variables: [
        { key: 'baseUrl', value: 'https://qa.api.pagos.test/v1', isSecret: false, enabled: true },
        { key: 'token', value: 'qa-token', isSecret: true, enabled: true },
        { key: 'tenant', value: 'acme', isSecret: false, enabled: false },
      ],
    });
  });

  it('should_offer_the_base_url_instead_of_applying_it', () => {
    expect(imported().baseUrlCandidate).toBe('https://qa.api.pagos.test/v1');
  });

  it('should_set_the_base_url_when_the_user_accepts_it', () => {
    const { environment } = imported();

    expect(withBaseUrl(environment, 'https://x.test').baseUrl).toBe('https://x.test');
  });

  it('should_reject_a_file_that_is_not_an_environment', () => {
    expect(importPostmanEnvironment('{"info":{}}')).toEqual({
      ok: false,
      reason: 'invalid-document',
    });
  });
});

describe('readPostmanVariableNames', () => {
  const file = JSON.stringify({
    values: [
      { key: 'merchantId', value: 'mrc_1' },
      { key: 'token', value: 'abc', type: 'secret' },
      { key: 'merchantId', value: 'again' },
      { key: 'not valid', value: 'x' },
      { key: 'taken', value: 'x' },
    ],
  });

  it('should_bring_the_names_with_empty_values_and_keep_secrets_marked', () => {
    const result = readPostmanVariableNames(file, ['taken']);

    expect(result.ok && result.value).toEqual([
      { key: 'merchantId', value: '', isSecret: false, enabled: true },
      { key: 'token', value: '', isSecret: true, enabled: true },
    ]);
  });

  it('should_read_the_variables_of_a_collection_file', () => {
    const result = readPostmanVariableNames(
      JSON.stringify({ variable: [{ key: 'apiVersion', value: '1' }] }),
      [],
    );

    expect(result.ok && result.value.map((variable) => variable.key)).toEqual(['apiVersion']);
  });

  it('should_fail_on_a_document_without_variables', () => {
    expect(readPostmanVariableNames('{"item":[]}', []).ok).toBe(false);
  });
});
