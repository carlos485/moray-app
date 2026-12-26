import { es } from '../../i18n/es';
import { SyncIndicatorButton } from '../sync/SyncIndicatorButton';
import { useSyncState } from '../sync/use-sync';
import { SettingsSection } from './SettingsSection';

export function SyncSettings() {
  const state = useSyncState();
  return (
    <SettingsSection title={es.settings.pages.sync}>
      {state ? (
        <>
          <p className="text-fg-muted">{es.sync.pendingCount(state.pendingCount)}</p>
          <div>
            <SyncIndicatorButton />
          </div>
        </>
      ) : (
        <p>{es.settings.sync.none}</p>
      )}
    </SettingsSection>
  );
}
