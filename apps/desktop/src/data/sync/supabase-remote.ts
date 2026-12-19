import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';
import type { PushResult } from '../../core/sync/types';
import {
  RemoteError,
  type PullReply,
  type RemoteApi,
  type RowsByTable,
  type VersionsReply,
} from './remote';

const UNAUTHORIZED_CODES = new Set(['PGRST301', 'PGRST302', 'PGRST303']);

/** postgrest-js reports a failed fetch (no connection, DNS, refused) as an error with no code. */
export function toRemoteError(error: Pick<PostgrestError, 'code' | 'message'>): RemoteError {
  if (UNAUTHORIZED_CODES.has(error.code)) return new RemoteError('unauthorized', error.message);
  if (error.code === '') return new RemoteError('offline', error.message);
  return new RemoteError('server', error.message);
}

export function createSupabaseRemote(client: Pick<SupabaseClient, 'rpc'>): RemoteApi {
  async function call<Reply>(name: string, args: Record<string, unknown>): Promise<Reply> {
    const { data, error } = await client.rpc(name, args);
    if (error) throw toRemoteError(error);
    return data as Reply;
  }

  return {
    push: async (changes) => {
      const reply = await call<{ results: PushResult[] }>('push_changes', { changes });
      return reply.results;
    },
    pull: (sinceRev, maxRows) =>
      call<PullReply>('pull_changes', { since_rev: sinceRev, max_rows: maxRows }),
    listVersions: () => call<VersionsReply>('list_versions', {}),
    fetchRows: (requested) => call<RowsByTable>('fetch_rows', { requested }),
  };
}
