import { useEffect } from 'react';
import { matchShortcut, type ShortcutId } from '../../core/shortcuts/shortcuts';

const OPEN_MODAL_SELECTOR = '[aria-modal="true"]';

export type ShortcutHandlers = Partial<Record<ShortcutId, (index?: number) => void>>;

/**
 * Runs the handler of whichever shortcut was pressed, while the calling component is mounted
 * (SPEC §3.8). Each component passes only the actions it owns. Nothing fires while a modal is
 * open: the user cannot see what the shortcut would act on.
 */
export function useShortcuts(handlers: ShortcutHandlers): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector(OPEN_MODAL_SELECTOR)) return;
      const match = matchShortcut(event);
      const handler = match ? handlers[match.id] : undefined;
      if (!match || !handler) return;
      event.preventDefault();
      handler(match.index);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
