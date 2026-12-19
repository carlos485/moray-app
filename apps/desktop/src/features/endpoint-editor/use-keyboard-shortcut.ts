import { useEffect } from 'react';

const OPEN_MODAL_SELECTOR = '[aria-modal="true"]';

/**
 * Runs `handler` on Ctrl (or Cmd) + `key` while the component is mounted (SPEC §3.8).
 * Nothing fires while a modal is open: the user cannot see the endpoint it would act on.
 */
export function useKeyboardShortcut(key: string, handler: () => void): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (document.querySelector(OPEN_MODAL_SELECTOR)) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === key.toLowerCase()) {
        event.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [key, handler]);
}
