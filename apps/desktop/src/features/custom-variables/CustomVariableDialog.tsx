import { useState, type FormEvent } from 'react';
import type { AffectedVariable } from '../../core/variables/collisions';
import type { CollectionScope, CustomTarget, CustomVariable } from '../../core/variables/types';
import { newId } from '../../data/local/sql';
import { es } from '../../i18n/es';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { ProtectedValueInput } from '../vault/ProtectedValueInput';
import { SecurityFlags } from '../vault/SecurityFlags';
import { useVariableValue } from '../vault/use-variable-value';
import { describeVaultError } from '../vault/vault-error-message';
import { checkCustomVariable } from './custom-variable-validation';
import { TargetPicker } from './TargetPicker';
import { targetLabel, type TargetCollection } from './targets';

const NAME_ERROR_MESSAGES = {
  invalid: es.variables.nameInvalid,
  'no-targets': es.customVariables.noTargets,
};

function affectedLocation(item: AffectedVariable): string {
  return item.environmentName === null
    ? item.collectionName
    : `${item.collectionName} / ${item.environmentName}`;
}

interface CustomVariableDialogProps {
  existing?: CustomVariable;
  targetCollections: TargetCollection[];
  scopes: CollectionScope[];
  onClose: () => void;
}

export function CustomVariableDialog({
  existing,
  targetCollections,
  scopes,
  onClose,
}: CustomVariableDialogProps) {
  const { data } = useStores();
  const customVariables = useCollectionData((state) => state.customVariables);
  const [id] = useState(() => existing?.id ?? newId());
  const [key, setKey] = useState(existing?.key ?? '');
  const valueEditor = useVariableValue(id, existing, {
    name: existing?.key ?? '',
    location: es.customVariables.title,
  });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(existing?.enabled ?? true);
  const [targets, setTargets] = useState<CustomTarget[]>(existing?.targets ?? []);

  const trimmedKey = key.trim();
  const { nameError, conflictTarget, affected } = checkCustomVariable({
    id,
    key: trimmedKey,
    targets,
    existing: customVariables,
    scopes,
  });
  const canSave = trimmedKey !== '' && nameError === null && conflictTarget === null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    try {
      const stored = await valueEditor.build();
      await data.getState().saveCustomVariable({
        id,
        key: trimmedKey,
        ...stored,
        enabled,
        targets,
      });
      onClose();
    } catch (error) {
      setSaveError(describeVaultError(error));
    }
  };

  return (
    <Dialog
      title={existing ? es.customVariables.editTitle : es.customVariables.newTitle}
      onClose={onClose}
    >
      <form onSubmit={(event) => void save(event)} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          {es.variables.key}
          <input
            autoFocus
            value={key}
            className="rounded border border-border-strong bg-field px-2 py-1 font-mono"
            onChange={(event) => setKey(event.target.value)}
          />
        </label>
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
        <TargetPicker targets={targets} collections={targetCollections} onChange={setTargets} />
        {nameError && (
          <p role="alert" className="text-xs text-method-delete">
            {NAME_ERROR_MESSAGES[nameError]}
          </p>
        )}
        {conflictTarget && (
          <p role="alert" className="text-xs text-method-delete">
            {es.customVariables.conflict(
              trimmedKey,
              targetLabel(conflictTarget, targetCollections),
            )}
          </p>
        )}
        {affected.length > 0 && (
          <div role="status" className="rounded border border-border bg-bg p-2 text-xs">
            <p className="mb-1 font-semibold">{es.customVariables.overridesTitle}</p>
            <ul className="list-disc pl-4">
              {affected.map((item) => (
                <li key={affectedLocation(item)}>
                  {es.customVariables.overridesItem(
                    affectedLocation(item),
                    item.isSecret ? es.customVariables.hiddenValue : item.replacedValue,
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button type="submit" variant="primary" disabled={!canSave}>
            {affected.length > 0 ? es.variables.saveAnyway : es.common.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
