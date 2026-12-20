import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../core/settings/settings';
import { createMigratedDatabase } from '../test/memory-database';
import { createSettingsStore } from './settings-store';

describe('settings store', () => {
  it('should_start_with_the_defaults_when_nothing_was_saved', async () => {
    const store = createSettingsStore(await createMigratedDatabase());

    await store.getState().load();

    expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
  });

  it('should_remember_changes_across_restarts', async () => {
    const database = await createMigratedDatabase();
    await createSettingsStore(database)
      .getState()
      .update({ theme: 'dark', layout: 'side-by-side' });

    const reopened = createSettingsStore(database);
    await reopened.getState().load();

    expect(reopened.getState().settings).toMatchObject({ theme: 'dark', layout: 'side-by-side' });
  });

  it('should_keep_a_change_inside_its_valid_range', async () => {
    const store = createSettingsStore(await createMigratedDatabase());

    await store.getState().update({ fontSize: 99, timeoutSeconds: -3 });

    expect(store.getState().settings).toMatchObject({ fontSize: 20, timeoutSeconds: 0 });
  });

  it('should_go_back_to_the_defaults_on_reset', async () => {
    const store = createSettingsStore(await createMigratedDatabase());
    await store.getState().update({ autosave: true, accent: '#7a3fc2' });

    await store.getState().reset();

    expect(store.getState().settings).toEqual(DEFAULT_SETTINGS);
  });
});
