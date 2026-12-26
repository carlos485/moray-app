import { describe, expect, it } from 'vitest';
import { shadowingOf } from './shadowing';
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
