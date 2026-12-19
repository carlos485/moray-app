import type { Migration } from '../migrator';
import { APPLYING_REMOTE_KEY } from './002-sync';

/** Outbox table name for the per-user secret value of a variable. */
export const SECRET_VALUES_TABLE = 'user_secret_values';

/**
 * A secret variable's value stays in `variables.value`, but it is queued on its own so it never
 * travels inside the shared variable row. Repeated edits collapse into one entry that keeps the
 * rev it was first based on, exactly like the other synced rows.
 */
function secretValueTrigger(event: 'INSERT' | 'UPDATE'): string {
  const condition =
    event === 'INSERT'
      ? "NEW.is_secret = 1 AND NEW.value <> ''"
      : 'NEW.is_secret = 1 AND (OLD.is_secret = 0 OR OLD.value IS NOT NEW.value)';
  return `CREATE TRIGGER variables_secret_outbox_${event.toLowerCase()} AFTER ${event} ON variables
    WHEN (SELECT value FROM sync_state WHERE key = '${APPLYING_REMOTE_KEY}') IS NOT '1'
      AND ${condition}
    BEGIN
      INSERT INTO outbox (table_name, row_id, op, payload, base_rev, created_at)
      VALUES (
        '${SECRET_VALUES_TABLE}',
        NEW.id,
        'upsert',
        json_object('value', NEW.value),
        COALESCE(
          (SELECT MIN(base_rev) FROM outbox WHERE table_name = '${SECRET_VALUES_TABLE}' AND row_id = NEW.id),
          NEW.secret_rev
        ),
        NEW.updated_at
      );
      DELETE FROM outbox
        WHERE table_name = '${SECRET_VALUES_TABLE}' AND row_id = NEW.id
          AND id < (SELECT MAX(id) FROM outbox);
    END`;
}

export const secretValuesMigration: Migration = {
  version: 3,
  name: 'secret-values',
  statements: [
    'ALTER TABLE variables ADD COLUMN secret_rev INTEGER NOT NULL DEFAULT 0',
    // Secrets typed before this sync existed were never pushed.
    `INSERT INTO outbox (table_name, row_id, op, payload, base_rev, created_at)
     SELECT '${SECRET_VALUES_TABLE}', id, 'upsert', json_object('value', value), 0, updated_at
     FROM variables WHERE is_secret = 1 AND deleted_at IS NULL AND value <> '' ORDER BY rowid`,
    secretValueTrigger('INSERT'),
    secretValueTrigger('UPDATE'),
  ],
};
