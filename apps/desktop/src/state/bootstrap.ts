import { openTauriDatabase } from '../data/local/tauri-database';
import { createStores, type Stores } from './stores';

const DATABASE_FILE = 'moray.db';

let pending: Promise<Stores> | null = null;

/** Memoized so React StrictMode's double effect run opens the database only once. */
export function bootstrapStores(): Promise<Stores> {
  pending ??= openTauriDatabase(DATABASE_FILE).then(createStores);
  return pending;
}
