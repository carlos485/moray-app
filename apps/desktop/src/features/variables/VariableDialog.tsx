import { useId, type FormEvent } from 'react';
import { joinNames } from '../../core/format/list';
import { VariableKind } from '../../core/variables/kind';
import { placeholderPlace, previewWith } from '../../core/variables/missing';
import { es } from '../../i18n/es';
import { useWorkspace } from '../../state/stores-context';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { LockIcon } from '../../ui/LockIcon';
import { RadioCards, type RadioCard } from '../../ui/RadioCards';
import { TargetPicker } from '../custom-variables/TargetPicker';
import { ProtectedValueInput } from '../vault/ProtectedValueInput';
import { useVariableForm, type VariableFormOptions, type VariableLevel } from './use-variable-form';

const DIALOG_WIDTH_REM = 45;
const INPUT_CLASS =
  'rounded-md border border-border-strong bg-field px-2.5 py-1.75 font-mono text-[12.5px] text-fg focus:border-accent focus:outline-none';

const KIND_CARDS: readonly RadioCard<VariableKind>[] = [
  { value: VariableKind.Normal, ...es.variables.kindCards.normal },
  { value: VariableKind.Secret, ...es.variables.kindCards.secret },
  { value: VariableKind.Protected, ...es.variables.kindCards.protected, icon: <LockIcon /> },
];

function levelCards(hasEnvironments: boolean): RadioCard<VariableLevel>[] {
  const levels: VariableLevel[] = hasEnvironments
    ? ['collection', 'environment', 'personal']
    : ['collection', 'personal'];
  return levels.map((value) => ({ value, ...es.variables.levelCards[value] }));
}

function OriginBanner({ origin }: { origin: NonNullable<VariableFormOptions['origin']> }) {
  const place = placeholderPlace(origin.endpoint, origin.name) ?? 'url';
  return (
    <p className="flex items-center gap-2 rounded-md border border-border bg-sidebar px-3 py-2">
      <span className="font-mono text-method-delete">{`{{${origin.name}}}`}</span>
      <span>{es.variables.usedIn(origin.endpoint.name, es.variables.places[place])}</span>
    </p>
  );
}

function dialogTitle({ existing, origin }: VariableFormOptions): string {
  if (existing) return es.variables.editTitle;
  return origin ? es.variables.createTitle : es.variables.newTitle;
}

function submitLabel({ existing, origin }: VariableFormOptions): string {
  if (existing) return es.common.save;
  return origin ? es.variables.createAndApply : es.variables.create;
}

type VariableDialogProps = VariableFormOptions & { onClose: () => void };

export function VariableDialog({ onClose, ...options }: VariableDialogProps) {
  const { collection, content, existing, origin } = options;
  const form = useVariableForm(options);
  const activeEnvironmentId = useWorkspace((state) =>
    getActiveEnvironmentId(state.workspace, collection.id),
  );
  const hintId = useId();
  const copy = es.variables;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await form.save()) onClose();
  };

  return (
    <Dialog flush widthRem={DIALOG_WIDTH_REM} title={dialogTitle(options)} onClose={onClose}>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <div className="flex max-h-[62vh] flex-col gap-3.25 overflow-y-auto p-4">
          {origin && <OriginBanner origin={origin} />}
          <div className="grid grid-cols-2 items-start gap-3">
            <div className="flex flex-col gap-1.25 text-fg-muted">
              <span aria-hidden="true">{copy.key}</span>
              <input
                autoFocus
                value={form.key}
                aria-label={copy.key}
                aria-describedby={hintId}
                aria-invalid={form.problem !== null}
                spellCheck={false}
                className={INPUT_CLASS}
                onChange={(event) => form.setKey(event.target.value)}
              />
              <span id={hintId} className="text-[11.5px]">
                {copy.nameHint}
              </span>
            </div>
            <ProtectedValueInput
              controller={form.valueEditor.controller}
              label={copy.value}
              masked={form.kind !== VariableKind.Normal}
              emphasized={form.kind === VariableKind.Protected}
            />
          </div>
          {!existing && (
            <RadioCards
              label={copy.definedIn}
              options={levelCards(content.environments.length > 0)}
              value={form.level}
              onChange={form.setLevel}
            />
          )}
          {!existing && form.level === 'environment' && (
            <label className="flex items-center gap-2.5 text-fg-muted">
              {copy.environment}
              <select
                value={form.chosenEnvironment ?? ''}
                className="rounded-md border border-border-strong bg-field px-2.25 py-1.25 text-fg"
                onChange={(event) => form.setChosenEnvironment(event.target.value)}
              >
                {content.environments.map((environment) => (
                  <option key={environment.id} value={environment.id}>
                    {environment.id === activeEnvironmentId
                      ? copy.activeOption(environment.name)
                      : environment.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {form.otherEnvironments.length > 0 && (
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                className="accent-accent"
                checked={form.alsoElsewhere}
                onChange={(event) => form.setAlsoElsewhere(event.target.checked)}
              />
              {copy.alsoCreateIn(joinNames(form.otherEnvironments.map(({ name }) => name)))}
            </label>
          )}
          {!existing && form.level === 'personal' && (
            <TargetPicker
              targets={form.targets}
              collections={form.targetCollections}
              onChange={form.setTargets}
            />
          )}
          <RadioCards
            label={copy.type}
            options={KIND_CARDS}
            value={form.kind}
            onChange={(kind) => void form.setKind(kind)}
          />
          {form.problem && (
            <p role="alert" className="text-xs text-method-delete">
              {form.problem}
            </p>
          )}
          {form.notes.length > 0 && (
            <div role="status" className="rounded-md border border-warn bg-warn/10 px-2.5 py-2">
              {form.notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </div>
          )}
          {form.kind === VariableKind.Protected && (
            <p className="flex items-start gap-2 rounded-md border border-border px-2.5 py-2">
              <span className="pt-0.5 text-accent">
                <LockIcon />
              </span>
              {copy.protectedNote}
            </p>
          )}
          {origin && placeholderPlace(origin.endpoint, origin.name) === 'url' && (
            <p role="status" className="rounded-md border border-border bg-sidebar px-2.5 py-2">
              {copy.preview}{' '}
              <span className="font-mono break-all">
                {previewWith(
                  origin.endpoint.url,
                  origin.name,
                  form.valueEditor.controller.value,
                  form.kind !== VariableKind.Normal,
                  origin.variables,
                )}
              </span>
            </p>
          )}
          {form.saveError && (
            <p role="alert" className="text-xs text-method-delete">
              {form.saveError}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 border-t border-border px-4 py-3">
          <label className="mr-auto flex items-center gap-1.5">
            <input
              type="checkbox"
              className="accent-accent"
              checked={form.enabled}
              onChange={(event) => form.setEnabled(event.target.checked)}
            />
            {copy.activeLabel}
          </label>
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button type="submit" variant="primary" disabled={!form.canSave}>
            {submitLabel(options)}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
