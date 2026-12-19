import { invoke } from '@tauri-apps/api/core';

const GET_COMMAND = 'keychain_get';
const SET_COMMAND = 'keychain_set';
const DELETE_COMMAND = 'keychain_delete';

/** Storage adapter for supabase-js: session tokens live in the OS keychain, never in
 * `localStorage`. */
export const keychainStorage = {
  getItem: (key: string) => invoke<string | null>(GET_COMMAND, { key }),
  setItem: (key: string, value: string) => invoke<void>(SET_COMMAND, { key, value }),
  removeItem: (key: string) => invoke<void>(DELETE_COMMAND, { key }),
};
