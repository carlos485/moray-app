import { useState } from 'react';
import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { VaultMenuDialog } from '../vault/VaultMenuDialog';
import { useVault } from '../vault/use-vault';
import { SettingsSection } from './SettingsSection';

export function VaultSettings() {
  const { vault } = useStores();
  const sessionMinutes = useVault((state) => state.sessionMinutes);
  const deviceOpen = useVault((state) => state.status.deviceOpen);
  const [vaultOpen, setVaultOpen] = useState(false);

  return (
    <SettingsSection title={es.settings.sections.security}>
      <label className="flex items-center justify-between gap-3">
        {es.settings.vaultSession}
        <input
          type="number"
          min={MIN_SESSION_MINUTES}
          max={MAX_SESSION_MINUTES}
          value={sessionMinutes}
          className="w-16 rounded border border-border-strong bg-field px-2 py-1"
          onChange={(event) => void vault.getState().setSessionMinutes(Number(event.target.value))}
        />
      </label>
      {deviceOpen && (
        <div>
          <Button onClick={() => setVaultOpen(true)}>{es.settings.openVault}</Button>
        </div>
      )}
      {vaultOpen && <VaultMenuDialog onClose={() => setVaultOpen(false)} />}
    </SettingsSection>
  );
}
