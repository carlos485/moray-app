import { resolveVariable } from '../variables/resolve';
import type { VariableContext } from '../variables/types';
import type { VariableSnapshot } from './types';

/**
 * What a script may know about variables: the effective value of every defined name, and for
 * protected ones only that they exist. Their value is never copied (SPEC §5.6).
 */
export function snapshotVariables(context: VariableContext): VariableSnapshot {
  const names = new Set(
    [...context.customVariables, ...context.environmentVariables, ...context.collectionVariables]
      .filter((variable) => variable.enabled)
      .map((variable) => variable.key),
  );
  const snapshot: VariableSnapshot = {};
  for (const name of names) {
    const resolved = resolveVariable(name, context);
    if (!resolved) continue;
    snapshot[name] = {
      value: resolved.isProtected ? '' : resolved.value,
      isProtected: resolved.isProtected,
    };
  }
  return snapshot;
}
