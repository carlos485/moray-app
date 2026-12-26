import { describe, expect, it } from 'vitest';
import {
  InitialVariables,
  copyEnvironmentVariables,
  firstKeptOrigin,
  isEnvironmentNameTaken,
  planRebase,
} from './environment-setup';
import type { Variable } from '../variables/types';

const BASE = 'https://qa.pagos.empresa.com/v1';

function variable(key: string, overrides: Partial<Variable> = {}): Variable {
  return {
    id: `id-${key}`,
    key,
    value: `value-${key}`,
    enabled: true,
    isSecret: false,
    isProtected: false,
    ...overrides,
  };
}

describe('planRebase', () => {
  const endpoints = [
    { id: 'a', url: `${BASE}/payments` },
    { id: 'b', url: `${BASE}?page=2` },
    { id: 'c', url: 'https://auth.empresa.com/token' },
    { id: 'd', url: '/already/relative' },
    { id: 'e', url: `${BASE}-other/payments` },
  ];

  it('should_keep_only_the_path_when_the_url_starts_with_the_base', () => {
    const plan = planRebase(endpoints, BASE);

    expect(plan.updates).toEqual([
      { id: 'a', url: '/payments' },
      { id: 'b', url: '/?page=2' },
    ]);
  });

  it('should_keep_other_absolute_urls_complete_when_they_point_elsewhere', () => {
    const plan = planRebase(endpoints, BASE);

    expect(plan.keptFull.map((endpoint) => endpoint.id)).toEqual(['c', 'e']);
  });

  it('should_ignore_relative_urls_when_planning', () => {
    const plan = planRebase([{ id: 'd', url: '/already/relative' }], BASE);

    expect(plan).toEqual({ updates: [], keptFull: [] });
  });

  it('should_plan_nothing_when_the_base_url_is_empty', () => {
    expect(planRebase(endpoints, '').updates).toEqual([]);
  });
});

describe('firstKeptOrigin', () => {
  it('should_return_the_origin_of_the_first_endpoint_that_keeps_its_url', () => {
    const plan = planRebase([{ id: 'c', url: 'https://auth.empresa.com/token' }], BASE);

    expect(firstKeptOrigin(plan)).toBe('https://auth.empresa.com');
  });

  it('should_return_null_when_every_url_moves_to_the_base', () => {
    expect(firstKeptOrigin({ updates: [], keptFull: [] })).toBeNull();
  });
});

describe('copyEnvironmentVariables', () => {
  const sources = [
    variable('host'),
    variable('token', { isSecret: true }),
    variable('key', { isProtected: true, sealed: { ciphertext: 'c', nonce: 'n' } }),
  ];
  let counter = 0;
  const createId = () => `new-${(counter += 1)}`;

  it('should_copy_nothing_when_starting_empty', () => {
    expect(copyEnvironmentVariables(sources, InitialVariables.Empty, createId)).toEqual([]);
  });

  it('should_copy_names_without_values_when_asked_for_names_only', () => {
    const copied = copyEnvironmentVariables(sources, InitialVariables.Names, createId);

    expect(copied.map((entry) => [entry.key, entry.value])).toEqual([
      ['host', ''],
      ['token', ''],
      ['key', ''],
    ]);
  });

  it('should_copy_plain_values_but_never_secret_or_protected_ones', () => {
    const copied = copyEnvironmentVariables(sources, InitialVariables.NamesAndValues, createId);

    expect(copied.map((entry) => entry.value)).toEqual(['value-host', '', '']);
    expect(copied.every((entry) => entry.sealed === null)).toBe(true);
  });

  it('should_give_every_copy_a_new_id', () => {
    const copied = copyEnvironmentVariables(sources, InitialVariables.Names, createId);

    expect(new Set(copied.map((entry) => entry.id)).size).toBe(3);
    expect(copied.some((entry) => sources.some((source) => source.id === entry.id))).toBe(false);
  });
});

describe('isEnvironmentNameTaken', () => {
  it('should_ignore_case_and_surrounding_spaces', () => {
    expect(isEnvironmentNameTaken(['QA', 'prod'], ' qa ')).toBe(true);
  });

  it('should_accept_a_new_name', () => {
    expect(isEnvironmentNameTaken(['qa'], 'staging')).toBe(false);
  });
});
