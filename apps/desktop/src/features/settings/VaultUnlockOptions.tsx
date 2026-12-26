import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES } from '../../core/vault/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Switch } from '../../ui/Switch';
import { useVault, useVaultAction } from '../vault/use-vault';
import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';

const SESSION_CHOICES = [MIN_SESSION_MINUTES, 5, 15, MAX_SESSION_MINUTES];

function SessionSelect() {
  const { vault } = useStores();
  const minutes = useVault((state) => state.sessionMinutes);
  const choices = [...new Set([...SESSION_CHOICES, minutes])].sort((a, b) => a - b);

  return (
    <select
      aria-label={es.vault.page.session}
      value={minutes}
      className="rounded border border-border-strong bg-field px-2 py-1"
      onChange={(event) => void vault.getState().setSessionMinutes(Number(event.target.value))}
    >
      {choices.map((choice) => (
        <option key={choice} value={choice}>
          {es.vault.recoveryCode.minutes(choice)}
        </option>
      ))}
    </select>
  );
}

export function VaultUnlockOptions() {
  const { vault } = useStores();
  const biometricAvailable = useVault((state) => state.status.biometricAvailable);
  const biometricEnabled = useVault((state) => state.status.biometricEnabled);
  const lockWithSystem = useVault((state) => state.lockWithSystem);
  const verifyOnCopy = useVault((state) => state.verifyOnCopy);
  const { busy, error, run } = useVaultAction();
  const copy = es.vault.page;

  return (
    <SettingsSection title={copy.unlocking}>
      {biometricAvailable && (
        <SettingRow title={copy.hello} hint={copy.helloHint}>
          <Switch
            label={copy.hello}
            checked={biometricEnabled}
            disabled={busy}
            onChange={(enabled) => void run(() => vault.getState().setBiometric(enabled))}
          />
        </SettingRow>
      )}
      <SettingRow title={copy.session} hint={copy.sessionHint}>
        <SessionSelect />
      </SettingRow>
      <SettingRow title={copy.lockWithSystem} hint={copy.lockWithSystemHint}>
        <Switch
          label={copy.lockWithSystem}
          checked={lockWithSystem}
          onChange={(enabled) => void run(() => vault.getState().setLockWithSystem(enabled))}
        />
      </SettingRow>
      <SettingRow title={copy.verifyOnCopy} hint={copy.verifyOnCopyHint}>
        <Switch
          label={copy.verifyOnCopy}
          checked={verifyOnCopy}
          onChange={(enabled) => void run(() => vault.getState().setVerifyOnCopy(enabled))}
        />
      </SettingRow>
      {error && (
        <p role="alert" className="text-xs text-method-delete">
          {error}
        </p>
      )}
    </SettingsSection>
  );
}
