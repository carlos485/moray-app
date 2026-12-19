import type { CustomVariable, Variable, VariableContext } from './types';

export function variable(key: string, value: string, overrides: Partial<Variable> = {}): Variable {
  return {
    id: `id-${key}-${value}`,
    key,
    value,
    enabled: true,
    isSecret: false,
    isProtected: false,
    ...overrides,
  };
}

export function customVariable(
  key: string,
  value: string,
  targets: CustomVariable['targets'],
  overrides: Partial<Variable> = {},
): CustomVariable {
  return { ...variable(key, value, overrides), targets };
}

export function context(overrides: Partial<VariableContext> = {}): VariableContext {
  return {
    collectionId: 'c1',
    activeEnvironmentId: 'qa',
    collectionVariables: [],
    environmentVariables: [],
    customVariables: [],
    ...overrides,
  };
}
