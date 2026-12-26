import { invoke } from '@tauri-apps/api/core';

const SAVE_COMMAND = 'save_response_body';

export interface SaveBodyInput {
  requestId: string;
  contentType: string;
  /** The text on screen; `null` for binary bodies, which Rust still holds. */
  text: string | null;
  /** Open it afterwards, when its type is harmless. */
  open: boolean;
}

/** Saves to the Downloads folder and answers with the path. */
export function saveResponseBody(input: SaveBodyInput): Promise<string> {
  return invoke<string>(SAVE_COMMAND, { ...input });
}
