import type { Migration } from '../migrator';
import { APPLYING_REMOTE_KEY, SYNCED_TABLES, outboxTrigger } from './002-sync';
import { SECRET_VALUES_TABLE } from './003-secret-values';

/** Columns holding a protected value: base64 text locally, `bytea` on the server. */
export const PROTECTED_VALUE_COLUMNS = ['value_ciphertext', 'nonce'] as const;

const CUSTOM_VARIABLES = 'custom_variables';

/**
 * A protected variable keeps its encrypted value next to the (empty) `value`. The secret-value
 * entry carries the ciphertext instead of text, and always names all three columns so that
 * protecting or unprotecting a variable clears whatever the server held before.
 */
function secretValueTrigger(event: 'INSERT' | 'UPDATE'): string {
  const condition =
    event === 'INSERT'
      ? "NEW.is_secret = 1 AND (NEW.value <> '' OR NEW.value_ciphertext IS NOT NULL)"
      : `NEW.is_secret = 1 AND (
           OLD.is_secret = 0 OR OLD.is_protected IS NOT NEW.is_protected
           OR OLD.value IS NOT NEW.value
           OR OLD.value_ciphertext IS NOT NEW.value_ciphertext
           OR OLD.nonce IS NOT NEW.nonce
         )`;
  return `CREATE TRIGGER variables_secret_outbox_${event.toLowerCase()} AFTER ${event} ON variables
    WHEN (SELECT value FROM sync_state WHERE key = '${APPLYING_REMOTE_KEY}') IS NOT '1'
      AND ${condition}
    BEGIN
      INSERT INTO outbox (table_name, row_id, op, payload, base_rev, created_at)
      VALUES (
        '${SECRET_VALUES_TABLE}',
        NEW.id,
        'upsert',
        json_object(
          'value', CASE WHEN NEW.is_protected = 1 THEN NULL ELSE NEW.value END,
          'value_ciphertext', CASE WHEN NEW.is_protected = 1 THEN NEW.value_ciphertext END,
          'nonce', CASE WHEN NEW.is_protected = 1 THEN NEW.nonce END
        ),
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

function customVariablesWithCiphertext() {
  const table = SYNCED_TABLES.find((candidate) => candidate.name === CUSTOM_VARIABLES);
  if (!table) throw new Error('custom_variables is not a synced table');
  return { ...table, columns: [...table.columns, ...PROTECTED_VALUE_COLUMNS] };
}

export const protectedValuesMigration: Migration = {
  version: 4,
  name: 'protected-values',
  statements: [
    'ALTER TABLE variables ADD COLUMN value_ciphertext TEXT',
    'ALTER TABLE variables ADD COLUMN nonce TEXT',
    `ALTER TABLE ${CUSTOM_VARIABLES} ADD COLUMN value_ciphertext TEXT`,
    `ALTER TABLE ${CUSTOM_VARIABLES} ADD COLUMN nonce TEXT`,
    'DROP TRIGGER variables_secret_outbox_insert',
    'DROP TRIGGER variables_secret_outbox_update',
    secretValueTrigger('INSERT'),
    secretValueTrigger('UPDATE'),
    `DROP TRIGGER ${CUSTOM_VARIABLES}_outbox_insert`,
    `DROP TRIGGER ${CUSTOM_VARIABLES}_outbox_update`,
    outboxTrigger(customVariablesWithCiphertext(), 'INSERT'),
    outboxTrigger(customVariablesWithCiphertext(), 'UPDATE'),
  ],
};
