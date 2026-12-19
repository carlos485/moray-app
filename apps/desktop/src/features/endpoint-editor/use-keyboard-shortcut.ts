import { useEffect } from 'react';

/** Runs `handler` on Ctrl (or Cmd) + `key` while the component is mounted (SPEC §3.8). */
export function useKeyboardShortcut(key: string, handler: () => void): void {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === key.toLowerCase()) {
        event.preventDefault();
        handler();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [key, handler]);
}
