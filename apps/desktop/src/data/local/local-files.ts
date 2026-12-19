import { invoke } from '@tauri-apps/api/core';
import Database from '@tauri-apps/plugin-sql';

const ADOPT_COMMAND = 'adopt_legacy_database_command';
const DELETE_COMMAND = 'delete_user_database_command';
const SQLITE_SCHEME = 'sqlite:';

/** Gives the pre-login database to `userFile` unless that user already has one. */
export function adoptLegacyDatabase(userFile: string): Promise<boolean> {
  return invoke<boolean>(ADOPT_COMMAND, { userFile });
}

/** The connection is closed first: Windows refuses to delete a file that is still open. */
export async function deleteUserDatabase(userFile: string): Promise<void> {
  await Database.get(`${SQLITE_SCHEME}${userFile}`).close();
  await invoke(DELETE_COMMAND, { userFile });
}
