import { resolveVariable } from './resolve';
import type { VariableContext } from './types';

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
