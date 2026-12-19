import { userDatabaseFileName } from '../core/session/session';
import { openTauriDatabase } from '../data/local/tauri-database';
import { adoptLegacyDatabase } from '../data/local/local-files';
import { createStores, type Stores } from './stores';

const pendingByUser = new Map<string, Promise<Stores>>();

async function openUserStores(userFile: string): Promise<Stores> {
  await adoptLegacyDatabase(userFile);
  return createStores(await openTauriDatabase(userFile));
}

/** Memoized per user so React StrictMode's double effect run opens each database only once.
 * A failed attempt is forgotten so a retry can succeed. */
export function bootstrapStores(userId: string): Promise<Stores> {
  const userFile = userDatabaseFileName(userId);
  let pending = pendingByUser.get(userFile);
  if (!pending) {
    pending = openUserStores(userFile);
    pendingByUser.set(userFile, pending);
    pending.catch(() => pendingByUser.delete(userFile));
  }
  return pending;
}

export function forgetUserStores(userId: string): void {
  pendingByUser.delete(userDatabaseFileName(userId));
}
