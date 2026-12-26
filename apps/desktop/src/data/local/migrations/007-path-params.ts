import type { Migration } from '../migrator';
import { SYNCED_TABLES, outboxTrigger } from './002-sync';

/** Column added to `endpoints` after sync shipped; row mapping appends it to the table's columns. */
export const PATH_PARAMS_COLUMN = 'path_params';

const ENDPOINTS = 'endpoints';

function endpointsWithPathParams() {
  const table = SYNCED_TABLES.find((candidate) => candidate.name === ENDPOINTS);
  if (!table) throw new Error('endpoints is not a synced table');
  return {
    ...table,
    columns: [...table.columns, PATH_PARAMS_COLUMN],
    jsonColumns: [...(table.jsonColumns ?? []), PATH_PARAMS_COLUMN],
  };
}

export const pathParamsMigration: Migration = {
  version: 7,
  name: 'path-params',
  statements: [
    `ALTER TABLE ${ENDPOINTS} ADD COLUMN ${PATH_PARAMS_COLUMN} TEXT NOT NULL DEFAULT '[]'`,
    `DROP TRIGGER ${ENDPOINTS}_outbox_insert`,
    `DROP TRIGGER ${ENDPOINTS}_outbox_update`,
    outboxTrigger(endpointsWithPathParams(), 'INSERT'),
    outboxTrigger(endpointsWithPathParams(), 'UPDATE'),
  ],
};
