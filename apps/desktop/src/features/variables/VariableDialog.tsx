import { useState, type FormEvent } from 'react';
import type { CollectionRecord, VariableRecord } from '../../data/local/records';
import { newId } from '../../data/local/sql';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import {
  buildCollectionScope,
  checkVariable,
  describeWarning,
  type NameError,
} from './variable-validation';

const NAME_ERROR_MESSAGES: Record<NameError, string> = {
  invalid: es.variables.nameInvalid,
  duplicate: es.variables.nameDuplicate,
};

interface VariableDialogProps {
  collection: CollectionRecord;
  content: CollectionContent;
  /** Where a new variable is created: `null` for the collection, otherwise an environment id. */
  environmentId: string | null;
  existing?: VariableRecord;
  onClose: () => void;
}

export function VariableDialog({
  collection,
  content,
  environmentId,
  existing,
  onClose,
}: VariableDialogProps) {
  const { data } = useStores();
  const customVariables = useCollectionData((state) => state.customVariables);
  const [id] = useState(() => existing?.id ?? newId());
  const [key, setKey] = useState(existing?.key ?? '');
  const [value, setValue] = useState(existing?.value ?? '');
  const [isSecret, setIsSecret] = useState(existing?.isSecret ?? false);
  const [enabled, setEnabled] = useState(existing?.enabled ?? true);

  const trimmedKey = key.trim();
  const { nameError, warnings } = checkVariable({
    id,
    key: trimmedKey,
    environmentId,
    scope: buildCollectionScope(collection, content),
    customVariables,
  });
  const canSave = trimmedKey !== '' && nameError === null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    await data.getState().saveVariable({
      id,
      collectionId: collection.id,
      environmentId,
      key: trimmedKey,
      value,
      isSecret,
      isProtected: existing?.isProtected ?? false,
      enabled,
    });
    onClose();
  };

  return (
    <Dialog title={existing ? es.variables.editTitle : es.variables.newTitle} onClose={onClose}>
      <form onSubmit={(event) => void save(event)} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          {es.variables.key}
          <input
            autoFocus
            value={key}
            aria-invalid={nameError !== null}
            className="rounded border border-border bg-bg px-2 py-1 font-mono"
            onChange={(event) => setKey(event.target.value)}
          />
        </label>
        {nameError && (
          <p role="alert" className="text-xs text-method-delete">
            {NAME_ERROR_MESSAGES[nameError]}
          </p>
        )}
        <label className="flex flex-col gap-1">
          {es.variables.value}
          <input
            type={isSecret ? 'password' : 'text'}
            value={value}
            className="rounded border border-border bg-bg px-2 py-1 font-mono"
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isSecret}
              onChange={(event) => setIsSecret(event.target.checked)}
            />
            {es.variables.secret}
          </label>
          <label className="flex items-center gap-2 opacity-60" title={es.common.comingSoon}>
            <input type="checkbox" disabled checked={existing?.isProtected ?? false} readOnly />
            {es.variables.protected}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            {es.variables.enabled}
          </label>
        </div>
        {warnings.length > 0 && (
          <div role="status" className="rounded border border-border bg-bg p-2 text-xs">
            <p className="mb-1 font-semibold">{es.variables.warningsTitle}</p>
            <ul className="list-disc pl-4">
              {warnings.map((warning) => (
                <li key={warning.kind}>{describeWarning(warning, trimmedKey)}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button type="submit" variant="primary" disabled={!canSave}>
            {warnings.length > 0 ? es.variables.saveAnyway : es.common.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
