import { useMemo, useState, type FormEvent } from 'react';
import {
  DEFAULT_ENVIRONMENT_COLOR,
  type CollectionColor,
} from '../../core/collections/collection-color';
import {
  InitialVariables,
  firstKeptOrigin,
  isEnvironmentNameTaken,
  planRebase,
} from '../../core/environments/environment-setup';
import { es } from '../../i18n/es';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { RichText } from '../../ui/RichText';
import { EnvironmentColorPicker } from './EnvironmentColorPicker';
import { InitialVariablesChoice } from './InitialVariablesChoice';

const FIRST_ENVIRONMENT_NAME = 'qa';
const FORM_ID = 'new-environment';
const DIALOG_WIDTH_REM = 36.25;
const INPUT_CLASS =
  'rounded-md border border-border bg-field px-2.5 py-[7px] text-fg focus:border-accent focus:outline-none';
const FIELD_CLASS = 'flex flex-col gap-[5px] text-fg-muted';

interface NewEnvironmentDialogProps {
  collectionId: string;
  onClose: () => void;
  onCreated?: (environmentId: string) => void;
}

/** SPEC §3.6: creates an environment from the selector, with what the design offers to start it. */
export function NewEnvironmentDialog({
  collectionId,
  onClose,
  onCreated,
}: NewEnvironmentDialogProps) {
  const { data, workspace } = useStores();
  const collection = useCollectionData((state) =>
    state.collections.find((candidate) => candidate.id === collectionId),
  );
  const content = useCollectionData((state) => state.contents[collectionId]);
  const activeId = useWorkspace((state) => getActiveEnvironmentId(state.workspace, collectionId));
  const environments = content?.environments ?? [];
  const isFirst = environments.length === 0;
  const source = environments.find((environment) => environment.id === activeId) ?? environments[0];

  const [name, setName] = useState(isFirst ? FIRST_ENVIRONMENT_NAME : '');
  const [color, setColor] = useState<CollectionColor>(DEFAULT_ENVIRONMENT_COLOR);
  const [baseUrl, setBaseUrl] = useState('');
  const [initialVariables, setInitialVariables] = useState(InitialVariables.Names);
  const [rebase, setRebase] = useState(true);
  const [activate, setActivate] = useState(true);
  const [failed, setFailed] = useState(false);

  const rebasePlan = useMemo(
    () => planRebase(isFirst ? (content?.endpoints ?? []) : [], baseUrl.trim()),
    [isFirst, content?.endpoints, baseUrl],
  );
  const sourceVariableCount =
    content?.variables.filter((variable) => variable.environmentId === source?.id).length ?? 0;
  const nameTaken = isEnvironmentNameTaken(
    environments.map((environment) => environment.name),
    name,
  );
  const canSubmit = name.trim() !== '' && !nameTaken;
  const form = es.environments.form;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    try {
      const id = await data.getState().createEnvironmentWithSetup(collectionId, {
        name,
        color,
        baseUrl,
        copyFromId: source?.id ?? null,
        initialVariables,
        rebaseEndpoints: rebase && rebasePlan.updates.length > 0,
      });
      if (activate) await workspace.getState().setActiveEnvironment(collectionId, id);
      onCreated?.(id);
      onClose();
    } catch (error) {
      console.error('Could not create the environment', error);
      setFailed(true);
    }
  };

  return (
    <Dialog
      title={form.title}
      subtitle={form.inCollection(collection?.name ?? '')}
      widthRem={DIALOG_WIDTH_REM}
      footer={
        <>
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button type="submit" form={FORM_ID} variant="primary" disabled={!canSubmit}>
            {form.submit}
          </Button>
        </>
      }
      onClose={onClose}
    >
      <form id={FORM_ID} onSubmit={(event) => void submit(event)} className="flex flex-col gap-3.5">
        {isFirst && (
          <p className="rounded-md border border-border px-2.5 py-2 leading-[18px]">
            <RichText text={form.firstNote} />
          </p>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3.5">
          <label className={FIELD_CLASS}>
            {es.environments.name}
            <input
              autoFocus
              value={name}
              placeholder={form.namePlaceholder}
              aria-invalid={nameTaken}
              className={INPUT_CLASS}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <EnvironmentColorPicker value={color} onChange={setColor} />
        </div>
        {nameTaken && (
          <p role="alert" className="-mt-2 text-xs text-method-delete">
            {form.nameTaken}
          </p>
        )}
        <label className={FIELD_CLASS}>
          {form.baseUrlOptional}
          <input
            value={baseUrl}
            placeholder={es.environments.baseUrlPlaceholder}
            className={`${INPUT_CLASS} font-mono text-[12.5px]`}
            onChange={(event) => setBaseUrl(event.target.value)}
          />
        </label>
        <p className="-mt-2 text-xs leading-[18px] text-fg-muted">
          {form.baseUrlExample}{' '}
          <span className="font-mono text-fg">
            {baseUrl.trim() || es.environments.baseUrlPlaceholder}
            <b>{form.examplePath}</b>
          </span>
        </p>
        {!isFirst && source && (
          <InitialVariablesChoice
            sourceName={source.name}
            sourceVariableCount={sourceVariableCount}
            value={initialVariables}
            onChange={setInitialVariables}
          />
        )}
        {rebasePlan.updates.length > 0 && (
          <label className="flex items-start gap-2 leading-[18px]">
            <input
              type="checkbox"
              checked={rebase}
              className="mt-0.5 accent-accent"
              onChange={(event) => setRebase(event.target.checked)}
            />
            <span>
              <RichText text={form.rebase(rebasePlan.updates.length)} />
              {rebasePlan.keptFull.length > 0 && (
                <>
                  <br />
                  <span className="text-xs text-fg-muted">
                    {form.rebaseKept(rebasePlan.keptFull.length, firstKeptOrigin(rebasePlan))}
                  </span>
                </>
              )}
            </span>
          </label>
        )}
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={activate}
            className="accent-accent"
            onChange={(event) => setActivate(event.target.checked)}
          />
          {form.activate}
        </label>
        {failed && (
          <p role="alert" className="text-xs text-method-delete">
            {form.createFailed}
          </p>
        )}
      </form>
    </Dialog>
  );
}
