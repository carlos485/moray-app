import { useState } from 'react';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { ChangeKeyDialog } from '../vault/ChangeKeyDialog';
import { RecoverDialog } from '../vault/RecoverDialog';
import { RenewCodeDialog } from '../vault/RenewCodeDialog';
import { useVault } from '../vault/use-vault';
import { shortDate } from '../vault/vault-dates';
import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';

type KeyDialog = 'change' | 'renew' | 'recover';

const DIALOGS = {
  change: ChangeKeyDialog,
  renew: RenewCodeDialog,
  recover: RecoverDialog,
};

function dateText(iso: string | null | undefined): string | null {
  return iso ? shortDate(new Date(iso)) : null;
}

export function VaultKeyOptions() {
  const details = useVault((state) => state.details);
  /** Changing the key or the code needs the vault open on this computer. */
  const deviceOpen = useVault((state) => state.status.deviceOpen);
  const [dialog, setDialog] = useState<KeyDialog | null>(null);
  const copy = es.vault.page;
  const OpenDialog = dialog && DIALOGS[dialog];

  return (
    <SettingsSection title={copy.keys}>
      <SettingRow
        title={copy.masterKey}
        hint={copy.masterKeyHint(dateText(details?.masterKeyChangedAt))}
      >
        <Button disabled={!deviceOpen} onClick={() => setDialog('change')}>
          {copy.change}
        </Button>
      </SettingRow>
      <SettingRow title={copy.code} hint={copy.codeHint(dateText(details?.recoveryCodeAt))}>
        <Button disabled={!deviceOpen} onClick={() => setDialog('renew')}>
          {copy.renew}
        </Button>
      </SettingRow>
      <SettingRow title={copy.forgot} hint={copy.forgotHint}>
        <Button onClick={() => setDialog('recover')}>{copy.recover}</Button>
      </SettingRow>
      {OpenDialog && <OpenDialog onClose={() => setDialog(null)} />}
    </SettingsSection>
  );
}
