export type SqlValue = string | number | null;

export interface SqlStatement {
  query: string;
  values?: SqlValue[];
}

/**
 * Reads are free; every write goes through `transaction`, so a syncable write and its
 * outbox entry can share one atomic unit (SPEC §12.1).
 */
export interface SqlDatabase {
  select<Row>(query: string, values?: SqlValue[]): Promise<Row[]>;
  transaction(statements: SqlStatement[]): Promise<void>;
}
