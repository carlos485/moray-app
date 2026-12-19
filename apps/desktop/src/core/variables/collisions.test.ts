import { describe, expect, it } from 'vitest';
import {
  findCustomConflict,
  hasDuplicateKey,
  isValidVariableName,
  warningsForCollectionVariable,
  warningsForCustomVariable,
  warningsForEnvironmentVariable,
} from './collisions';
import { customVariable, variable } from './test-fixtures';
import type { CollectionScope } from './types';

const payments: CollectionScope = {
  id: 'c1',
  name: 'Pagos',
  variables: [variable('token', 'base-token', { isSecret: true })],
  environments: [
    {
      id: 'qa',
      name: 'qa',
      variables: [variable('token', 'qa-token'), variable('host', 'qa.test')],
    },
    { id: 'prod', name: 'prod', variables: [variable('token', 'prod-token')] },
  ],
};

describe('isValidVariableName', () => {
  it.each(['token', '_x', 'api.key-2'])('should_accept_%s', (name) => {
    expect(isValidVariableName(name)).toBe(true);
  });

  it.each(['', '1abc', '$uuid', 'a b', '-x'])('should_reject_%s', (name) => {
    expect(isValidVariableName(name)).toBe(false);
  });
});

describe('hasDuplicateKey', () => {
  it('should_ignore_the_variable_being_edited', () => {
    const existing = [variable('a', '1', { id: 'v1' })];

    expect(hasDuplicateKey(existing, 'a')).toBe(true);
    expect(hasDuplicateKey(existing, 'a', 'v1')).toBe(false);
  });
});

describe('warningsForCollectionVariable', () => {
  it('should_list_environments_that_override_it', () => {
    expect(warningsForCollectionVariable('token', payments, [])).toEqual([
      { kind: 'overridden-by-environments', environmentNames: ['qa', 'prod'] },
    ]);
  });

  it('should_warn_when_a_custom_variable_covers_the_collection', () => {
    const customs = [customVariable('host', 'x', [{ kind: 'collection', collectionId: 'c1' }])];

    expect(warningsForCollectionVariable('host', payments, customs)).toContainEqual({
      kind: 'overridden-by-custom',
    });
  });

  it('should_return_nothing_when_no_one_shadows_it', () => {
    expect(warningsForCollectionVariable('unique', payments, [])).toEqual([]);
  });
});

describe('warningsForEnvironmentVariable', () => {
  it('should_warn_when_it_overrides_a_collection_variable', () => {
    expect(warningsForEnvironmentVariable('token', payments, 'qa', [])).toEqual([
      { kind: 'overrides-collection-variable', environmentName: 'qa' },
    ]);
  });

  it('should_not_warn_about_custom_targeting_another_environment', () => {
    const customs = [
      customVariable('host', 'x', [
        { kind: 'environment', collectionId: 'c1', environmentId: 'prod' },
      ]),
    ];

    expect(warningsForEnvironmentVariable('host', payments, 'qa', customs)).toEqual([]);
  });
});

describe('warningsForCustomVariable', () => {
  it('should_list_affected_collection_and_environment_variables_with_replaced_values', () => {
    const [warning] = warningsForCustomVariable(
      'token',
      [{ kind: 'collection', collectionId: 'c1' }],
      [payments],
    );

    expect(warning).toMatchObject({ kind: 'overrides-existing' });
    expect(warning.kind === 'overrides-existing' && warning.affected).toHaveLength(3);
  });

  it('should_only_list_the_targeted_environment', () => {
    const [warning] = warningsForCustomVariable(
      'token',
      [{ kind: 'environment', collectionId: 'c1', environmentId: 'qa' }],
      [payments],
    );

    expect(warning.kind === 'overrides-existing' && warning.affected).toEqual([
      {
        collectionName: 'Pagos',
        environmentName: 'qa',
        replacedValue: 'qa-token',
        isSecret: false,
      },
    ]);
  });

  it('should_return_nothing_when_target_collection_has_no_such_key', () => {
    expect(warningsForCustomVariable('nope', [{ kind: 'all' }], [payments])).toEqual([]);
  });
});

describe('findCustomConflict', () => {
  const existing = [
    customVariable('x', '1', [{ kind: 'collection', collectionId: 'c1' }], { id: 'e1' }),
  ];

  it('should_block_same_key_and_same_collection_target', () => {
    const conflict = findCustomConflict(
      { key: 'x', targets: [{ kind: 'collection', collectionId: 'c1' }] },
      existing,
    );

    expect(conflict?.existingId).toBe('e1');
  });

  it('should_allow_same_key_with_different_specificity', () => {
    expect(findCustomConflict({ key: 'x', targets: [{ kind: 'all' }] }, existing)).toBeNull();
  });

  it('should_block_two_all_targets', () => {
    const all = [customVariable('x', '1', [{ kind: 'all' }], { id: 'e2' })];

    expect(findCustomConflict({ key: 'x', targets: [{ kind: 'all' }] }, all)).not.toBeNull();
  });

  it('should_block_same_collection_and_environment_pair', () => {
    const targeted = [
      customVariable('x', '1', [{ kind: 'environment', collectionId: 'c1', environmentId: 'qa' }], {
        id: 'e3',
      }),
    ];

    const conflict = findCustomConflict(
      { key: 'x', targets: [{ kind: 'environment', collectionId: 'c1', environmentId: 'qa' }] },
      targeted,
    );

    expect(conflict?.existingId).toBe('e3');
  });

  it('should_ignore_itself_when_editing', () => {
    expect(
      findCustomConflict(
        { id: 'e1', key: 'x', targets: [{ kind: 'collection', collectionId: 'c1' }] },
        existing,
      ),
    ).toBeNull();
  });
});
