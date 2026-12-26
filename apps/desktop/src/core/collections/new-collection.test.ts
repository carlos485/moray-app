import { describe, expect, it } from 'vitest';
import { VariableKind } from '../variables/kind';
import { CollectionColor } from './collection-color';
import {
  createEnvironmentDraft,
  createNewCollectionDraft,
  protectedValuesToSeal,
  toImportedCollection,
  validateNewCollection,
  type NewCollectionDraft,
} from './new-collection';

function counter() {
  let next = 0;
  return () => `id-${next++}`;
}

function draftWith(overrides: Partial<NewCollectionDraft>): NewCollectionDraft {
  return { ...createNewCollectionDraft(counter()), name: 'Pagos API', ...overrides };
}

describe('createNewCollectionDraft', () => {
  it('should_suggest_local_qa_and_prod_with_only_local_checked', () => {
    const draft = createNewCollectionDraft(counter());

    expect(
      draft.environments.map((environment) => [environment.name, environment.enabled]),
    ).toEqual([
      ['local', true],
      ['qa', false],
      ['prod', false],
    ]);
    expect(draft.createFirstEndpoint).toBe(true);
  });
});

describe('validateNewCollection', () => {
  it('should_accept_a_named_collection', () => {
    expect(validateNewCollection(draftWith({}))).toBeNull();
  });

  it('should_require_a_name', () => {
    expect(validateNewCollection(draftWith({ name: '   ' }))).toBe('name-required');
  });

  it('should_require_a_name_for_every_checked_environment', () => {
    const environments = [createEnvironmentDraft('a', ' ', true)];

    expect(validateNewCollection(draftWith({ environments }))).toBe('environment-name-required');
  });

  it('should_ignore_unchecked_environments', () => {
    const environments = [createEnvironmentDraft('a', '', false)];

    expect(validateNewCollection(draftWith({ environments }))).toBeNull();
  });

  it('should_reject_repeated_environment_names_ignoring_case', () => {
    const environments = [
      createEnvironmentDraft('a', 'qa', true),
      createEnvironmentDraft('b', 'QA', true),
    ];

    expect(validateNewCollection(draftWith({ environments }))).toBe('environment-name-duplicated');
  });
});

describe('toImportedCollection', () => {
  it('should_create_only_the_checked_environments_with_trimmed_values', () => {
    const environments = [
      { ...createEnvironmentDraft('a', ' qa ', true), baseUrl: ' https://qa.example.com ' },
      createEnvironmentDraft('b', 'prod', true),
      createEnvironmentDraft('c', 'dev', false),
    ];

    const imported = toImportedCollection(
      draftWith({
        name: ' Pagos ',
        description: ' Cobros ',
        color: CollectionColor.Ocre,
        environments,
      }),
    );

    expect(imported).toMatchObject({
      name: 'Pagos',
      description: 'Cobros',
      color: 'ocre',
      endpoints: [],
      folders: [],
    });
    expect(imported.environments).toEqual([
      { name: 'qa', baseUrl: 'https://qa.example.com', variables: [] },
      { name: 'prod', baseUrl: null, variables: [] },
    ]);
  });
});

describe('collection variables', () => {
  const variable = (key: string, value: string, kind = VariableKind.Normal, id = key) => ({
    id,
    key,
    value,
    kind,
  });

  it('should_start_without_variables', () => {
    expect(createNewCollectionDraft(counter()).variables).toEqual([]);
  });

  it('should_ignore_rows_left_blank', () => {
    const draft = draftWith({ variables: [variable('', '')] });

    expect(validateNewCollection(draft)).toBeNull();
    expect(toImportedCollection(draft).variables).toEqual([]);
  });

  it('should_require_a_name_when_the_row_has_a_value', () => {
    expect(validateNewCollection(draftWith({ variables: [variable('', '1')] }))).toBe(
      'variable-name-required',
    );
  });

  it('should_reject_names_that_are_not_valid_variable_names', () => {
    expect(validateNewCollection(draftWith({ variables: [variable('1bad', 'x')] }))).toBe(
      'variable-name-invalid',
    );
  });

  it('should_reject_two_variables_with_the_same_name', () => {
    const draft = draftWith({
      variables: [variable('a', '1', undefined, 'i1'), variable('a', '2', undefined, 'i2')],
    });

    expect(validateNewCollection(draft)).toBe('variable-name-duplicated');
  });

  it('should_write_normal_and_secret_variables_with_their_value', () => {
    const draft = draftWith({
      variables: [
        variable('apiVersion', '2024-10'),
        variable('webhookSecret', 'whsec', VariableKind.Secret),
      ],
    });

    expect(toImportedCollection(draft).variables).toEqual([
      { key: 'apiVersion', value: '2024-10', isSecret: false, enabled: true },
      { key: 'webhookSecret', value: 'whsec', isSecret: true, enabled: true },
    ]);
  });

  it('should_write_a_protected_variable_sealed_and_without_plaintext', () => {
    const draft = draftWith({
      variables: [variable('token', 'plain', VariableKind.Protected, 'v1')],
    });
    const sealed = { ciphertext: 'c', nonce: 'n' };

    const [written] = toImportedCollection(draft, { v1: sealed }).variables;

    expect(written).toEqual({
      id: 'v1',
      key: 'token',
      value: '',
      isSecret: true,
      isProtected: true,
      sealed,
      enabled: true,
    });
  });

  it('should_list_only_the_protected_values_that_need_sealing', () => {
    const draft = draftWith({
      variables: [
        variable('a', '1', VariableKind.Protected),
        variable('b', '', VariableKind.Protected),
        variable('c', '3', VariableKind.Secret),
      ],
    });

    expect(protectedValuesToSeal(draft).map((entry) => entry.key)).toEqual(['a']);
  });
});
