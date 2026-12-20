import type { VariableContext } from '../variables/types';
import type { SealedValue } from './types';

export interface ProtectedValueEntry extends SealedValue {
  variableId: string;
}

/** The sealed values, from every scope the request may draw on, for the given variable ids. */
export function collectSealedValues(
  ids: readonly string[],
  context: VariableContext,
): ProtectedValueEntry[] {
  const candidates = [
    ...context.customVariables,
    ...context.environmentVariables,
    ...context.collectionVariables,
  ];
  return ids.flatMap((id) => {
    const sealed = candidates.find((variable) => variable.id === id)?.sealed;
    return sealed ? [{ variableId: id, ...sealed }] : [];
  });
}
