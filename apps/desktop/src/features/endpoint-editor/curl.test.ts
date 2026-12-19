import { describe, expect, it } from 'vitest';
import { HttpMethod } from '../../core/model';
import { variable } from '../../core/variables/test-fixtures';
import type { EndpointRecord } from '../../data/local/records';
import { curlFor } from './curl';
import type { EditorContext } from './editor-context';

function endpoint(url: string): EndpointRecord {
  return {
    id: 'e1',
    collectionId: 'c1',
    folderId: null,
    name: 'Users',
    method: HttpMethod.Get,
    url,
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    sortOrder: 0,
    rev: 0,
  };
}

function contextWith(baseUrl: string | null, secrets = false): EditorContext {
  return {
    collection: null,
    environment: null,
    baseUrl,
    resolvedBaseUrl: baseUrl,
    variables: {
      collectionId: 'c1',
      activeEnvironmentId: null,
      collectionVariables: secrets
        ? [variable('token', 'clear-value', { id: 'var-1', isProtected: true })]
        : [],
      environmentVariables: [],
      customVariables: [],
    },
  };
}

describe('curlFor', () => {
  it('should_join_base_url_and_path_when_url_is_relative', () => {
    const result = curlFor(endpoint('/users'), contextWith('https://qa.api.com/v1'));

    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.curl).toContain('https://qa.api.com/v1/users');
  });

  it('should_fail_when_url_is_relative_and_there_is_no_base_url', () => {
    expect(curlFor(endpoint('/users'), contextWith(null))).toEqual({ ok: false });
  });

  it('should_never_include_the_clear_value_when_variable_is_protected', () => {
    const result = curlFor(endpoint('https://api.com/{{token}}'), contextWith(null, true));

    expect(result.ok && result.curl).not.toContain('clear-value');
  });
});
