import type { Migration } from '../migrator';
import { SYNCED_TABLES, outboxTrigger } from './002-sync';

/** Column added to `environments` after sync shipped; row mapping appends it to the table's columns. */
export const ENVIRONMENT_COLOR_COLUMN = 'color';

const ENVIRONMENTS = 'environments';

function environmentsWithColor() {
  const table = SYNCED_TABLES.find((candidate) => candidate.name === ENVIRONMENTS);
  if (!table) throw new Error('environments is not a synced table');
  return { ...table, columns: [...table.columns, ENVIRONMENT_COLOR_COLUMN] };
}

export const environmentColorMigration: Migration = {
  version: 6,
  name: 'environment-color',
  statements: [
    `ALTER TABLE ${ENVIRONMENTS} ADD COLUMN ${ENVIRONMENT_COLOR_COLUMN} TEXT NOT NULL DEFAULT 'ocre'`,
    `DROP TRIGGER ${ENVIRONMENTS}_outbox_insert`,
    `DROP TRIGGER ${ENVIRONMENTS}_outbox_update`,
    outboxTrigger(environmentsWithColor(), 'INSERT'),
    outboxTrigger(environmentsWithColor(), 'UPDATE'),
  ],
};
