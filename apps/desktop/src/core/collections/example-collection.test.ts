import { describe, expect, it } from 'vitest';
import { countEndpoints } from '../../features/import/parse-source';
import { buildExampleCollection, exampleHighlights } from './example-collection';

describe('buildExampleCollection', () => {
  const collection = buildExampleCollection();

  it('should_have_eight_endpoints_in_three_folders', () => {
    expect(collection.folders.map((folder) => folder.name)).toEqual([
      'Básicos',
      'Autenticación',
      'Scripts',
    ]);
    expect(countEndpoints(collection)).toBe(8);
  });

  it('should_have_two_environments_with_their_own_base_url', () => {
    expect(collection.environments.map((environment) => environment.baseUrl)).toEqual([
      'https://httpbin.org',
      'https://postman-echo.com',
    ]);
  });

  it('should_override_a_collection_variable_and_keep_a_secret_in_an_environment', () => {
    const [httpbin] = collection.environments;

    expect(collection.variables.map((variable) => variable.key)).toContain('greeting');
    expect(httpbin.variables.map((variable) => variable.key)).toContain('greeting');
    expect(httpbin.variables.find((variable) => variable.key === 'apiKey')?.isSecret).toBe(true);
  });

  it('should_save_the_token_in_one_script_and_use_it_in_the_next_request', () => {
    const [, authentication] = collection.folders;
    const [login, useToken] = authentication.endpoints;

    expect(login.postScript).toContain("moray.env.set('token'");
    expect(useToken.auth).toEqual({ type: 'bearer', token: '{{token}}' });
  });

  it('should_use_relative_paths_so_each_environment_supplies_the_host', () => {
    const every = collection.folders.flatMap((folder) => folder.endpoints);

    expect(every.every((endpoint) => endpoint.url.startsWith('/'))).toBe(true);
  });
});

describe('exampleHighlights', () => {
  it('should_list_the_first_basics_and_the_login_flow', () => {
    const highlights = exampleHighlights(buildExampleCollection());

    expect(highlights.map((highlight) => highlight.name)).toEqual([
      'Primera petición',
      'Enviar JSON con variables',
      'Iniciar sesión',
      'Usar el token guardado',
    ]);
  });
});
