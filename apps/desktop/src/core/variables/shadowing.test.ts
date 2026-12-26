import { describe, expect, it } from 'vitest';
import { collectionOverrides, shadowingOf } from './shadowing';
import { context, customVariable, variable } from './test-fixtures';

describe('shadowingOf', () => {
  const inBoth = context({
    collectionVariables: [variable('a', 'col')],
    environmentVariables: [variable('a', 'env')],
  });

  it('should_say_the_environment_hides_a_collection_variable', () => {
    expect(shadowingOf('a', 'collection', inBoth)).toBe('environment');
    expect(shadowingOf('a', 'environment', inBoth)).toBeNull();
  });

  it('should_say_a_personal_variable_hides_both_levels', () => {
    const withCustom = {
      ...inBoth,
      customVariables: [customVariable('a', 'mine', [{ kind: 'all' }])],
    };

    expect(shadowingOf('a', 'environment', withCustom)).toBe('custom');
    expect(shadowingOf('a', 'collection', withCustom)).toBe('custom');
  });
});

describe('collectionOverrides', () => {
  it('should_name_the_environment_variables_that_replace_a_collection_one', () => {
    const names = collectionOverrides(
      [variable('token', 'env'), variable('own', 'env')],
      [variable('token', 'col'), variable('other', 'col')],
    );

    expect(names).toEqual(['token']);
  });

  it('should_ignore_disabled_variables_on_either_side', () => {
    const names = collectionOverrides(
      [{ ...variable('a', 'env'), enabled: false }, variable('b', 'env')],
      [variable('a', 'col'), { ...variable('b', 'col'), enabled: false }],
    );

    expect(names).toEqual([]);
  });
});
