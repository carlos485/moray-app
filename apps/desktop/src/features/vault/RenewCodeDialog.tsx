import type { FormEvent } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { IdentityProofField } from './IdentityProofField';
import { useIdentityProof } from './use-identity-proof';
import { useVaultAction } from './use-vault';

const FORM_ID = 'vault-renew-code';

export function RenewCodeDialog({ onClose }: { onClose: () => void }) {
  const { vault } = useStores();
  const proof = useIdentityProof();
  const { busy, error, run } = useVaultAction();
  const copy = es.vault.renewCode;
  const canSubmit = proof.isReady && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    if (await run(() => vault.getState().renewRecoveryCode(proof.credential))) onClose();
  };

  return (
    <Dialog
      title={copy.title}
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
        <p>{copy.body}</p>
        <IdentityProofField proof={proof} />
        {error && (
          <p role="alert" className="text-xs text-method-delete">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
