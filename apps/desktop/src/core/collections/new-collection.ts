import type { ImportedCollection } from '../importers/types';
import { DEFAULT_COLLECTION_COLOR, type CollectionColor } from './collection-color';

export interface EnvironmentDraft {
  id: string;
  name: string;
  /** Only the environments that are checked are created. */
  enabled: boolean;
  baseUrl: string;
}

export interface NewCollectionDraft {
  name: string;
  description: string;
  color: CollectionColor;
  environments: EnvironmentDraft[];
  createFirstEndpoint: boolean;
}

export type NewCollectionProblem =
  'name-required' | 'environment-name-required' | 'environment-name-duplicated';

/** Suggested environments; only the first one starts checked. */
const SUGGESTED_ENVIRONMENTS = ['local', 'qa', 'prod'];

export function createEnvironmentDraft(id: string, name = '', enabled = true): EnvironmentDraft {
  return { id, name, enabled, baseUrl: '' };
}

export function createNewCollectionDraft(newId: () => string): NewCollectionDraft {
  return {
    name: '',
    description: '',
    color: DEFAULT_COLLECTION_COLOR,
    environments: SUGGESTED_ENVIRONMENTS.map((name, index) =>
      createEnvironmentDraft(newId(), name, index === 0),
    ),
    createFirstEndpoint: true,
  };
}

function enabledEnvironments(draft: NewCollectionDraft): EnvironmentDraft[] {
  return draft.environments.filter((environment) => environment.enabled);
}

export function validateNewCollection(draft: NewCollectionDraft): NewCollectionProblem | null {
  if (draft.name.trim() === '') return 'name-required';
  const names = enabledEnvironments(draft).map((environment) => environment.name.trim());
  if (names.some((name) => name === '')) return 'environment-name-required';
  const lowered = names.map((name) => name.toLowerCase());
  return new Set(lowered).size === lowered.length ? null : 'environment-name-duplicated';
}

/** The collection to write: the same shape an import produces, so both share one writer. */
export function toImportedCollection(draft: NewCollectionDraft): ImportedCollection {
  return {
    name: draft.name.trim(),
    description: draft.description.trim(),
    color: draft.color,
    auth: { type: 'none' },
    endpoints: [],
    folders: [],
    variables: [],
    environments: enabledEnvironments(draft).map((environment) => ({
      name: environment.name.trim(),
      baseUrl: environment.baseUrl.trim() === '' ? null : environment.baseUrl.trim(),
      variables: [],
    })),
  };
}
