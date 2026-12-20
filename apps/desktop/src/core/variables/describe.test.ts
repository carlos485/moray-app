import { describe, expect, it } from 'vitest';
import { describeVariable } from './describe';
import { context, variable } from './test-fixtures';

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
});
