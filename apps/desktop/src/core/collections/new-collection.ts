import type { ImportedCollection, ImportedVariable } from '../importers/types';
import { isValidVariableName } from '../variables/collisions';
import type { SealedValue } from '../vault/types';
import { DEFAULT_COLLECTION_COLOR, type CollectionColor } from './collection-color';

export interface EnvironmentDraft {
  id: string;
  name: string;
  /** Only the environments that are checked are created. */
  enabled: boolean;
  baseUrl: string;
}

/** How much protection a starting variable gets (SPEC §5.5 and §5.6). */
export enum VariableKind {
  Normal = 'normal',
  Secret = 'secret',
  Protected = 'protected',
}

export interface VariableDraft {
  id: string;
  key: string;
  value: string;
  kind: VariableKind;
}

export interface NewCollectionDraft {
  name: string;
  description: string;
  color: CollectionColor;
  environments: EnvironmentDraft[];
  variables: VariableDraft[];
  createFirstEndpoint: boolean;
}

export type NewCollectionProblem =
  | 'name-required'
  | 'environment-name-required'
  | 'environment-name-duplicated'
  | 'variable-name-required'
  | 'variable-name-invalid'
  | 'variable-name-duplicated';

/** Suggested environments; only the first one starts checked. */
const SUGGESTED_ENVIRONMENTS = ['local', 'qa', 'prod'];

export function createEnvironmentDraft(id: string, name = '', enabled = true): EnvironmentDraft {
  return { id, name, enabled, baseUrl: '' };
}

export function createVariableDraft(id: string): VariableDraft {
  return { id, key: '', value: '', kind: VariableKind.Normal };
}

export function createNewCollectionDraft(newId: () => string): NewCollectionDraft {
  return {
    name: '',
    description: '',
    color: DEFAULT_COLLECTION_COLOR,
    environments: SUGGESTED_ENVIRONMENTS.map((name, index) =>
      createEnvironmentDraft(newId(), name, index === 0),
    ),
    variables: [],
    createFirstEndpoint: true,
  };
}

function enabledEnvironments(draft: NewCollectionDraft): EnvironmentDraft[] {
  return draft.environments.filter((environment) => environment.enabled);
}

/** A row left completely blank is just an unused line of the form. */
function filledVariables(draft: NewCollectionDraft): VariableDraft[] {
  return draft.variables.filter((variable) => variable.key.trim() !== '' || variable.value !== '');
}

function validateVariables(draft: NewCollectionDraft): NewCollectionProblem | null {
  const keys = filledVariables(draft).map((variable) => variable.key.trim());
  if (keys.some((key) => key === '')) return 'variable-name-required';
  if (!keys.every(isValidVariableName)) return 'variable-name-invalid';
  return new Set(keys).size === keys.length ? null : 'variable-name-duplicated';
}

export function validateNewCollection(draft: NewCollectionDraft): NewCollectionProblem | null {
  if (draft.name.trim() === '') return 'name-required';
  const names = enabledEnvironments(draft).map((environment) => environment.name.trim());
  if (names.some((name) => name === '')) return 'environment-name-required';
  const lowered = names.map((name) => name.toLowerCase());
  if (new Set(lowered).size !== lowered.length) return 'environment-name-duplicated';
  return validateVariables(draft);
}

/** Protected values with something to encrypt: the form seals them before the collection is written. */
export function protectedValuesToSeal(draft: NewCollectionDraft): VariableDraft[] {
  return filledVariables(draft).filter(
    (variable) => variable.kind === VariableKind.Protected && variable.value !== '',
  );
}

function toImportedVariable(
  variable: VariableDraft,
  sealedById: Readonly<Record<string, SealedValue>>,
): ImportedVariable {
  const key = variable.key.trim();
  if (variable.kind !== VariableKind.Protected) {
    return {
      key,
      value: variable.value,
      isSecret: variable.kind === VariableKind.Secret,
      enabled: true,
    };
  }
  return {
    id: variable.id,
    key,
    value: '',
    isSecret: true,
    isProtected: true,
    sealed: sealedById[variable.id] ?? null,
    enabled: true,
  };
}

/** The collection to write: the same shape an import produces, so both share one writer. */
export function toImportedCollection(
  draft: NewCollectionDraft,
  sealedById: Readonly<Record<string, SealedValue>> = {},
): ImportedCollection {
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    color: draft.color,
    auth: { type: 'none' },
    endpoints: [],
    folders: [],
    variables: filledVariables(draft).map((variable) => toImportedVariable(variable, sealedById)),
    environments: enabledEnvironments(draft).map((environment) => ({
      name: environment.name.trim(),
      baseUrl: environment.baseUrl.trim() === '' ? null : environment.baseUrl.trim(),
      variables: [],
    })),
  };
}
