import { useState, type FormEvent } from 'react';
import { isCompleteRecoveryCode, splitRecoveryCode } from '../../core/vault/recovery-code';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { NewKeyFields } from './NewKeyFields';
import { RecoveryCodeInput } from './RecoveryCodeInput';
import { ResetVaultDialog } from './ResetVaultDialog';
import { useNewKey } from './use-new-key';
import { useVaultAction } from './use-vault';

const FORM_ID = 'vault-recover';

interface RecoverDialogProps {
  onClose: () => void;
  /** The vault was reset from here, the last resort without key or code. */
  onReset?: () => void;
}

export function RecoverDialog({ onClose, onReset }: RecoverDialogProps) {
  const { vault } = useStores();
  const [groups, setGroups] = useState(() => splitRecoveryCode(''));
  const [resetting, setResetting] = useState(false);
  const newKey = useNewKey();
  const { busy, error, run } = useVaultAction();
  const copy = es.vault.recover;
  const code = groups.join('-');
  const canSubmit = isCompleteRecoveryCode(code) && newKey.isValid && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    if (await run(() => vault.getState().unlockWithRecoveryCode(code, newKey.key))) onClose();
  };

  return (
    <>
      <Dialog
        title={copy.title}
        widthRem={34}
        onClose={onClose}
        footer={
          <>
            <Button onClick={onClose}>{es.common.cancel}</Button>
            <Button type="submit" form={FORM_ID} variant="primary" disabled={!canSubmit}>
              {copy.submit}
            </Button>
          </>
        }
      >
        <form id={FORM_ID} onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
          <p>{copy.intro}</p>
          <RecoveryCodeInput groups={groups} onChange={setGroups} />
          <NewKeyFields
            newKey={newKey}
            label={es.vault.changeKey.next}
            confirmLabel={es.vault.changeKey.confirm}
          />
          <p className="rounded-md border border-warn/40 bg-warn/10 px-2.5 py-2 text-warn">
            {copy.note}
          </p>
          <p className="text-xs text-fg-muted">
            {copy.noCode}{' '}
            <button
              type="button"
              className="text-accent hover:underline"
              onClick={() => setResetting(true)}
            >
              {copy.resetLink}
            </button>
            {copy.noCodeEnd}
          </p>
          {error && (
            <p role="alert" className="text-xs text-method-delete">
              {error}
            </p>
          )}
        </form>
      </Dialog>
      {resetting && (
        <ResetVaultDialog onClose={() => setResetting(false)} onDone={onReset ?? onClose} />
      )}
    </>
  );
}
