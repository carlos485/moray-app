import type { CollectionColor } from '../core/collections/collection-color';
import {
  InitialVariables,
  copyEnvironmentVariables,
  planRebase,
} from '../core/environments/environment-setup';
import { normalizeBaseUrl } from '../core/url/url';
import type { EnvironmentSetup } from '../data/local/repositories/environment-setup';
import type { CollectionContent } from './collection-data-store';

export interface NewEnvironmentInput {
  name: string;
  color: CollectionColor;
  baseUrl: string;
  /** Environment whose variables are copied, per `initialVariables`. */
  copyFromId: string | null;
  initialVariables: InitialVariables;
  /** Endpoints whose URL starts with the base URL keep only their path. */
  rebaseEndpoints: boolean;
}

/** Everything the new environment writes, ready for a single transaction. */
export function buildEnvironmentSetup(
  collectionId: string,
  content: CollectionContent,
  input: NewEnvironmentInput,
  createId: () => string,
): EnvironmentSetup {
  const environmentId = createId();
  const baseUrl = normalizeBaseUrl(input.baseUrl);
  const copied = copyEnvironmentVariables(
    content.variables.filter((variable) => variable.environmentId === input.copyFromId),
    input.copyFromId === null ? InitialVariables.Empty : input.initialVariables,
    createId,
  );
  const urlUpdates =
    input.rebaseEndpoints && baseUrl !== '' ? planRebase(content.endpoints, baseUrl).updates : [];

  return {
    environment: {
      id: environmentId,
      collectionId,
      name: input.name.trim(),
      baseUrl: baseUrl === '' ? null : baseUrl,
      color: input.color,
      auth: null,
      sortOrder: content.environments.length,
    },
    variables: copied.map((variable) => ({ ...variable, environmentId })),
    urlUpdates,
  };
}
