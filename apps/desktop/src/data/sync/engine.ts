import { createStore, type StoreApi } from 'zustand/vanilla';
import { planReconciliation } from '../../core/sync/reconcile';
import { orderForPush } from '../../core/sync/push-order';
import { interpretResult } from '../../core/sync/push-outcome';
import { toServerChange } from '../../core/sync/push-payload';
import type { PendingChange, PushResult, SyncTable } from '../../core/sync/types';
import type { SqlDatabase } from '../local/database';
import {
  dismissConflict,
  listConflicts,
  purgeOldConflicts,
  resolveKeepMine,
  resolveSaveAsCopy,
  resolveUseServer,
  type ConflictRecord,
} from './conflicts';
import {
  applyPullPage,
  applyPushOutcomes,
  applyReconciliation,
  countOpenConflicts,
  countPendingChanges,
  earliestRetryAt,
  getLastRev,
  listDueChanges,
  localVersions,
  pendingKeys,
  revertRows,
  type PushOutcome,
} from './local-store';
import { RemoteError, type RemoteApi, type RowsByTable } from './remote';

const PUSH_DEBOUNCE_MS = 1_000;
const PULL_INTERVAL_MS = 60_000;
const RETRY_SLACK_MS = 50;
const PUSH_BATCH_SIZE = 100;
const PULL_PAGE_SIZE = 500;
const MAX_PUSH_PASSES = 5;
const FETCH_CHUNK_SIZE = 200;

export interface NetworkMonitor {
  isOnline: () => boolean;
  /** Called when the device goes online or offline. Returns the unsubscribe. */
  subscribe: (listener: (online: boolean) => void) => () => void;
}

export type SyncFailure = 'unauthorized' | 'server';

export interface SyncState {
  online: boolean;
  syncing: boolean;
  pendingCount: number;
  conflictCount: number;
  lastError: SyncFailure | null;
  lastSyncedAt: string | null;
  /** Grows whenever server data changed local rows, so open screens know to reload. */
  dataVersion: number;
}

export type ConflictResolution =
  { kind: 'keep-mine' } | { kind: 'use-server' } | { kind: 'save-as-copy'; copyName: string };

export interface SyncEngine {
  state: StoreApi<SyncState>;
  /** Starts the periodic pull, the connectivity listener and a first full cycle. */
  start: () => void;
  stop: () => void;
  /** Push, then pull. Calls made while a cycle runs are folded into one extra cycle. */
  syncNow: () => Promise<void>;
  /** A local write happened: refresh the pending count and push after a short debounce. */
  notifyLocalWrite: () => void;
  listConflicts: () => Promise<ConflictRecord[]>;
  resolveConflict: (id: string, resolution: ConflictResolution) => Promise<void>;
  /** Hides a notice about something that already happened (server won, change rejected). */
  dismissNotice: (id: string) => Promise<void>;
}

export interface SyncEngineDependencies {
  database: SqlDatabase;
  remote: RemoteApi;
  network: NetworkMonitor;
  now?: () => Date;
}

function chunk<Item>(items: Item[], size: number): Item[][] {
  const chunks: Item[][] = [];
  for (let start = 0; start < items.length; start += size)
    chunks.push(items.slice(start, start + size));
  return chunks;
}

function resultFor(results: PushResult[], change: PendingChange): PushResult | undefined {
  return results.find((result) => result.table === change.table && result.id === change.rowId);
}

export function createSyncEngine(dependencies: SyncEngineDependencies): SyncEngine {
  const { database, remote, network, now = () => new Date() } = dependencies;
  const state = createStore<SyncState>(() => ({
    online: network.isOnline(),
    syncing: false,
    pendingCount: 0,
    conflictCount: 0,
    lastError: null,
    lastSyncedAt: null,
    dataVersion: 0,
  }));

  let running: Promise<void> | null = null;
  let rerunRequested = false;
  let reconciled = false;
  let stopped = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let pullTimer: ReturnType<typeof setInterval> | null = null;
  let unsubscribeNetwork: (() => void) | null = null;

  const markDataChanged = () =>
    state.setState((current) => ({ dataVersion: current.dataVersion + 1 }));

  const refreshCounts = async () => {
    state.setState({
      pendingCount: await countPendingChanges(database),
      conflictCount: await countOpenConflicts(database),
    });
  };

  async function revertForbidden(outcomes: PushOutcome[]) {
    const rejected = outcomes
      .filter(({ action }) => action.kind === 'forbidden')
      .map((o) => o.change);
    if (rejected.length === 0) return;
    const requested: Partial<Record<SyncTable, string[]>> = {};
    for (const change of rejected) (requested[change.table] ??= []).push(change.rowId);
    await revertRows(database, rejected, await remote.fetchRows(requested));
  }

  /** Returns how many changes the server applied, so the caller knows whether to go on. */
  async function pushPass(): Promise<number> {
    const due = await listDueChanges(database, now(), PUSH_BATCH_SIZE);
    if (due.length === 0) return 0;
    const ordered = orderForPush(due);
    const results = await remote.push(ordered.map(toServerChange));
    const outcomes = ordered.map((change) => ({
      change,
      action: interpretResult(change, resultFor(results, change)),
    }));
    await applyPushOutcomes(database, outcomes, now());
    await revertForbidden(outcomes);
    if (
      outcomes.some(({ action }) => action.kind === 'server-wins' || action.kind === 'forbidden')
    ) {
      markDataChanged();
    }
    return outcomes.filter(({ action }) => action.kind === 'applied').length;
  }

  async function pushPending() {
    for (let pass = 0; pass < MAX_PUSH_PASSES; pass += 1) {
      if ((await pushPass()) === 0) return;
    }
  }

  async function pullAll() {
    let page;
    do {
      page = await remote.pull(await getLastRev(database), PULL_PAGE_SIZE);
      const changed = await applyPullPage(database, {
        rows: page.rows,
        access: page.access,
        cutoffRev: page.cutoff_rev,
      });
      if (changed > 0) markDataChanged();
    } while (page.has_more);
  }

  async function reconcile() {
    const server = await remote.listVersions();
    const plan = planReconciliation(
      server.versions,
      await localVersions(database),
      await pendingKeys(database),
    );
    const fetched: RowsByTable = {};
    for (const [table, ids] of Object.entries(plan.toFetch) as [SyncTable, string[]][]) {
      for (const idsChunk of chunk(ids, FETCH_CHUNK_SIZE)) {
        const rows = await remote.fetchRows({ [table]: idsChunk });
        fetched[table] = [...(fetched[table] ?? []), ...(rows[table] ?? [])];
      }
    }
    if ((await applyReconciliation(database, fetched, plan.toRemove)) > 0) markDataChanged();
    reconciled = true;
  }

  function recordFailure(error: unknown) {
    if (error instanceof RemoteError && error.kind === 'offline') {
      state.setState({ online: false });
    } else if (error instanceof RemoteError) {
      state.setState({ lastError: error.kind === 'unauthorized' ? 'unauthorized' : 'server' });
    } else {
      console.error('Sync failed', error);
      state.setState({ lastError: 'server' });
    }
  }

  async function scheduleRetry() {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
    const retryAt = await earliestRetryAt(database);
    if (stopped || retryAt === null) return;
    const delay = Math.max(0, new Date(retryAt).getTime() - now().getTime()) + RETRY_SLACK_MS;
    retryTimer = setTimeout(() => void syncNow(), delay);
  }

  async function runCycle() {
    if (!network.isOnline()) {
      state.setState({ online: false });
      await refreshCounts();
      return;
    }
    state.setState({ syncing: true });
    try {
      await pushPending();
      await pullAll();
      if (!reconciled) await reconcile();
      state.setState({ online: true, lastError: null, lastSyncedAt: now().toISOString() });
    } catch (error) {
      recordFailure(error);
    } finally {
      state.setState({ syncing: false });
      await refreshCounts();
      await scheduleRetry();
    }
  }

  function syncNow(): Promise<void> {
    if (running) {
      rerunRequested = true;
      return running;
    }
    running = (async () => {
      do {
        rerunRequested = false;
        await runCycle();
      } while (rerunRequested && !stopped);
    })().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    state,
    syncNow,
    start() {
      stopped = false;
      void purgeOldConflicts(database, now()).catch((error: unknown) =>
        console.error('Could not purge old conflicts', error),
      );
      unsubscribeNetwork = network.subscribe((online) => {
        state.setState({ online });
        if (online) void syncNow();
      });
      pullTimer = setInterval(() => void syncNow(), PULL_INTERVAL_MS);
      void syncNow();
    },
    stop() {
      stopped = true;
      for (const timer of [debounceTimer, retryTimer]) if (timer) clearTimeout(timer);
      if (pullTimer) clearInterval(pullTimer);
      unsubscribeNetwork?.();
      debounceTimer = retryTimer = pullTimer = unsubscribeNetwork = null;
    },
    listConflicts: () => listConflicts(database),
    async resolveConflict(id, resolution) {
      if (resolution.kind === 'keep-mine') await resolveKeepMine(database, id);
      else if (resolution.kind === 'use-server') await resolveUseServer(database, id);
      else await resolveSaveAsCopy(database, id, resolution.copyName);
      markDataChanged();
      await refreshCounts();
      void syncNow();
    },
    async dismissNotice(id) {
      await dismissConflict(database, id);
      await refreshCounts();
    },
    notifyLocalWrite() {
      if (stopped) return;
      void refreshCounts();
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => void syncNow(), PUSH_DEBOUNCE_MS);
    },
  };
}
