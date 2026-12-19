import type { Migration } from '../migrator';

const SYNC_COLUMNS = `
  rev INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  deleted_at TEXT`;

export const initialMigration: Migration = {
  version: 1,
  name: 'initial',
  statements: [
    `CREATE TABLE collections (
      id TEXT PRIMARY KEY,
      owner_id TEXT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      auth TEXT NOT NULL,
      ${SYNC_COLUMNS}
    )`,
    `CREATE TABLE folders (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      parent_id TEXT,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      ${SYNC_COLUMNS}
    )`,
    `CREATE TABLE endpoints (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      folder_id TEXT,
      name TEXT NOT NULL,
      method TEXT NOT NULL,
      url TEXT NOT NULL,
      params TEXT NOT NULL,
      headers TEXT NOT NULL,
      body TEXT NOT NULL,
      auth TEXT NOT NULL,
      pre_script TEXT NOT NULL DEFAULT '',
      post_script TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      ${SYNC_COLUMNS}
    )`,
    `CREATE TABLE environments (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      name TEXT NOT NULL,
      base_url TEXT,
      auth TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      ${SYNC_COLUMNS}
    )`,
    `CREATE TABLE variables (
      id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      environment_id TEXT,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      is_secret INTEGER NOT NULL DEFAULT 0,
      is_protected INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      ${SYNC_COLUMNS}
    )`,
    `CREATE UNIQUE INDEX variables_unique_key
      ON variables (collection_id, COALESCE(environment_id, ''), key)
      WHERE deleted_at IS NULL`,
    `CREATE TABLE custom_variables (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      is_secret INTEGER NOT NULL DEFAULT 0,
      is_protected INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1,
      ${SYNC_COLUMNS}
    )`,
    `CREATE TABLE custom_variable_targets (
      id TEXT PRIMARY KEY,
      custom_variable_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      collection_id TEXT,
      environment_id TEXT,
      ${SYNC_COLUMNS}
    )`,
    `CREATE TABLE drafts (
      endpoint_id TEXT PRIMARY KEY,
      collection_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      base_rev INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    )`,
    `CREATE TABLE ui_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
    'CREATE INDEX folders_by_collection ON folders (collection_id)',
    'CREATE INDEX endpoints_by_collection ON endpoints (collection_id)',
    'CREATE INDEX environments_by_collection ON environments (collection_id)',
    'CREATE INDEX variables_by_collection ON variables (collection_id)',
    'CREATE INDEX targets_by_variable ON custom_variable_targets (custom_variable_id)',
    'CREATE INDEX drafts_by_collection ON drafts (collection_id)',
  ],
};
