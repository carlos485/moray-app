import type {
  CollectionAccess,
  PushResult,
  Row,
  RowVersion,
  ServerChange,
  SyncTable,
} from '../../core/sync/types';

export type RemoteErrorKind = 'offline' | 'unauthorized' | 'server';

export class RemoteError extends Error {
  constructor(
    readonly kind: RemoteErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'RemoteError';
  }
}

export type RowsByTable = Partial<Record<SyncTable, Row[]>>;

export interface PullReply {
  rows: RowsByTable;
  access: CollectionAccess[];
  cutoff_rev: number;
  has_more: boolean;
}

export interface VersionsReply {
  versions: RowVersion[];
  access: CollectionAccess[];
}

/** The server side of sync, as the engine sees it. */
export interface RemoteApi {
  push(changes: ServerChange[]): Promise<PushResult[]>;
  pull(sinceRev: number, maxRows: number): Promise<PullReply>;
  listVersions(): Promise<VersionsReply>;
  fetchRows(requested: Partial<Record<SyncTable, string[]>>): Promise<RowsByTable>;
}
