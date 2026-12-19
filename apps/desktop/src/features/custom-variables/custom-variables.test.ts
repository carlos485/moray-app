import { describe, expect, it } from 'vitest';
import { customVariable, variable } from '../../core/variables/test-fixtures';
import type { CollectionScope, CustomTarget } from '../../core/variables/types';
import { checkCustomVariable } from './custom-variable-validation';
import {
  ALL_COLLECTIONS,
  hasTarget,
  isTargetActive,
  targetLabel,
  toggleTarget,
  type TargetCollection,
} from './targets';

const PAGOS_QA: CustomTarget = { kind: 'environment', collectionId: 'c1', environmentId: 'qa' };
const PAGOS: CustomTarget = { kind: 'collection', collectionId: 'c1' };
const COLLECTIONS: TargetCollection[] = [
  { id: 'c1', name: 'Pagos', environments: [{ id: 'qa', name: 'qa' }] },
];

const scope: CollectionScope = {
  id: 'c1',
  name: 'Pagos',
  variables: [variable('host', 'col')],
  environments: [{ id: 'qa', name: 'qa', variables: [variable('host', 'env')] }],
};

describe('targets', () => {
  it('should_add_target_when_it_is_not_selected', () => {
    expect(toggleTarget([], PAGOS)).toEqual([PAGOS]);
  });

  it('should_remove_target_when_it_is_already_selected', () => {
    expect(toggleTarget([PAGOS, PAGOS_QA], PAGOS)).toEqual([PAGOS_QA]);
  });

  it('should_tell_collection_and_environment_targets_apart', () => {
    expect(hasTarget([PAGOS], PAGOS_QA)).toBe(false);
    expect(hasTarget([PAGOS_QA], PAGOS_QA)).toBe(true);
  });

  it('should_mark_target_inactive_when_its_environment_was_deleted', () => {
    const gone: CustomTarget = { ...PAGOS_QA, environmentId: 'prod' };

    expect(isTargetActive(gone, COLLECTIONS)).toBe(false);
    expect(isTargetActive(PAGOS_QA, COLLECTIONS)).toBe(true);
  });

  it('should_mark_target_inactive_when_its_collection_is_gone', () => {
    expect(isTargetActive({ kind: 'collection', collectionId: 'zz' }, COLLECTIONS)).toBe(false);
  });

  it('should_label_targets_with_collection_and_environment_names', () => {
    expect(targetLabel(PAGOS_QA, COLLECTIONS)).toBe('Pagos / qa');
    expect(targetLabel(PAGOS, COLLECTIONS)).toBe('Pagos');
  });
});

describe('checkCustomVariable', () => {
  const base = { id: 'new', key: 'host', targets: [PAGOS], existing: [], scopes: [scope] };

  it('should_reject_invalid_name', () => {
    expect(checkCustomVariable({ ...base, key: '1host' }).nameError).toBe('invalid');
  });

  it('should_require_at_least_one_target', () => {
    expect(checkCustomVariable({ ...base, targets: [] }).nameError).toBe('no-targets');
  });

  it('should_block_when_another_custom_variable_covers_the_same_target', () => {
    const other = customVariable('host', 'x', [PAGOS]);

    const check = checkCustomVariable({ ...base, existing: [other] });

    expect(check.conflictTarget).toEqual(PAGOS);
  });

  it('should_allow_same_name_when_targets_have_different_specificity', () => {
    const other = customVariable('host', 'x', [ALL_COLLECTIONS]);

    expect(checkCustomVariable({ ...base, existing: [other] }).conflictTarget).toBeNull();
  });

  it('should_not_conflict_with_itself_when_editing', () => {
    const own = { ...customVariable('host', 'x', [PAGOS]), id: 'new' };

    expect(checkCustomVariable({ ...base, existing: [own] }).conflictTarget).toBeNull();
  });

  it('should_list_the_variables_it_would_override', () => {
    const check = checkCustomVariable(base);

    expect(check.affected.map((item) => item.environmentName)).toEqual([null, 'qa']);
  });

  it('should_list_only_the_environment_when_the_target_is_that_environment', () => {
    const check = checkCustomVariable({ ...base, targets: [PAGOS_QA] });

    expect(check.affected).toHaveLength(1);
    expect(check.affected[0]).toMatchObject({ environmentName: 'qa', replacedValue: 'env' });
  });
});
