import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpMethod } from '../core/model';
import { listDrafts } from '../data/local/repositories/drafts';
import type { EndpointRecord } from '../data/local/records';
import { createMigratedDatabase } from '../test/memory-database';
import { createCollection } from '../data/local/repositories/collections';
import { createDraftWriter, DRAFT_WRITE_DELAY_MS } from './draft-writer';

const COLLECTION_ID = 'c1';

function endpoint(url: string): EndpointRecord {
  return {
    id: 'e1',
    collectionId: COLLECTION_ID,
    folderId: null,
    name: 'Users',
    method: HttpMethod.Get,
    url,
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    sortOrder: 0,
    rev: 0,
  };
}

async function createDatabase() {
  const database = await createMigratedDatabase();
  await createCollection(database, { id: COLLECTION_ID, name: 'Pagos' });
  return database;
}

describe('draft writer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should_persist_only_last_version_when_edits_arrive_within_the_delay', async () => {
    const database = await createDatabase();
    const writer = createDraftWriter(database);

    writer.schedule(endpoint('/a'));
    writer.schedule(endpoint('/ab'));
    await vi.advanceTimersByTimeAsync(DRAFT_WRITE_DELAY_MS);

    const drafts = await listDrafts(database, COLLECTION_ID);
    expect(drafts.map((draft) => draft.endpoint.url)).toEqual(['/ab']);
  });

  it('should_not_persist_before_the_delay_has_elapsed', async () => {
    const database = await createDatabase();
    const writer = createDraftWriter(database);

    writer.schedule(endpoint('/a'));
    await vi.advanceTimersByTimeAsync(DRAFT_WRITE_DELAY_MS - 1);

    expect(await listDrafts(database, COLLECTION_ID)).toEqual([]);
  });

  it('should_persist_pending_writes_immediately_when_flushed', async () => {
    const database = await createDatabase();
    const writer = createDraftWriter(database);
    writer.schedule(endpoint('/a'));

    await writer.flush();

    expect(await listDrafts(database, COLLECTION_ID)).toHaveLength(1);
  });

  it('should_skip_the_write_when_it_was_cancelled', async () => {
    const database = await createDatabase();
    const writer = createDraftWriter(database);
    writer.schedule(endpoint('/a'));

    writer.cancel('e1');
    await vi.advanceTimersByTimeAsync(DRAFT_WRITE_DELAY_MS);

    expect(await listDrafts(database, COLLECTION_ID)).toEqual([]);
  });
});
