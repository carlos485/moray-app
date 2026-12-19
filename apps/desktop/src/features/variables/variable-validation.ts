import {
  hasDuplicateKey,
  isValidVariableName,
  warningsForCollectionVariable,
  warningsForEnvironmentVariable,
  type VariableWarning,
} from '../../core/variables/collisions';
import type { CollectionScope, CustomVariable } from '../../core/variables/types';
import type { CollectionRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';

export type NameError = 'invalid' | 'duplicate';

export interface VariableCheck {
  nameError: NameError | null;
  warnings: VariableWarning[];
}

export interface VariableCheckInput {
  id: string;
  key: string;
  /** `null` for a collection variable. */
  environmentId: string | null;
  scope: CollectionScope;
  customVariables: CustomVariable[];
}

export function buildCollectionScope(
  collection: Pick<CollectionRecord, 'id' | 'name'>,
  content: CollectionContent,
): CollectionScope {
  return {
    id: collection.id,
    name: collection.name,
    variables: content.variables.filter((variable) => variable.environmentId === null),
    environments: content.environments.map((environment) => ({
      id: environment.id,
      name: environment.name,
      variables: content.variables.filter((variable) => variable.environmentId === environment.id),
    })),
  };
}

function variablesAtLevel(scope: CollectionScope, environmentId: string | null) {
  if (environmentId === null) return scope.variables;
  return (
    scope.environments.find((environment) => environment.id === environmentId)?.variables ?? []
  );
}

function nameErrorFor(input: VariableCheckInput): NameError | null {
  if (!isValidVariableName(input.key)) return 'invalid';
  const level = variablesAtLevel(input.scope, input.environmentId);
  return hasDuplicateKey(level, input.key, input.id) ? 'duplicate' : null;
}

/** Names are validated first; shadowing is only worth reporting once the name is acceptable. */
export function checkVariable(input: VariableCheckInput): VariableCheck {
  const nameError = nameErrorFor(input);
  if (nameError) return { nameError, warnings: [] };

  const warnings =
    input.environmentId === null
      ? warningsForCollectionVariable(input.key, input.scope, input.customVariables)
      : warningsForEnvironmentVariable(
          input.key,
          input.scope,
          input.environmentId,
          input.customVariables,
        );
  return { nameError: null, warnings };
}

export function describeWarning(warning: VariableWarning, key: string): string {
  const messages = es.variables.warnings;
  switch (warning.kind) {
    case 'overridden-by-environments':
      return messages.overriddenByEnvironments(warning.environmentNames);
    case 'overrides-collection-variable':
      return messages.overridesCollectionVariable(key, warning.environmentName);
    case 'overridden-by-custom':
      return messages.overriddenByCustom(key);
    case 'overrides-existing':
      return messages.overridesExisting(warning.affected.length);
  }
}
