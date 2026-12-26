import { describe, expect, it } from 'vitest';
import { CollectionColor } from '../core/collections/collection-color';
import { InitialVariables } from '../core/environments/environment-setup';
import { HttpMethod } from '../core/model';
import type { EndpointRecord, VariableRecord } from '../data/local/records';
import type { CollectionContent } from './collection-data-store';
import { buildEnvironmentSetup, type NewEnvironmentInput } from './environment-setup';

function endpoint(id: string, url: string): EndpointRecord {
  return {
    id,
    collectionId: 'c1',
    folderId: null,
    name: id,
    method: HttpMethod.Get,
    url,
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    sortOrder: 0,
    rev: 1,
  };
}

function variable(id: string, environmentId: string | null, isSecret = false): VariableRecord {
  return {
    id,
    key: id,
    value: `v-${id}`,
    enabled: true,
    isSecret,
    isProtected: false,
    collectionId: 'c1',
    environmentId,
  };
}

const CONTENT: CollectionContent = {
  folders: [],
  endpoints: [endpoint('a', 'https://qa.api.com/v1/pay'), endpoint('b', 'https://auth.com/t')],
  drafts: [],
  environments: [
    {
      id: 'qa',
      collectionId: 'c1',
      name: 'qa',
      baseUrl: null,
      color: CollectionColor.Ultramar,
      auth: null,
      sortOrder: 0,
    },
  ],
  variables: [variable('host', 'qa'), variable('token', 'qa', true), variable('shared', null)],
};

const INPUT: NewEnvironmentInput = {
  name: ' prod ',
  color: CollectionColor.Siena,
  baseUrl: 'https://api.com/v1/',
  copyFromId: null,
  initialVariables: InitialVariables.Empty,
  rebaseEndpoints: false,
};

let counter = 0;
const createId = () => `id-${(counter += 1)}`;

describe('buildEnvironmentSetup', () => {
  it('should_trim_the_name_normalize_the_url_and_append_the_environment', () => {
    const { environment } = buildEnvironmentSetup('c1', CONTENT, INPUT, createId);

    expect(environment).toMatchObject({
      name: 'prod',
      baseUrl: 'https://api.com/v1',
      color: CollectionColor.Siena,
      sortOrder: 1,
    });
  });

  it('should_store_no_base_url_when_it_is_blank', () => {
    const { environment } = buildEnvironmentSetup(
      'c1',
      CONTENT,
      { ...INPUT, baseUrl: ' ' },
      createId,
    );

    expect(environment.baseUrl).toBeNull();
  });

  it('should_copy_only_the_variables_of_the_chosen_environment', () => {
    const { environment, variables } = buildEnvironmentSetup(
      'c1',
      CONTENT,
      { ...INPUT, copyFromId: 'qa', initialVariables: InitialVariables.NamesAndValues },
      createId,
    );

    expect(variables.map((entry) => [entry.key, entry.value])).toEqual([
      ['host', 'v-host'],
      ['token', ''],
    ]);
    expect(variables.every((entry) => entry.environmentId === environment.id)).toBe(true);
  });

  it('should_rewrite_urls_only_when_asked_to', () => {
    const base = { ...INPUT, baseUrl: 'https://qa.api.com/v1' };

    expect(buildEnvironmentSetup('c1', CONTENT, base, createId).urlUpdates).toEqual([]);
    expect(
      buildEnvironmentSetup('c1', CONTENT, { ...base, rebaseEndpoints: true }, createId).urlUpdates,
    ).toEqual([{ id: 'a', url: '/pay' }]);
  });
});
