import {
  SYNC_TABLES,
  type CollectionAccess,
  type PushResult,
  type Row,
  type RowVersion,
  type ServerChange,
  type SyncTable,
} from '../core/sync/types';
import {
  RemoteError,
  type PullReply,
  type RemoteApi,
  type RowsByTable,
  type VersionsReply,
} from '../data/sync/remote';

type Role = CollectionAccess['role'];

/**
 * In-memory stand-in for the Supabase RPCs, with the same rules: rev check, per-role writes,
 * secret variables carrying no value, tombstones and paging. Other devices are simulated with
 * `serverEdit` / `serverInsert`.
 */
export class FakeSyncServer implements RemoteApi {
  private readonly tables = new Map<SyncTable, Map<string, Row>>(
    SYNC_TABLES.map((table) => [table, new Map()]),
  );
  private readonly roles = new Map<string, Role>();
  private revCounter = 0;
  offline = false;
  /** Applies the next push but loses the reply, as a dropped connection would. */
  loseNextPushReply = false;
  pushCalls: ServerChange[][] = [];

  grant(collectionId: string, role: Role): void {
    this.roles.set(collectionId, role);
  }

  revoke(collectionId: string): void {
    this.roles.delete(collectionId);
  }

  row(table: SyncTable, id: string): Row | undefined {
    return this.tables.get(table)?.get(id);
  }

  serverInsert(table: SyncTable, row: Row): Row {
    const stored = { deleted_at: null, ...row, rev: ++this.revCounter };
    this.tables.get(table)?.set(String(row.id), stored);
    if (table === 'collections' && !this.roles.has(String(row.id)))
      this.roles.set(String(row.id), 'owner');
    return stored;
  }

  serverEdit(table: SyncTable, id: string, patch: Row): Row {
    const existing = this.row(table, id);
    if (!existing) throw new Error(`No ${table} row ${id}`);
    const stored = { ...existing, ...patch, rev: ++this.revCounter };
    this.tables.get(table)?.set(id, stored);
    return stored;
  }

  /** Lowers a row's rev to mimic a transaction that committed after a later rev was read. */
  forceRev(table: SyncTable, id: string, rev: number): void {
    const existing = this.row(table, id);
    if (existing) this.tables.get(table)?.set(id, { ...existing, rev });
  }

  private ensureOnline(): void {
    if (this.offline) throw new RemoteError('offline', 'fetch failed');
  }

  private roleFor(
    table: SyncTable,
    id: string,
    row: Row | undefined,
    data: Row | undefined,
  ): Role | null {
    if (table === 'custom_variables') return 'owner';
    if (table === 'custom_variable_targets') return 'owner';
    // Like the real RLS: a secret needs a variable the user can see.
    if (table === 'user_secret_values') return this.row('variables', id) ? 'owner' : null;
    const collectionId =
      table === 'collections' ? (row?.id ?? data?.id) : (row?.collection_id ?? data?.collection_id);
    return this.roles.get(String(collectionId)) ?? null;
  }

  private apply(change: ServerChange): PushResult {
    const base = { table: change.table, id: change.id };
    const existing = this.row(change.table, change.id);
    const role = this.roleFor(change.table, change.id, existing, change.data);
    if (existing && role === null) return { ...base, status: 'forbidden', detail: 'not visible' };
    if (!existing && change.op === 'delete') return { ...base, status: 'applied' };
    if (!existing && change.table === 'collections') this.roles.set(change.id, 'owner');
    const effectiveRole = this.roleFor(change.table, change.id, existing, change.data);
    if (effectiveRole === null || effectiveRole === 'viewer')
      return { ...base, status: 'forbidden' };
    if (existing && existing.rev !== change.base_rev) {
      return { ...base, status: 'conflict', server_row: existing };
    }
    if (change.data?.is_secret === true && change.data.value !== '') {
      return { ...base, status: 'invalid', detail: 'secret variables cannot carry a value' };
    }
    const deletedAt =
      change.op === 'delete' ? new Date().toISOString() : (change.data?.deleted_at ?? null);
    const stored: Row = {
      ...existing,
      ...change.data,
      id: change.id,
      deleted_at: deletedAt,
      rev: ++this.revCounter,
      updated_at: new Date().toISOString(),
      updated_by: 'device',
    };
    if (change.table === 'user_secret_values') stored.variable_id = change.id;
    this.tables.get(change.table)?.set(change.id, stored);
    return { ...base, status: 'applied', rev: Number(stored.rev) };
  }

  push(changes: ServerChange[]): Promise<PushResult[]> {
    this.ensureOnline();
    this.pushCalls.push(changes);
    const results = changes.map((change) => this.apply(change));
    if (this.loseNextPushReply) {
      this.loseNextPushReply = false;
      return Promise.reject(new RemoteError('offline', 'connection lost'));
    }
    return Promise.resolve(results);
  }

  private visibleRows(table: SyncTable): Row[] {
    return [...(this.tables.get(table)?.values() ?? [])].filter((row) => {
      if (table === 'custom_variables' || table === 'custom_variable_targets') return true;
      return this.roleFor(table, String(row.id), row, undefined) !== null;
    });
  }

  private access(): CollectionAccess[] {
    return [...this.roles.entries()].map(([collection_id, role]) => ({ collection_id, role }));
  }

  pull(sinceRev: number, maxRows: number): Promise<PullReply> {
    this.ensureOnline();
    const candidates = SYNC_TABLES.flatMap((table) =>
      this.visibleRows(table)
        .filter((row) => Number(row.rev) > sinceRev)
        .map((row) => ({ table, row })),
    ).sort((a, b) => Number(a.row.rev) - Number(b.row.rev));
    const page = candidates.slice(0, maxRows);
    const rows: RowsByTable = {};
    for (const { table, row } of page) (rows[table] ??= []).push(row);
    return Promise.resolve({
      rows,
      access: this.access(),
      cutoff_rev: page.length > 0 ? Number(page[page.length - 1].row.rev) : sinceRev,
      has_more: page.length === maxRows,
    });
  }

  listVersions(): Promise<VersionsReply> {
    this.ensureOnline();
    const versions: RowVersion[] = SYNC_TABLES.flatMap((table) =>
      this.visibleRows(table).map((row) => ({ table, id: String(row.id), rev: Number(row.rev) })),
    );
    return Promise.resolve({ versions, access: this.access() });
  }

  fetchRows(requested: Partial<Record<SyncTable, string[]>>): Promise<RowsByTable> {
    this.ensureOnline();
    const fetched: RowsByTable = {};
    for (const [table, ids] of Object.entries(requested) as [SyncTable, string[]][]) {
      fetched[table] = this.visibleRows(table).filter((row) => ids.includes(String(row.id)));
    }
    return Promise.resolve(fetched);
  }
}
