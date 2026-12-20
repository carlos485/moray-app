import type { SupabaseClient } from '@supabase/supabase-js';
import { base64ToByteaHex, byteaHexToBase64 } from '../../core/vault/bytea';
import type { VaultRecord } from '../../core/vault/types';
import { toRemoteError } from '../sync/supabase-remote';

/** The vault record the server keeps for the signed-in user (RLS limits it to their own row). */
export interface VaultRemote {
  fetch(): Promise<VaultRecord | null>;
  save(record: VaultRecord): Promise<void>;
  remove(): Promise<void>;
}

const TABLE = 'user_vault';

interface VaultRow {
  kdf: VaultRecord['kdf'];
  wrapped_key: string;
  recovery_wrapped_key: string | null;
}

function toRecord(row: VaultRow): VaultRecord {
  return {
    kdf: row.kdf,
    wrappedKey: byteaHexToBase64(row.wrapped_key),
    recoveryWrappedKey: row.recovery_wrapped_key ? byteaHexToBase64(row.recovery_wrapped_key) : '',
  };
}

export function createSupabaseVaultRemote(
  client: Pick<SupabaseClient, 'from'>,
  userId: string,
): VaultRemote {
  return {
    async fetch() {
      const { data, error } = await client
        .from(TABLE)
        .select('kdf, wrapped_key, recovery_wrapped_key')
        .eq('user_id', userId)
        .maybeSingle();
      if (error) throw toRemoteError(error);
      return data ? toRecord(data as VaultRow) : null;
    },
    async save(record) {
      const { error } = await client.from(TABLE).upsert({
        user_id: userId,
        kdf: record.kdf,
        wrapped_key: base64ToByteaHex(record.wrappedKey),
        recovery_wrapped_key: base64ToByteaHex(record.recoveryWrappedKey),
      });
      if (error) throw toRemoteError(error);
    },
    async remove() {
      const { error } = await client.from(TABLE).delete().eq('user_id', userId);
      if (error) throw toRemoteError(error);
    },
  };
}
