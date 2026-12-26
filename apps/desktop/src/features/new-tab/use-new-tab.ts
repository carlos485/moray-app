import { useMemo, useState } from 'react';

export type NewTabMode = 'list' | 'create' | 'import' | 'example';

interface NewTabState {
  status: 'closed' | 'active' | 'background';
  mode: NewTabMode;
}

export interface NewTab {
  isOpen: boolean;
  isActive: boolean;
  mode: NewTabMode;
  setMode: (mode: NewTabMode) => void;
  /** Opens the tab, or brings it back to the front with what it was showing. */
  open: () => void;
  /** Another tab takes the front; this one stays. */
  leave: () => void;
  close: () => void;
}

const CLOSED: NewTabState = { status: 'closed', mode: 'list' };

/** The «Nueva pestaña» tab. It is not part of the workspace: it never survives a restart. */
export function useNewTab(): NewTab {
  const [state, setState] = useState(CLOSED);

  const actions = useMemo(
    () => ({
      setMode: (mode: NewTabMode) => setState((current) => ({ ...current, mode })),
      open: () => setState((current) => ({ ...current, status: 'active' })),
      leave: () =>
        setState((current) =>
          current.status === 'active' ? { ...current, status: 'background' } : current,
        ),
      close: () => setState(CLOSED),
    }),
    [],
  );

  return {
    ...actions,
    isOpen: state.status !== 'closed',
    isActive: state.status === 'active',
    mode: state.mode,
  };
}
