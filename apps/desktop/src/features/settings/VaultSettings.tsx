import { useEffect, useState } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { ResetVaultDialog } from '../vault/ResetVaultDialog';
import { useVault, useVaultAction } from '../vault/use-vault';
import { shortDate } from '../vault/vault-dates';
import type { SettingsPageProps } from './pages';
import { ProtectedVariableTable } from './ProtectedVariableTable';
import { SettingRow } from './SettingRow';
import { SettingsSection } from './SettingsSection';
import { VaultKeyOptions } from './VaultKeyOptions';
import { VaultStatusBanner } from './VaultStatusBanner';
import { VaultUnlockOptions } from './VaultUnlockOptions';

/** Reads the vault when the page opens; `loading` until then, so «none» is never a guess. */
function useVaultDetails() {
  const { vault } = useStores();
  const details = useVault((state) => state.details);
  const [loading, setLoading] = useState(true);
  const { error, run } = useVaultAction();

  useEffect(() => {
    void run(async () => {
      await vault.getState().loadDetails();
      await vault.getState().refresh();
    }).then(() => setLoading(false));
    // `run` is recreated on every render; the page only needs to load once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vault]);

  return { details, loading, error };
}

function VaultHeading({ createdAt }: { createdAt: string | null }) {
  const copy = es.vault.page;
  return (
    <header>
      <h3 className="text-[17px] font-semibold">{copy.title}</h3>
      <p className="text-fg-muted">
        {createdAt && `${copy.activeSince(shortDate(new Date(createdAt)))} · `}
        {copy.encrypted}
      </p>
    </header>
  );
}

function ResetSection() {
  const [resetting, setResetting] = useState(false);
  const copy = es.vault.page;
  return (
    <SettingsSection title={copy.resetTitle}>
      <SettingRow title={copy.resetTitle} hint={copy.resetHint}>
        <Button className="text-method-delete" onClick={() => setResetting(true)}>
          {copy.reset}
        </Button>
      </SettingRow>
      {resetting && <ResetVaultDialog onClose={() => setResetting(false)} />}
    </SettingsSection>
  );
}

function ClosedVaultNotice({ message, action }: { message: string; action: string }) {
  const { vault } = useStores();
  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-sidebar px-3 py-2">
      <p className="flex-1">{message}</p>
      <Button onClick={() => void vault.getState().requestAccess('device')}>{action}</Button>
    </div>
  );
}

export function VaultSettings({ onGoToVariable }: SettingsPageProps) {
  const { details, loading, error } = useVaultDetails();
  const deviceOpen = useVault((state) => state.status.deviceOpen);
  const copy = es.vault.page;

  if (loading) return <p className="text-fg-muted">{copy.loading}</p>;
  if (error) {
    return (
      <p role="alert" className="text-method-delete">
        {error}
      </p>
    );
  }
  if (!details && !deviceOpen) {
    return (
      <>
        <VaultHeading createdAt={null} />
        <ClosedVaultNotice message={copy.none} action={copy.activate} />
      </>
    );
  }
  return (
    <>
      <VaultHeading createdAt={details?.createdAt ?? null} />
      {deviceOpen ? (
        <VaultStatusBanner />
      ) : (
        <ClosedVaultNotice message={copy.notOpen} action={copy.enterKey} />
      )}
      <VaultUnlockOptions />
      <VaultKeyOptions />
      <ProtectedVariableTable onGoToVariable={onGoToVariable} />
      <ResetSection />
    </>
  );
}
