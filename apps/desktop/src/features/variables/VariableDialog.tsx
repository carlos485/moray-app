import { useState, type FormEvent } from 'react';
import type { CollectionRecord, VariableRecord } from '../../data/local/records';
import { newId } from '../../data/local/sql';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { describeVaultError } from '../vault/vault-error-message';
import { ProtectedValueInput } from '../vault/ProtectedValueInput';
import { SecurityFlags } from '../vault/SecurityFlags';
import { useVariableValue } from '../vault/use-variable-value';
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
  const environmentName = content.environments.find(
    (candidate) => candidate.id === environmentId,
  )?.name;
  const valueEditor = useVariableValue(id, existing, {
    name: existing?.key ?? '',
    location: environmentName ? `${collection.name} / ${environmentName}` : collection.name,
  });
  const [saveError, setSaveError] = useState<string | null>(null);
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
    try {
      const stored = await valueEditor.build();
      await data.getState().saveVariable({
        id,
        collectionId: collection.id,
        environmentId,
        key: trimmedKey,
        ...stored,
        enabled,
      });
      onClose();
    } catch (error) {
      setSaveError(describeVaultError(error));
    }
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
            className="rounded border border-border-strong bg-field px-2 py-1 font-mono"
            onChange={(event) => setKey(event.target.value)}
          />
        </label>
        {nameError && (
          <p role="alert" className="text-xs text-method-delete">
            {NAME_ERROR_MESSAGES[nameError]}
          </p>
        )}
        <ProtectedValueInput
          controller={valueEditor.controller}
          label={es.variables.value}
          masked={valueEditor.isSecret || valueEditor.isProtected}
        />
        <div className="flex flex-wrap gap-4">
          <SecurityFlags editor={valueEditor} />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(event) => setEnabled(event.target.checked)}
            />
            {es.variables.enabled}
          </label>
        </div>
        {saveError && (
          <p role="alert" className="text-xs text-method-delete">
            {saveError}
          </p>
        )}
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
