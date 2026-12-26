import { useState, type FormEvent } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { IdentityProofField } from './IdentityProofField';
import { NewKeyFields } from './NewKeyFields';
import { useIdentityProof } from './use-identity-proof';
import { useNewKey } from './use-new-key';
import { useVaultAction } from './use-vault';

const FORM_ID = 'vault-change-key';

export function ChangeKeyDialog({ onClose }: { onClose: () => void }) {
  const { vault } = useStores();
  const proof = useIdentityProof();
  const newKey = useNewKey();
  const [renewCode, setRenewCode] = useState(true);
  const { busy, error, run } = useVaultAction();
  const copy = es.vault.changeKey;
  const previous = proof.withHello ? undefined : proof.current;
  const canSubmit = proof.isReady && newKey.isValid && newKey.key !== previous && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const changed = await run(() =>
      vault.getState().changeMasterKey(proof.credential, newKey.key, renewCode),
    );
    if (changed) onClose();
  };

  return (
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
        <IdentityProofField proof={proof} />
        <NewKeyFields
          newKey={newKey}
          label={copy.next}
          confirmLabel={copy.confirm}
          previous={previous}
        />
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={renewCode}
            className="accent-accent"
            onChange={(event) => setRenewCode(event.target.checked)}
          />
          {copy.renewCode}
        </label>
        <p className="rounded-md border border-border px-2.5 py-2 text-xs text-fg-muted">
          {copy.note}
        </p>
        {error && (
          <p role="alert" className="text-xs text-method-delete">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
