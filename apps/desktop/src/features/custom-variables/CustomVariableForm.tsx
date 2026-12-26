import { useState, type FormEvent } from 'react';
import type { AffectedVariable } from '../../core/variables/collisions';
import type { CollectionScope, CustomTarget, CustomVariable } from '../../core/variables/types';
import { newId } from '../../data/local/sql';
import { es } from '../../i18n/es';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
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

function affectedDescription(key: string, item: AffectedVariable): string {
  return item.environmentName === null
    ? es.customVariables.overridesCollection(key, item.collectionName)
    : es.customVariables.overridesEnvironment(key, item.environmentName, item.collectionName);
}

interface CustomVariableFormProps {
  existing?: CustomVariable;
  targetCollections: TargetCollection[];
  scopes: CollectionScope[];
  onSaved: (id: string) => void;
  onCancel: () => void;
  onDelete?: () => void;
}

/** The detail side of the manager: creates a personal variable or edits the selected one. */
export function CustomVariableForm({
  existing,
  targetCollections,
  scopes,
  onSaved,
  onCancel,
  onDelete,
}: CustomVariableFormProps) {
  const { data } = useStores();
  const customVariables = useCollectionData((state) => state.customVariables);
  const [id] = useState(() => existing?.id ?? newId());
  const [key, setKey] = useState(existing?.key ?? '');
  const valueEditor = useVariableValue(id, existing, {
    name: existing?.key ?? '',
    location: es.customVariables.title,
  });
  const [saveError, setSaveError] = useState<string | null>(null);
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
  const heading = existing ? es.customVariables.editing(existing.key) : es.customVariables.newTitle;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    try {
      const stored = await valueEditor.build();
      await data.getState().saveCustomVariable({
        id,
        key: trimmedKey,
        ...stored,
        enabled: existing?.enabled ?? true,
        targets,
      });
      onSaved(id);
    } catch (error) {
      setSaveError(describeVaultError(error));
    }
  };

  return (
    <form
      noValidate
      aria-label={heading}
      onSubmit={(event) => void save(event)}
      className="flex flex-col gap-2.5"
    >
      <h3 className="font-semibold">{heading}</h3>
      <label className="flex flex-col gap-1 text-fg-muted">
        {es.variables.key}
        <input
          autoFocus={!existing}
          value={key}
          spellCheck={false}
          className="rounded-md border border-border-strong bg-field px-2 py-1.25 font-mono text-[12.5px] text-fg focus:border-accent focus:outline-none"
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
      </div>
      <TargetPicker targets={targets} collections={targetCollections} onChange={setTargets} />
      {trimmedKey !== '' && nameError && (
        <p role="alert" className="text-xs text-method-delete">
          {NAME_ERROR_MESSAGES[nameError]}
        </p>
      )}
      {conflictTarget && (
        <p role="alert" className="text-xs text-method-delete">
          {es.customVariables.conflict(trimmedKey, targetLabel(conflictTarget, targetCollections))}
        </p>
      )}
      {affected.length > 0 && (
        <div role="status" className="rounded-md border border-warn bg-warn/10 px-2.5 py-2">
          <p className="mb-0.5 font-semibold">
            {es.customVariables.overridesTitle(affected.length)}
          </p>
          <ul>
            {affected.map((item) => (
              <li key={`${item.collectionName}/${item.environmentName ?? ''}`}>
                · {affectedDescription(trimmedKey, item)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {saveError && (
        <p role="alert" className="text-xs text-method-delete">
          {saveError}
        </p>
      )}
      <div className="mt-1 flex items-center gap-2">
        {onDelete && (
          <button
            type="button"
            className="mr-auto text-method-delete hover:underline"
            onClick={onDelete}
          >
            {es.common.delete}
          </button>
        )}
        <span className="flex-1" />
        <Button onClick={onCancel}>{es.common.cancel}</Button>
        <Button type="submit" variant="primary" disabled={!canSave}>
          {affected.length > 0 ? es.variables.saveAnyway : es.common.save}
        </Button>
      </div>
    </form>
  );
}
