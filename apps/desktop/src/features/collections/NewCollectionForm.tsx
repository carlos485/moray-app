import { useState, type FormEvent, type ReactNode } from 'react';
import { COLLECTION_COLORS, type CollectionColor } from '../../core/collections/collection-color';
import {
  createEnvironmentDraft,
  createNewCollectionDraft,
  protectedValuesToSeal,
  toImportedCollection,
  validateNewCollection,
  type EnvironmentDraft,
  type NewCollectionDraft,
} from '../../core/collections/new-collection';
import type { SealedValue } from '../../core/vault/types';
import { newId } from '../../data/local/sql';
import { VaultError } from '../../data/vault/vault-client';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';
import type { VaultStoreApi } from '../../state/vault-store';
import { describeVaultError } from '../vault/vault-error-message';
import { Button } from '../../ui/Button';
import { COLLECTION_COLOR_HEX } from '../../ui/collection-colors';
import type { FormParts } from '../../ui/form-parts';
import { NewCollectionVariables } from './NewCollectionVariables';
import { useCreateCollection } from './use-create-collection';

const FORM_ID = 'new-collection-form';
const INPUT_CLASS =
  'rounded-md border border-border-strong bg-field px-2.5 py-1.5 text-fg focus:border-accent focus:outline-none';
const ENVIRONMENT_INPUT_CLASS = `${INPUT_CLASS} font-mono text-[12.5px]`;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.25 text-fg-muted">
      {label}
      {children}
    </label>
  );
}

function ColorPicker({
  value,
  onChange,
}: {
  value: CollectionColor;
  onChange: (color: CollectionColor) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-fg-muted">{es.newCollection.color}</span>
      <div role="radiogroup" aria-label={es.newCollection.color} className="flex gap-2.5">
        {COLLECTION_COLORS.map((color) => (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={color === value}
            aria-label={es.newCollection.colors[color]}
            title={es.newCollection.colors[color]}
            className={`size-6 rounded-full border-2 ${color === value ? 'border-fg' : 'border-transparent'}`}
            style={{ backgroundColor: COLLECTION_COLOR_HEX[color] }}
            onClick={() => onChange(color)}
          />
        ))}
      </div>
    </div>
  );
}

function EnvironmentRow({
  environment,
  onChange,
  onRemove,
}: {
  environment: EnvironmentDraft;
  onChange: (next: EnvironmentDraft) => void;
  onRemove: () => void;
}) {
  const copy = es.newCollection;
  return (
    <>
      <input
        type="checkbox"
        checked={environment.enabled}
        aria-label={copy.useEnvironment(environment.name)}
        className="cursor-pointer accent-accent"
        onChange={(event) => onChange({ ...environment, enabled: event.target.checked })}
      />
      <input
        value={environment.name}
        aria-label={copy.environmentName}
        className={ENVIRONMENT_INPUT_CLASS}
        onChange={(event) => onChange({ ...environment, name: event.target.value })}
      />
      <input
        value={environment.baseUrl}
        aria-label={copy.baseUrl(environment.name)}
        placeholder={copy.baseUrlPlaceholder}
        spellCheck={false}
        className={ENVIRONMENT_INPUT_CLASS}
        onChange={(event) => onChange({ ...environment, baseUrl: event.target.value })}
      />
      <button
        type="button"
        aria-label={copy.removeEnvironment(environment.name)}
        className="text-fg-muted hover:text-fg"
        onClick={onRemove}
      >
        ×
      </button>
    </>
  );
}

/**
 * Protected values are encrypted before anything is written: the vault asks to be created or
 * unlocked if needed, and the collection is not created when the user gives up (SPEC §5.6).
 */
async function sealProtectedValues(
  vault: VaultStoreApi,
  draft: NewCollectionDraft,
): Promise<Record<string, SealedValue>> {
  const toSeal = protectedValuesToSeal(draft);
  if (toSeal.length === 0) return {};
  if (!(await vault.getState().requestAccess('session'))) {
    throw new VaultError({ kind: 'locked' });
  }
  const sealed: Record<string, SealedValue> = {};
  for (const variable of toSeal) {
    sealed[variable.id] = await vault.getState().encrypt(variable.id, variable.value);
  }
  return sealed;
}

interface NewCollectionFormProps {
  submitLabel: string;
  onCreated: () => void;
  children: (parts: FormParts) => ReactNode;
}

export function NewCollectionForm({ submitLabel, onCreated, children }: NewCollectionFormProps) {
  const createCollection = useCreateCollection();
  const { vault } = useStores();
  const [draft, setDraft] = useState<NewCollectionDraft>(() => createNewCollectionDraft(newId));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = es.newCollection;

  const update = (patch: Partial<NewCollectionDraft>) => setDraft({ ...draft, ...patch });
  const changeEnvironment = (next: EnvironmentDraft) =>
    update({
      environments: draft.environments.map((item) => (item.id === next.id ? next : item)),
    });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = validateNewCollection(draft);
    if (problem) {
      setError(copy.problems[problem]);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const sealedById = await sealProtectedValues(vault, draft);
      await createCollection(toImportedCollection(draft, sealedById), draft.createFirstEndpoint);
      onCreated();
    } catch (failure: unknown) {
      console.error('Could not create the collection', failure);
      setError(failure instanceof VaultError ? describeVaultError(failure) : copy.failed);
      setBusy(false);
    }
  };

  return children({
    body: (
      <form
        id={FORM_ID}
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(event) => void submit(event)}
      >
        <Field label={copy.name}>
          <input
            autoFocus
            value={draft.name}
            className={INPUT_CLASS}
            onChange={(event) => update({ name: event.target.value })}
          />
        </Field>
        <Field label={copy.description}>
          <input
            value={draft.description}
            placeholder={copy.descriptionPlaceholder}
            className={INPUT_CLASS}
            onChange={(event) => update({ description: event.target.value })}
          />
        </Field>
        <ColorPicker value={draft.color} onChange={(color) => update({ color })} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 flex items-baseline gap-2 text-fg-muted">
            {copy.environments}
            <span className="text-xs">{copy.environmentsHint}</span>
          </legend>
          <div className="grid grid-cols-[auto_110px_minmax(0,1fr)_28px] items-center gap-2">
            {draft.environments.map((environment) => (
              <EnvironmentRow
                key={environment.id}
                environment={environment}
                onChange={changeEnvironment}
                onRemove={() =>
                  update({
                    environments: draft.environments.filter((item) => item.id !== environment.id),
                  })
                }
              />
            ))}
          </div>
          <Button
            className="self-start border border-dashed border-border-strong"
            onClick={() =>
              update({ environments: [...draft.environments, createEnvironmentDraft(newId())] })
            }
          >
            {copy.addEnvironment}
          </Button>
        </fieldset>
        <NewCollectionVariables
          variables={draft.variables}
          onChange={(variables) => update({ variables })}
        />
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={draft.createFirstEndpoint}
            className="accent-accent"
            onChange={(event) => update({ createFirstEndpoint: event.target.checked })}
          />
          {copy.firstEndpoint}
        </label>
        {error && (
          <p role="alert" className="text-method-delete">
            {error}
          </p>
        )}
      </form>
    ),
    submit: (
      <Button type="submit" form={FORM_ID} variant="primary" disabled={busy}>
        {busy ? es.auth.working : submitLabel}
      </Button>
    ),
  });
}
