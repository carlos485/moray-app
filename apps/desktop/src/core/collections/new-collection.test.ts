import { describe, expect, it } from 'vitest';
import { CollectionColor } from './collection-color';
import {
  createEnvironmentDraft,
  createNewCollectionDraft,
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
