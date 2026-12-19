import type { SqlDatabase, SqlStatement } from './database';

export interface ObservableDatabase {
  database: SqlDatabase;
  /** Called after every committed write made through `database`. Returns the unsubscribe. */
  onWrite: (listener: () => void) => () => void;
}

/** Lets the sync engine hear about local writes without the stores knowing sync exists. */
export function observeWrites(inner: SqlDatabase): ObservableDatabase {
  const listeners = new Set<() => void>();

  return {
    database: {
      select: (query, values) => inner.select(query, values),
      transaction: async (statements: SqlStatement[]) => {
        await inner.transaction(statements);
        listeners.forEach((listener) => listener());
      },
    },
    onWrite: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
