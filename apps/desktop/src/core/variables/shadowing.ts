import { resolveVariable } from './resolve';
import type { Variable, VariableContext } from './types';

/** The level that wins over a variable, so the list can say why its value is not the one used. */
export type Shadowing = 'custom' | 'environment';

export function shadowingOf(
  key: string,
  level: 'collection' | 'environment',
  context: VariableContext,
): Shadowing | null {
  const source = resolveVariable(key, context)?.source;
  if (source === 'custom') return 'custom';
  return level === 'collection' && source === 'environment' ? 'environment' : null;
}

/** The environment variables that replace one of the collection while their environment is active. */
export function collectionOverrides(
  environmentVariables: Variable[],
  collectionVariables: Variable[],
): string[] {
  const enabled = new Set(
    collectionVariables.filter((variable) => variable.enabled).map((variable) => variable.key),
  );
  return environmentVariables
    .filter((variable) => variable.enabled && enabled.has(variable.key))
    .map((variable) => variable.key);
}
