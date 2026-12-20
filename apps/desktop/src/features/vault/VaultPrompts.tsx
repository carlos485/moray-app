import { RecoveryCodeDialog } from './RecoveryCodeDialog';
import { SetupDialog } from './SetupDialog';
import { UnlockDialog } from './UnlockDialog';
import { useAutoLockWhenHidden, useVault } from './use-vault';

/** Renders whichever vault dialog the stores ask for; mounted once for the whole window. */
export function VaultPrompts({ onOpenSettings }: { onOpenSettings?: () => void }) {
  const prompt = useVault((state) => state.prompt);
  const recoveryCode = useVault((state) => state.recoveryCode);
  useAutoLockWhenHidden();

  if (recoveryCode !== null) return <RecoveryCodeDialog code={recoveryCode} />;
  if (prompt?.kind === 'setup') return <SetupDialog />;
  if (prompt?.kind === 'master') return <UnlockDialog onOpenSettings={onOpenSettings} />;
  return null;
}
