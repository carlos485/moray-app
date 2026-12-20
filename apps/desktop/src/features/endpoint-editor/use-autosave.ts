import { useEffect } from 'react';
import { AUTOSAVE_DELAY_MS } from '../../core/settings/settings';

/**
 * Runs `save` once the draft has sat untouched for the autosave delay (SPEC §4). Every edit
 * produces a new `version`, which restarts the wait.
 */
export function useAutosave(
  enabled: boolean,
  hasDraft: boolean,
  version: unknown,
  save: () => void,
): void {
  useEffect(() => {
    if (!enabled || !hasDraft) return undefined;
    const timer = setTimeout(save, AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [enabled, hasDraft, version, save]);
}
