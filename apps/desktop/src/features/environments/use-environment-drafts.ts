import { useState } from 'react';
import { isEnvironmentNameTaken } from '../../core/environments/environment-setup';
import type { Auth } from '../../core/model';
import { normalizeBaseUrl } from '../../core/url/url';
import type { CollectionRecord, EnvironmentRecord } from '../../data/local/records';
import { useStores } from '../../state/stores-context';

export interface EnvironmentDraft {
  name: string;
  baseUrl: string;
  /** `inherit` stands for the stored `null`. */
  auth: Auth;
}

function draftOf(environment: EnvironmentRecord): EnvironmentDraft {
  return {
    name: environment.name,
    baseUrl: environment.baseUrl ?? '',
    auth: environment.auth ?? { type: 'inherit' },
  };
}

function applyDraft(environment: EnvironmentRecord, draft: EnvironmentDraft): EnvironmentRecord {
  return {
    ...environment,
    name: draft.name.trim(),
    baseUrl: normalizeBaseUrl(draft.baseUrl) || null,
    auth: draft.auth.type === 'inherit' ? null : draft.auth,
  };
}

/** A collection is the root of the inheritance chain, so it cannot inherit (SPEC §7). */
function collectionAuthOf(collection: CollectionRecord): Auth {
  return collection.auth.type === 'inherit' ? { type: 'none' } : collection.auth;
}

/**
 * What has been typed in the environments window and not saved yet, kept per environment so
 * switching between them loses nothing.
 */
export function useEnvironmentDrafts(
  collection: CollectionRecord | null,
  environments: EnvironmentRecord[],
) {
  const { data } = useStores();
  const [drafts, setDrafts] = useState<Record<string, EnvironmentDraft>>({});
  const [collectionAuth, setCollectionAuth] = useState<Auth | null>(null);

  const valueOf = (environment: EnvironmentRecord) =>
    drafts[environment.id] ?? draftOf(environment);

  const changed = environments.flatMap((environment) => {
    const next = applyDraft(environment, valueOf(environment));
    const isSame =
      JSON.stringify(next) === JSON.stringify(applyDraft(environment, draftOf(environment)));
    return isSame ? [] : [next];
  });

  const isNameTaken = (environment: EnvironmentRecord) =>
    isEnvironmentNameTaken(
      environments.filter(({ id }) => id !== environment.id).map((other) => valueOf(other).name),
      valueOf(environment).name,
    );
  const isValid = environments.every(
    (environment) => valueOf(environment).name.trim() !== '' && !isNameTaken(environment),
  );

  const save = async () => {
    for (const environment of changed) await data.getState().saveEnvironment(environment);
    if (collection && collectionAuth) {
      await data.getState().saveCollectionAuth(collection.id, collectionAuth);
    }
  };

  return {
    valueOf,
    change: (environmentId: string, draft: EnvironmentDraft) =>
      setDrafts((current) => ({ ...current, [environmentId]: draft })),
    collectionAuth: collectionAuth ?? (collection && collectionAuthOf(collection)),
    changeCollectionAuth: setCollectionAuth,
    isNameTaken,
    isValid,
    save,
  };
}
