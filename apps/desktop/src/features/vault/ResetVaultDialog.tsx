import { useState, type FormEvent } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { RichText } from '../../ui/RichText';
import { useProtectedVariables } from './use-protected-variables';
import { useVaultAction } from './use-vault';

const FORM_ID = 'vault-reset';

interface ResetVaultDialogProps {
  onClose: () => void;
  /** After the vault is gone; defaults to just closing. */
  onDone?: () => void;
}

export function ResetVaultDialog({ onClose, onDone }: ResetVaultDialogProps) {
  const { vault, data } = useStores();
  const count = useProtectedVariables().length;
  const [confirmation, setConfirmation] = useState('');
  const { busy, error, run } = useVaultAction();
  const copy = es.vault.reset;
  const canSubmit = confirmation.trim() === copy.word && !busy;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const done = await run(async () => {
      await vault.getState().resetVault();
      // The cleared values must disappear from the screens that already loaded them.
      await data.getState().loadCollections();
      await Promise.all(
        Object.keys(data.getState().contents).map((id) => data.getState().loadContent(id)),
      );
    });
    if (done) (onDone ?? onClose)();
  };

  return (
    <Dialog
      title={copy.title}
      widthRem={34}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button type="submit" form={FORM_ID} variant="danger" disabled={!canSubmit}>
            {copy.confirm}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={(event) => void submit(event)} className="flex flex-col gap-3">
        <div className="flex gap-2 rounded-md border border-method-delete/50 bg-method-delete/10 px-3 py-2">
          <span aria-hidden="true">⚠</span>
          <p>
            <b className="font-semibold">{copy.irreversible}</b> {copy.body(count)}
          </p>
        </div>
        <div>
          <h3 className="mb-1 text-fg-muted">{copy.whatHappens}</h3>
          <ul className="list-disc pl-4">
            {copy.consequences.map((consequence) => (
              <li key={consequence}>
                <RichText text={consequence} />
              </li>
            ))}
          </ul>
        </div>
        <label className="flex flex-col gap-1.25">
          <span>
            <RichText text={copy.typeToConfirm} />
          </span>
          <input
            value={confirmation}
            autoComplete="off"
            className="rounded-md border border-border-strong bg-field px-2.5 py-1.5 text-fg focus:border-accent focus:outline-none"
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="text-xs text-method-delete">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
