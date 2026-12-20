import type { Migration } from '../migrator';

/** `sync_state` key that silences the outbox triggers while server data is applied locally. */
export const APPLYING_REMOTE_KEY = 'applying_remote';

export interface SyncedTable {
  name: string;
  /** Columns sent to the server; JSON columns are stored as text locally and nested in the payload. */
  columns: string[];
  jsonColumns?: string[];
}

/** In push order: a table appears after the tables it references. */
export const SYNCED_TABLES: SyncedTable[] = [
  {
    name: 'collections',
    columns: ['id', 'name', 'description', 'auth', 'deleted_at'],
    jsonColumns: ['auth'],
  },
  {
    name: 'folders',
    columns: ['id', 'collection_id', 'parent_id', 'name', 'sort_order', 'deleted_at'],
  },
  {
    name: 'environments',
    columns: ['id', 'collection_id', 'name', 'base_url', 'auth', 'sort_order', 'deleted_at'],
    jsonColumns: ['auth'],
  },
  {
    name: 'endpoints',
    columns: [
      'id',
      'collection_id',
      'folder_id',
      'name',
      'method',
      'url',
      'params',
      'headers',
      'body',
      'auth',
      'pre_script',
      'post_script',
      'sort_order',
      'deleted_at',
    ],
    jsonColumns: ['params', 'headers', 'body', 'auth'],
  },
  {
    name: 'variables',
    columns: [
      'id',
      'collection_id',
      'environment_id',
      'key',
      'value',
      'is_secret',
      'is_protected',
      'enabled',
      'deleted_at',
    ],
  },
  {
    name: 'custom_variables',
    columns: ['id', 'key', 'value', 'is_secret', 'is_protected', 'enabled', 'deleted_at'],
  },
  {
    name: 'custom_variable_targets',
    columns: ['id', 'custom_variable_id', 'kind', 'collection_id', 'environment_id', 'deleted_at'],
  },
];

function payloadExpression(table: SyncedTable, row: string): string {
  const pairs = table.columns.map((column) => {
    const value = table.jsonColumns?.includes(column)
      ? `json(${row}.${column})`
      : `${row}.${column}`;
    return `'${column}', ${value}`;
  });
  return `json_object(${pairs.join(', ')})`;
}

/**
 * Every local write to a synced table lands in the outbox inside the same transaction, by
 * construction. Repeated edits of one row collapse into a single entry that keeps the rev it
 * was first based on and moves to the end of the queue, so parents stay ahead of their children.
 */
export function outboxTrigger(table: SyncedTable, event: 'INSERT' | 'UPDATE'): string {
  return `CREATE TRIGGER ${table.name}_outbox_${event.toLowerCase()} AFTER ${event} ON ${table.name}
    WHEN (SELECT value FROM sync_state WHERE key = '${APPLYING_REMOTE_KEY}') IS NOT '1'
    BEGIN
      INSERT INTO outbox (table_name, row_id, op, payload, base_rev, created_at)
      VALUES (
        '${table.name}',
        NEW.id,
        CASE WHEN NEW.deleted_at IS NULL THEN 'upsert' ELSE 'delete' END,
        ${payloadExpression(table, 'NEW')},
        COALESCE(
          (SELECT MIN(base_rev) FROM outbox WHERE table_name = '${table.name}' AND row_id = NEW.id),
          NEW.rev
        ),
        NEW.updated_at
      );
      DELETE FROM outbox
        WHERE table_name = '${table.name}' AND row_id = NEW.id AND id < (SELECT MAX(id) FROM outbox);
    END`;
}

const ENQUEUE_COLUMNS =
  'INSERT INTO outbox (table_name, row_id, op, payload, base_rev, created_at)';

/** Rows created before sync existed were never pushed: queue them once. */
function enqueueExisting(table: SyncedTable): string {
  const select = `SELECT '${table.name}', t.id, 'upsert', ${payloadExpression(table, 't')}, t.rev, t.updated_at`;
  if (table.name === 'folders') {
    // Parents first, because the server checks that a folder's parent exists.
    return `WITH RECURSIVE tree (id, depth) AS (
        SELECT id, 0 FROM folders WHERE parent_id IS NULL AND deleted_at IS NULL
        UNION ALL
        SELECT child.id, tree.depth + 1 FROM folders child JOIN tree ON child.parent_id = tree.id
          WHERE child.deleted_at IS NULL
      )
      ${ENQUEUE_COLUMNS}
      ${select} FROM folders t JOIN tree ON tree.id = t.id ORDER BY tree.depth, t.rowid`;
  }
  return `${ENQUEUE_COLUMNS} ${select} FROM ${table.name} t WHERE t.deleted_at IS NULL ORDER BY t.rowid`;
}

export const syncMigration: Migration = {
  version: 2,
  name: 'sync',
  statements: [
    `CREATE TABLE outbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      row_id TEXT NOT NULL,
      op TEXT NOT NULL CHECK (op IN ('upsert', 'delete')),
      payload TEXT NOT NULL,
      base_rev INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT,
      retry_at TEXT
    )`,
    'CREATE INDEX outbox_by_row ON outbox (table_name, row_id)',
    `CREATE TABLE sync_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
    `CREATE TABLE conflict_log (
      id TEXT PRIMARY KEY,
      table_name TEXT NOT NULL,
      row_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      resolution_needed INTEGER NOT NULL DEFAULT 0,
      local_payload TEXT NOT NULL,
      server_payload TEXT,
      created_at TEXT NOT NULL,
      resolved_at TEXT
    )`,
    'CREATE INDEX conflict_log_by_row ON conflict_log (table_name, row_id)',
    ...SYNCED_TABLES.map(enqueueExisting),
    ...SYNCED_TABLES.flatMap((table) => [
      outboxTrigger(table, 'INSERT'),
      outboxTrigger(table, 'UPDATE'),
    ]),
  ],
};
