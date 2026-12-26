import { describe, expect, it } from 'vitest';
import openapi3 from './__fixtures__/openapi3.json';
import swagger2Yaml from './__fixtures__/swagger2.yaml?raw';
import { importOpenApi } from './openapi';
import { exampleFromSchema } from './openapi-schema';
import type { ImportedCollection, ImportWarning } from './types';

function importedFrom(text: string): { collection: ImportedCollection; warnings: ImportWarning[] } {
  const result = importOpenApi(text);
  if (!result.ok) throw new Error(`import failed: ${result.reason}`);
  return { collection: result.value, warnings: result.warnings };
}

const openApi3 = () => importedFrom(JSON.stringify(openapi3)).collection;
const swagger2 = () => importedFrom(swagger2Yaml).collection;

function endpointNamed(collection: ImportedCollection, name: string) {
  const all = [
    ...collection.endpoints,
    ...collection.folders.flatMap((folder) => folder.endpoints),
  ];
  const found = all.find((endpoint) => endpoint.name === name);
  if (!found) throw new Error(`no endpoint ${name}`);
  return found;
}

describe('importOpenApi (OpenAPI 3)', () => {
  it('should_create_the_collection_with_title_and_description', () => {
    expect(openApi3()).toMatchObject({ name: 'Tienda', description: 'API de la tienda' });
  });

  it('should_group_operations_by_tag_and_keep_untagged_ones_at_the_root', () => {
    const collection = openApi3();

    expect(collection.folders.map((folder) => folder.name)).toEqual(['Productos', 'Pedidos']);
    expect(collection.endpoints.map((endpoint) => endpoint.name)).toEqual(['Estado del servicio']);
  });

  it('should_name_endpoints_from_summary_then_operation_id', () => {
    const productos = openApi3().folders[0].endpoints.map((endpoint) => endpoint.name);

    expect(productos).toEqual(['listarProductos', 'Crear producto', 'Actualizar producto']);
  });

  it('should_create_an_environment_from_the_first_server_using_variable_defaults', () => {
    expect(openApi3().environments).toEqual([
      { name: 'Producción', baseUrl: 'https://api.tienda.test/v1', variables: [] },
    ]);
  });

  it('should_use_relative_paths_with_colon_path_parameters', () => {
    expect(endpointNamed(openApi3(), 'Actualizar producto').url).toBe('/productos/:id');
  });

  it('should_import_declared_values_of_path_parameters', () => {
    const document = {
      openapi: '3.0.0',
      info: { title: 'Api' },
      paths: {
        '/users/{id}': {
          get: {
            summary: 'Get',
            parameters: [{ name: 'id', in: 'path', example: '42', description: 'User' }],
          },
        },
      },
    };

    const [endpoint] = importedFrom(JSON.stringify(document)).collection.endpoints;

    expect(endpoint.pathParams).toEqual([{ name: 'id', value: '42', description: 'User' }]);
  });

  it('should_enable_required_query_params_and_list_optional_ones_off', () => {
    const list = endpointNamed(openApi3(), 'listarProductos');

    expect(list.params).toEqual([
      { key: 'page', value: '1', enabled: true },
      { key: 'q', value: '', enabled: false },
    ]);
    expect(list.url).toBe('/productos?page=1');
  });

  it('should_skip_implicit_headers_and_keep_the_others', () => {
    expect(endpointNamed(openApi3(), 'listarProductos').headers).toEqual([
      { key: 'X-Tenant', value: '', enabled: true },
    ]);
  });

  it('should_build_a_json_example_from_the_schema_and_stop_at_cycles', () => {
    const body = endpointNamed(openApi3(), 'Crear producto').body;

    expect(body.type).toBe('json');
    expect(JSON.parse(body.type === 'json' ? body.content : '{}')).toMatchObject({
      nombre: 'string',
      precio: 0,
      creado: '2024-01-01T00:00:00Z',
      etiquetas: ['string'],
      categoria: { id: 0 },
    });
  });

  it('should_prefer_a_declared_example_over_the_schema', () => {
    const body = endpointNamed(openApi3(), 'Actualizar producto').body;

    expect(body.type === 'json' && JSON.parse(body.content)).toEqual({
      nombre: 'Taza',
      precio: 9.5,
    });
  });

  it('should_import_urlencoded_and_multipart_bodies', () => {
    expect(endpointNamed(openApi3(), 'Crear pedido').body).toEqual({
      type: 'urlencoded',
      fields: [
        { key: 'producto', value: 'p1', enabled: true },
        { key: 'cantidad', value: '0', enabled: true },
      ],
    });
    expect(endpointNamed(openApi3(), 'Subir factura').body).toEqual({
      type: 'form',
      fields: [
        { key: 'nota', value: 'string', enabled: true, kind: 'text' },
        { key: 'archivo', value: '', enabled: true, kind: 'file' },
      ],
    });
  });

  it('should_turn_bearer_security_into_collection_auth_with_a_token_variable', () => {
    const collection = openApi3();

    expect(collection.auth).toEqual({ type: 'bearer', token: '{{token}}' });
    expect(collection.variables).toEqual([
      { key: 'token', value: '', isSecret: true, enabled: true },
    ]);
  });
});

describe('importOpenApi (Swagger 2 as YAML)', () => {
  it('should_build_the_base_url_from_scheme_host_and_base_path', () => {
    expect(swagger2().environments).toEqual([
      { name: 'Servidor', baseUrl: 'https://inventario.test/api', variables: [] },
    ]);
  });

  it('should_map_the_api_key_security_definition', () => {
    expect(swagger2().auth).toEqual({
      type: 'apikey',
      key: 'X-Api-Key',
      value: '{{apiKey}}',
      in: 'header',
    });
  });

  it('should_use_query_defaults_and_body_parameters', () => {
    const collection = swagger2();

    expect(endpointNamed(collection, 'Listar items').url).toBe('/items?limit=20');
    const body = endpointNamed(collection, 'Crear item').body;
    expect(body.type === 'json' && JSON.parse(body.content)).toEqual({
      nombre: 'string',
      cantidad: 0,
    });
  });

  it('should_import_form_data_with_a_file', () => {
    expect(endpointNamed(swagger2(), 'Subir foto').body).toEqual({
      type: 'form',
      fields: [
        { key: 'foto', value: '', enabled: true, kind: 'file' },
        { key: 'titulo', value: '', enabled: true, kind: 'text' },
      ],
    });
  });
});

describe('importOpenApi errors and helpers', () => {
  it('should_reject_empty_text_other_documents_and_unsupported_versions', () => {
    expect(importOpenApi('  ')).toEqual({ ok: false, reason: 'empty' });
    expect(importOpenApi('{"hello":1}')).toEqual({ ok: false, reason: 'invalid-document' });
    expect(importOpenApi('openapi: "4.0.0"')).toEqual({ ok: false, reason: 'unsupported-version' });
    expect(importOpenApi('swagger: "1.2"')).toEqual({ ok: false, reason: 'unsupported-version' });
    expect(importOpenApi('a: [unclosed')).toEqual({ ok: false, reason: 'invalid-document' });
  });

  it('should_warn_when_the_security_scheme_is_not_supported', () => {
    const { warnings, collection } = importedFrom(
      JSON.stringify({
        openapi: '3.0.0',
        info: { title: 'x' },
        security: [{ oauth: [] }],
        components: { securitySchemes: { oauth: { type: 'oauth2', flows: {} } } },
        paths: {},
      }),
    );

    expect(collection.auth).toEqual({ type: 'none' });
    expect(warnings).toEqual([{ kind: 'unsupported-auth', where: 'oauth', type: 'oauth2' }]);
  });

  it('should_leave_out_the_environment_when_the_server_url_is_relative', () => {
    const { collection } = importedFrom(
      JSON.stringify({
        openapi: '3.0.0',
        info: { title: 'x' },
        servers: [{ url: '/v1' }],
        paths: {},
      }),
    );

    expect(collection.environments).toEqual([]);
  });

  it('should_give_examples_for_enums_and_composed_schemas', () => {
    const document = {};

    expect(exampleFromSchema(document, { type: 'string', enum: ['a', 'b'] })).toBe('a');
    expect(
      exampleFromSchema(document, {
        allOf: [
          { type: 'object', properties: { a: { type: 'integer' } } },
          { type: 'object', properties: { b: { type: 'boolean' } } },
        ],
      }),
    ).toEqual({ a: 0, b: false });
    expect(exampleFromSchema(document, { oneOf: [{ type: 'boolean' }, { type: 'string' }] })).toBe(
      false,
    );
  });
});
