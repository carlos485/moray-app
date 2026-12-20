import { useStore } from 'zustand';
import { useStores } from '../../state/stores-context';
import type { SettingsStore } from '../../state/settings-store';

export function useSettings<Selected>(selector: (state: SettingsStore) => Selected): Selected {
  return useStore(useStores().settings, selector);
}
