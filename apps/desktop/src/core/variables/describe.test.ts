import { describe, expect, it } from 'vitest';
import { describeVariable } from './describe';
import { context, customVariable, variable } from './test-fixtures';

describe('describeVariable', () => {
  it('should_report_value_and_source_when_variable_is_defined', () => {
    const description = describeVariable(
      'host',
      context({ environmentVariables: [variable('host', 'https://qa')] }),
    );

    expect(description).toEqual({
      status: 'resolved',
      name: 'host',
      source: 'environment',
      value: 'https://qa',
      isProtected: false,
      overrides: null,
    });
  });

  it('should_report_missing_when_variable_does_not_exist', () => {
    expect(describeVariable('nope', context())).toEqual({ status: 'missing', name: 'nope' });
  });

  it('should_hide_value_when_variable_is_secret', () => {
    const description = describeVariable(
      'token',
      context({ collectionVariables: [variable('token', 's3cret', { isSecret: true })] }),
    );

    expect(description).toMatchObject({ status: 'resolved', value: null });
  });

  it('should_hide_value_when_variable_is_protected', () => {
    const description = describeVariable(
      'key',
      context({ collectionVariables: [variable('key', 'hidden', { isProtected: true })] }),
    );

    expect(description).toMatchObject({ status: 'resolved', value: null, isProtected: true });
  });

  it('should_not_flag_a_secret_that_is_not_protected', () => {
    const description = describeVariable(
      'token',
      context({ collectionVariables: [variable('token', 's3cret', { isSecret: true })] }),
    );

    expect(description).toMatchObject({ isProtected: false });
  });

  it('should_say_an_environment_variable_hides_the_collection_one_with_the_same_name', () => {
    const description = describeVariable(
      'host',
      context({
        environmentVariables: [variable('host', 'https://qa')],
        collectionVariables: [variable('host', 'https://dev')],
      }),
    );

    expect(description).toMatchObject({ source: 'environment', overrides: 'collection' });
  });

  it('should_name_the_nearest_hidden_level_when_a_custom_variable_overrides_several', () => {
    const description = describeVariable(
      'host',
      context({
        customVariables: [customVariable('host', 'mine', [{ kind: 'all' }])],
        environmentVariables: [variable('host', 'https://qa')],
        collectionVariables: [variable('host', 'https://dev')],
      }),
    );

    expect(description).toMatchObject({ source: 'custom', overrides: 'environment' });
  });

  it('should_ignore_disabled_variables_when_looking_for_what_is_overridden', () => {
    const description = describeVariable(
      'host',
      context({
        environmentVariables: [variable('host', 'https://qa')],
        collectionVariables: [variable('host', 'https://dev', { enabled: false })],
      }),
    );

    expect(description).toMatchObject({ overrides: null });
  });
});
