export interface CollectionWorkspace {
  openEndpointIds: string[];
  selectedEndpointId: string | null;
}

export interface WorkspaceState {
  openCollectionIds: string[];
  activeCollectionId: string | null;
  collections: Record<string, CollectionWorkspace>;
  /** Remembered active environment per collection; absent means "no environment". */
  activeEnvironmentIds: Record<string, string>;
  /** Collections whose "no environments" hint the user closed. */
  dismissedEnvironmentHints: string[];
  /** Endpoints opened or selected per collection, most recent first. */
  recentEndpointIds: Record<string, string[]>;
}

const MAX_RECENT_ENDPOINTS = 8;

export const EMPTY_WORKSPACE: WorkspaceState = {
  openCollectionIds: [],
  activeCollectionId: null,
  collections: {},
  activeEnvironmentIds: {},
  dismissedEnvironmentHints: [],
  recentEndpointIds: {},
};

const EMPTY_COLLECTION_WORKSPACE: CollectionWorkspace = {
  openEndpointIds: [],
  selectedEndpointId: null,
};

export function getCollectionWorkspace(
  state: WorkspaceState,
  collectionId: string,
): CollectionWorkspace {
  return state.collections[collectionId] ?? EMPTY_COLLECTION_WORKSPACE;
}

/** A collection is never opened twice: if it is already open its tab is just activated (SPEC §3.2). */
export function openCollection(state: WorkspaceState, collectionId: string): WorkspaceState {
  const openCollectionIds = state.openCollectionIds.includes(collectionId)
    ? state.openCollectionIds
    : [...state.openCollectionIds, collectionId];
  return { ...state, openCollectionIds, activeCollectionId: collectionId };
}

export function activateCollection(state: WorkspaceState, collectionId: string): WorkspaceState {
  return state.openCollectionIds.includes(collectionId)
    ? { ...state, activeCollectionId: collectionId }
    : state;
}

/** Shows the home screen without closing anything: the open tabs stay where they are. */
export function showHome(state: WorkspaceState): WorkspaceState {
  return state.activeCollectionId === null ? state : { ...state, activeCollectionId: null };
}

/** Closing the active tab activates its right neighbour, or the left one when it was the last. */
export function closeCollection(state: WorkspaceState, collectionId: string): WorkspaceState {
  const index = state.openCollectionIds.indexOf(collectionId);
  if (index === -1) return state;

  const openCollectionIds = state.openCollectionIds.filter((id) => id !== collectionId);
  const collections = Object.fromEntries(
    Object.entries(state.collections).filter(([id]) => id !== collectionId),
  );
  const activeCollectionId =
    state.activeCollectionId === collectionId
      ? (openCollectionIds[index] ?? openCollectionIds[index - 1] ?? null)
      : state.activeCollectionId;
  const activeEnvironmentIds = Object.fromEntries(
    Object.entries(state.activeEnvironmentIds).filter(([id]) => id !== collectionId),
  );
  return { ...state, openCollectionIds, activeCollectionId, collections, activeEnvironmentIds };
}

export function getActiveEnvironmentId(state: WorkspaceState, collectionId: string): string | null {
  return state.activeEnvironmentIds[collectionId] ?? null;
}

export function setActiveEnvironment(
  state: WorkspaceState,
  collectionId: string,
  environmentId: string | null,
): WorkspaceState {
  if (getActiveEnvironmentId(state, collectionId) === environmentId) return state;
  const remaining = Object.fromEntries(
    Object.entries(state.activeEnvironmentIds).filter(([id]) => id !== collectionId),
  );
  return {
    ...state,
    activeEnvironmentIds:
      environmentId === null ? remaining : { ...remaining, [collectionId]: environmentId },
  };
}

export function isEnvironmentHintDismissed(state: WorkspaceState, collectionId: string): boolean {
  return state.dismissedEnvironmentHints.includes(collectionId);
}

export function dismissEnvironmentHint(
  state: WorkspaceState,
  collectionId: string,
): WorkspaceState {
  if (isEnvironmentHintDismissed(state, collectionId)) return state;
  return {
    ...state,
    dismissedEnvironmentHints: [...state.dismissedEnvironmentHints, collectionId],
  };
}

export function getRecentEndpointIds(state: WorkspaceState, collectionId: string): string[] {
  return state.recentEndpointIds[collectionId] ?? [];
}

function withRecent(
  state: WorkspaceState,
  collectionId: string,
  recentIds: string[],
): WorkspaceState {
  return { ...state, recentEndpointIds: { ...state.recentEndpointIds, [collectionId]: recentIds } };
}

function touchRecent(
  state: WorkspaceState,
  collectionId: string,
  endpointId: string,
): WorkspaceState {
  const others = getRecentEndpointIds(state, collectionId).filter((id) => id !== endpointId);
  return withRecent(state, collectionId, [endpointId, ...others].slice(0, MAX_RECENT_ENDPOINTS));
}

function withCollectionWorkspace(
  state: WorkspaceState,
  collectionId: string,
  next: CollectionWorkspace,
): WorkspaceState {
  return { ...state, collections: { ...state.collections, [collectionId]: next } };
}

export function openEndpoint(
  state: WorkspaceState,
  collectionId: string,
  endpointId: string,
): WorkspaceState {
  const current = getCollectionWorkspace(state, collectionId);
  const openEndpointIds = current.openEndpointIds.includes(endpointId)
    ? current.openEndpointIds
    : [...current.openEndpointIds, endpointId];
  return touchRecent(
    withCollectionWorkspace(state, collectionId, {
      openEndpointIds,
      selectedEndpointId: endpointId,
    }),
    collectionId,
    endpointId,
  );
}

export function selectEndpoint(
  state: WorkspaceState,
  collectionId: string,
  endpointId: string,
): WorkspaceState {
  const current = getCollectionWorkspace(state, collectionId);
  if (!current.openEndpointIds.includes(endpointId)) return state;
  return touchRecent(
    withCollectionWorkspace(state, collectionId, { ...current, selectedEndpointId: endpointId }),
    collectionId,
    endpointId,
  );
}

/** Closing the selected endpoint selects its right neighbour, or the left one when it was the last. */
export function closeEndpoint(
  state: WorkspaceState,
  collectionId: string,
  endpointId: string,
): WorkspaceState {
  const current = getCollectionWorkspace(state, collectionId);
  const index = current.openEndpointIds.indexOf(endpointId);
  if (index === -1) return state;

  const openEndpointIds = current.openEndpointIds.filter((id) => id !== endpointId);
  const selectedEndpointId =
    current.selectedEndpointId === endpointId
      ? (openEndpointIds[index] ?? openEndpointIds[index - 1] ?? null)
      : current.selectedEndpointId;
  return withCollectionWorkspace(state, collectionId, { openEndpointIds, selectedEndpointId });
}

/** Drops ids that no longer exist (deleted or missing collections and endpoints) after a restart. */
/** The open endpoint after (`1`) or before (`-1`) the selected one, wrapping around. */
export function adjacentEndpointId(
  openEndpointIds: readonly string[],
  selectedEndpointId: string | null,
  direction: 1 | -1,
): string | null {
  if (openEndpointIds.length === 0) return null;
  const index = selectedEndpointId === null ? -1 : openEndpointIds.indexOf(selectedEndpointId);
  if (index === -1) return openEndpointIds[direction === 1 ? 0 : openEndpointIds.length - 1];
  const count = openEndpointIds.length;
  return openEndpointIds[(index + direction + count) % count];
}

export function pruneWorkspace(
  state: WorkspaceState,
  existingCollectionIds: ReadonlySet<string>,
): WorkspaceState {
  return state.openCollectionIds
    .filter((id) => !existingCollectionIds.has(id))
    .reduce(closeCollection, state);
}

export function pruneEndpoints(
  state: WorkspaceState,
  collectionId: string,
  existingEndpointIds: ReadonlySet<string>,
): WorkspaceState {
  const closed = getCollectionWorkspace(state, collectionId)
    .openEndpointIds.filter((id) => !existingEndpointIds.has(id))
    .reduce((next, id) => closeEndpoint(next, collectionId, id), state);
  const recent = getRecentEndpointIds(closed, collectionId);
  const stillExisting = recent.filter((id) => existingEndpointIds.has(id));
  return stillExisting.length === recent.length
    ? closed
    : withRecent(closed, collectionId, stillExisting);
}
