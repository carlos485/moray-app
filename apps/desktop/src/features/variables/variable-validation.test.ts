import { DEFAULT_ENVIRONMENT_COLOR } from '../../core/collections/collection-color';
import { describe, expect, it } from 'vitest';
import { customVariable, variable } from '../../core/variables/test-fixtures';
import type { EnvironmentRecord, VariableRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import {
  buildCollectionScope,
  checkVariable,
  describeWarning,
  type VariableCheckInput,
} from './variable-validation';

const COLLECTION = { id: 'c1', name: 'Pagos' };

function environment(id: string): EnvironmentRecord {
  return {
    id,
    collectionId: COLLECTION.id,
    name: id,
    baseUrl: null,
    color: DEFAULT_ENVIRONMENT_COLOR,
    auth: null,
    sortOrder: 0,
  };
}

function record(key: string, environmentId: string | null, id = `${key}-${environmentId}`) {
  return {
    ...variable(key, 'v', { id }),
    collectionId: COLLECTION.id,
    environmentId,
  } satisfies VariableRecord;
}

function scopeOf(variables: VariableRecord[]) {
  const content: CollectionContent = {
    folders: [],
    endpoints: [],
    drafts: [],
    environments: [environment('qa'), environment('prod')],
    variables,
  };
  return buildCollectionScope(COLLECTION, content);
}

function input(overrides: Partial<VariableCheckInput> & { variables?: VariableRecord[] }) {
  const { variables = [], ...rest } = overrides;
  return {
    id: 'new',
    key: 'host',
    environmentId: null,
    scope: scopeOf(variables),
    customVariables: [],
    ...rest,
  } satisfies VariableCheckInput;
}

describe('checkVariable', () => {
  it('should_reject_name_when_it_starts_with_a_digit', () => {
    expect(checkVariable(input({ key: '1host' })).nameError).toBe('invalid');
  });

  it('should_reject_name_when_it_repeats_at_the_same_level', () => {
    const check = checkVariable(input({ variables: [record('host', null)] }));

    expect(check.nameError).toBe('duplicate');
  });

  it('should_accept_same_name_when_it_is_the_variable_being_edited', () => {
    const existing = record('host', null);

    const check = checkVariable(input({ id: existing.id, variables: [existing] }));

    expect(check.nameError).toBeNull();
  });

  it('should_accept_same_name_when_it_lives_in_another_environment', () => {
    const check = checkVariable(
      input({ environmentId: 'prod', variables: [record('host', 'qa')] }),
    );

    expect(check.nameError).toBeNull();
  });

  it('should_warn_when_collection_variable_is_overridden_by_environments', () => {
    const check = checkVariable(
      input({ variables: [record('host', 'qa'), record('host', 'prod')] }),
    );

    expect(check.warnings).toEqual([
      { kind: 'overridden-by-environments', environmentNames: ['qa', 'prod'] },
    ]);
  });

  it('should_warn_when_environment_variable_overrides_a_collection_variable', () => {
    const check = checkVariable(input({ environmentId: 'qa', variables: [record('host', null)] }));

    expect(check.warnings).toEqual([
      { kind: 'overrides-collection-variable', environmentName: 'qa' },
    ]);
  });

  it('should_warn_when_a_custom_variable_overrides_it', () => {
    const custom = customVariable('host', 'x', [{ kind: 'collection', collectionId: 'c1' }]);

    const check = checkVariable(input({ customVariables: [custom] }));

    expect(check.warnings).toEqual([{ kind: 'overridden-by-custom' }]);
  });

  it('should_not_report_warnings_when_name_is_invalid', () => {
    const check = checkVariable(input({ key: 'no valid', variables: [record('host', 'qa')] }));

    expect(check.warnings).toEqual([]);
  });
});

describe('describeWarning', () => {
  it('should_name_the_environments_that_override_the_variable', () => {
    const message = describeWarning(
      { kind: 'overridden-by-environments', environmentNames: ['qa', 'prod'] },
      'host',
    );

    expect(message).toBe(es.variables.warnings.overriddenByEnvironments(['qa', 'prod']));
  });
});
