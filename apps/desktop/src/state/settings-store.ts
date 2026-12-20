import { createStore, type StoreApi } from 'zustand/vanilla';
import { DEFAULT_SETTINGS, normalizeSettings, type Settings } from '../core/settings/settings';
import type { SqlDatabase } from '../data/local/database';
import { getUiState, setUiState } from '../data/local/repositories/ui-state';

const SETTINGS_KEY = 'settings';

export interface SettingsStore {
  settings: Settings;
  load: () => Promise<void>;
  update: (patch: Partial<Settings>) => Promise<void>;
  reset: () => Promise<void>;
}

export type SettingsStoreApi = StoreApi<SettingsStore>;

/** Preferences live in this computer's database and never sync (SPEC §3.7). */
export function createSettingsStore(database: SqlDatabase): SettingsStoreApi {
  return createStore<SettingsStore>((set, get) => {
    const persist = async (settings: Settings) => {
      set({ settings });
      await setUiState(database, SETTINGS_KEY, settings);
    };

    return {
      settings: DEFAULT_SETTINGS,
      load: async () => {
        set({ settings: normalizeSettings(await getUiState<unknown>(database, SETTINGS_KEY)) });
      },
      update: (patch) => persist(normalizeSettings({ ...get().settings, ...patch })),
      reset: () => persist(DEFAULT_SETTINGS),
    };
  });
}
