import type { DraftRecord, EndpointRecord } from '../data/local/records';
import { nowIso } from '../data/local/sql';

/** Replaces the draft of `endpoint`, or adds it; the revision it was based on is never rewritten. */
export function upsertDraft(
  drafts: DraftRecord[],
  savedEndpoints: EndpointRecord[],
  endpoint: EndpointRecord,
): DraftRecord[] {
  const existing = drafts.find((draft) => draft.endpointId === endpoint.id);
  const saved = savedEndpoints.find((candidate) => candidate.id === endpoint.id);
  const next: DraftRecord = {
    endpointId: endpoint.id,
    collectionId: endpoint.collectionId,
    endpoint,
    baseRev: existing?.baseRev ?? saved?.rev ?? endpoint.rev,
    updatedAt: nowIso(),
  };
  return existing ? drafts.map((draft) => (draft === existing ? next : draft)) : [...drafts, next];
}

/**
 * Drafts read from SQLite may be older than what the user has typed: edits still waiting to be
 * persisted win over what the database returned.
 */
export function overlayUnsavedDrafts(
  readDrafts: DraftRecord[],
  savedEndpoints: EndpointRecord[],
  unsaved: EndpointRecord[],
): DraftRecord[] {
  return unsaved.reduce(
    (drafts, endpoint) => upsertDraft(drafts, savedEndpoints, endpoint),
    readDrafts,
  );
}
