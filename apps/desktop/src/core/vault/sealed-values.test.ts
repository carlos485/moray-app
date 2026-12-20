import { describe, expect, it } from 'vitest';
import type { Variable, VariableContext } from '../variables/types';
import { collectSealedValues } from './sealed-values';

const variable = (id: string, sealed: Variable['sealed']): Variable => ({
  id,
  key: id,
  value: '',
  enabled: true,
  isSecret: true,
  isProtected: true,
  sealed,
});

const context: VariableContext = {
  collectionId: 'c1',
  activeEnvironmentId: 'e1',
  collectionVariables: [variable('a', { ciphertext: 'ca', nonce: 'na' })],
  environmentVariables: [variable('b', { ciphertext: 'cb', nonce: 'nb' })],
  customVariables: [{ ...variable('c', { ciphertext: 'cc', nonce: 'nc' }), targets: [] }],
};

describe('collectSealedValues', () => {
  it('should_find_sealed_values_in_every_scope', () => {
    expect(collectSealedValues(['a', 'b', 'c'], context).map((entry) => entry.variableId)).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('should_skip_ids_without_a_sealed_value_on_this_computer', () => {
    const withoutValue: VariableContext = {
      ...context,
      collectionVariables: [variable('a', null)],
    };

    expect(collectSealedValues(['a', 'unknown'], withoutValue)).toEqual([]);
  });

  it('should_return_ciphertext_and_nonce_with_the_id', () => {
    expect(collectSealedValues(['a'], context)).toEqual([
      { variableId: 'a', ciphertext: 'ca', nonce: 'na' },
    ]);
  });
});
