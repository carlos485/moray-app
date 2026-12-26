import { createContext, useContext } from 'react';
import type { SettingsPage } from '../settings/pages';

/** Screens owned by the shell that deeper views can send the user to. */
export interface AppActions {
  openEnvironments: (environmentId?: string) => void;
  openSettings: (page: SettingsPage) => void;
}

/** Outside the shell (a view rendered on its own) there is nowhere to go. */
export const AppActionsContext = createContext<AppActions>({
  openEnvironments: () => {},
  openSettings: () => {},
});

export function useAppActions(): AppActions {
  return useContext(AppActionsContext);
}
