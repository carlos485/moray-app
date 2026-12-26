import type { Migration } from '../migrator';
import { SYNCED_TABLES, outboxTrigger } from './002-sync';

/** Column added to `collections` after sync shipped; row mapping appends it to the table's columns. */
export const COLLECTION_COLOR_COLUMN = 'color';

const COLLECTIONS = 'collections';

function collectionsWithColor() {
  const table = SYNCED_TABLES.find((candidate) => candidate.name === COLLECTIONS);
  if (!table) throw new Error('collections is not a synced table');
  return { ...table, columns: [...table.columns, COLLECTION_COLOR_COLUMN] };
}

export const collectionColorMigration: Migration = {
  version: 5,
  name: 'collection-color',
  statements: [
    `ALTER TABLE ${COLLECTIONS} ADD COLUMN ${COLLECTION_COLOR_COLUMN} TEXT NOT NULL DEFAULT 'siena'`,
    `DROP TRIGGER ${COLLECTIONS}_outbox_insert`,
    `DROP TRIGGER ${COLLECTIONS}_outbox_update`,
    outboxTrigger(collectionsWithColor(), 'INSERT'),
    outboxTrigger(collectionsWithColor(), 'UPDATE'),
  ],
};
