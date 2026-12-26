import { describe, expect, it } from 'vitest';
import { definedVariableNames, previewWith } from './missing';
import { context, variable } from './test-fixtures';

describe('definedVariableNames', () => {
  it('should_list_each_enabled_name_once', () => {
    const variables = context({
      collectionVariables: [variable('b', '1'), variable('off', '1', { enabled: false })],
      environmentVariables: [variable('b', '2'), variable('a', '3')],
    });

    expect(definedVariableNames(variables)).toEqual(['a', 'b']);
  });
});

describe('previewWith', () => {
  const variables = context({
    collectionVariables: [variable('token', 's3cret', { isSecret: true })],
  });

  it('should_fill_the_new_value_and_keep_other_secrets_masked', () => {
    expect(previewWith('{{ host }}/x?t={{token}}', 'host', 'https://api', false, variables)).toBe(
      'https://api/x?t=••••',
    );
  });

  it('should_mask_the_new_value_when_it_is_hidden', () => {
    expect(previewWith('/{{key}}', 'key', 'abc', true, variables)).toBe('/••••');
  });
});
