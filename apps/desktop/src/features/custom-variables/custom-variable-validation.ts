import {
  findCustomConflict,
  isValidVariableName,
  warningsForCustomVariable,
  type AffectedVariable,
} from '../../core/variables/collisions';
import type { CollectionScope, CustomTarget, CustomVariable } from '../../core/variables/types';

export type CustomNameError = 'invalid' | 'no-targets';

export interface CustomVariableCheck {
  nameError: CustomNameError | null;
  /** Blocks saving: another personal variable already covers the same target (SPEC §5.3). */
  conflictTarget: CustomTarget | null;
  /** Existing variables this one would override; informative, never blocking. */
  affected: AffectedVariable[];
}

export interface CustomVariableCheckInput {
  id: string;
  key: string;
  targets: CustomTarget[];
  existing: CustomVariable[];
  scopes: CollectionScope[];
}

export function checkCustomVariable(input: CustomVariableCheckInput): CustomVariableCheck {
  const none: CustomVariableCheck = { nameError: null, conflictTarget: null, affected: [] };
  if (!isValidVariableName(input.key)) return { ...none, nameError: 'invalid' };
  if (input.targets.length === 0) return { ...none, nameError: 'no-targets' };

  const conflict = findCustomConflict(
    { id: input.id, key: input.key, targets: input.targets },
    input.existing,
  );
  if (conflict) return { ...none, conflictTarget: conflict.target };

  const warnings = warningsForCustomVariable(input.key, input.targets, input.scopes);
  const affected = warnings.flatMap((warning) =>
    warning.kind === 'overrides-existing' ? warning.affected : [],
  );
  return { ...none, affected };
}
