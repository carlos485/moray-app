import type { ReactNode } from 'react';

/** A shortcut as a small outlined chip, e.g. `Ctrl+P`. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-[3px] border border-border px-[5px] font-mono text-[11px] text-fg-muted">
      {children}
    </kbd>
  );
}
