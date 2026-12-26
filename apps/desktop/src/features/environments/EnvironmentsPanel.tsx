import { useState, type FormEvent } from 'react';
import { shortcutLabel } from '../../core/shortcuts/shortcuts';
import type { EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Dialog } from '../../ui/Dialog';
import { useEditorContext } from '../endpoint-editor/use-editor-context';
import { CollectionAuthForm } from './CollectionAuthForm';
import { EnvironmentForm } from './EnvironmentForm';
import { EnvironmentList, type EnvironmentSelection } from './EnvironmentList';
import { EnvironmentVariables } from './EnvironmentVariables';
import { NewEnvironmentDialog } from './NewEnvironmentDialog';
import { useEnvironmentDrafts } from './use-environment-drafts';

const PANEL_WIDTH_REM = 66;
const FORM_ID = 'environments';

type Pending = { kind: 'create' } | { kind: 'delete'; environment: EnvironmentRecord };

interface EnvironmentsPanelProps {
  collectionId: string;
  content: CollectionContent;
  onClose: () => void;
  /** Shown instead of the active environment when something points at one. */
  initialEnvironmentId?: string;
}

export function EnvironmentsPanel({
  collectionId,
  content,
  onClose,
  initialEnvironmentId,
}: EnvironmentsPanelProps) {
  const { data, workspace } = useStores();
  const collection = useCollectionData(
    (state) => state.collections.find((candidate) => candidate.id === collectionId) ?? null,
  );
  const activeId = useWorkspace((state) => getActiveEnvironmentId(state.workspace, collectionId));
  const { variableInfo } = useEditorContext(collectionId, content);
  const drafts = useEnvironmentDrafts(collection, content.environments);
  const [selection, setSelection] = useState<EnvironmentSelection>(
    initialEnvironmentId ?? activeId ?? content.environments[0]?.id ?? null,
  );
  const [pending, setPending] = useState<Pending | null>(null);
  const copy = es.environments;

  if (!collection || !drafts.collectionAuth) return null;
  const selected = content.environments.find((environment) => environment.id === selection);

  const deleteEnvironment = async (environment: EnvironmentRecord) => {
    await data.getState().deleteEnvironment(environment);
    if (activeId === environment.id) {
      await workspace.getState().setActiveEnvironment(collectionId, null);
    }
    setSelection(null);
    setPending(null);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!drafts.isValid) return;
    await drafts.save();
    onClose();
  };

  return (
    <>
      <Dialog
        flush
        widthRem={PANEL_WIDTH_REM}
        title={copy.windowTitle(collection.name)}
        aside={shortcutLabel('environments')}
        onClose={onClose}
        footer={
          <>
            {selected && (
              <Button
                className="mr-auto text-method-delete"
                onClick={() => setPending({ kind: 'delete', environment: selected })}
              >
                {copy.delete}
              </Button>
            )}
            <Button onClick={onClose}>{es.common.cancel}</Button>
            <Button type="submit" form={FORM_ID} variant="primary" disabled={!drafts.isValid}>
              {es.common.save}
            </Button>
          </>
        }
      >
        <div className="flex h-[36rem] max-h-[62vh]">
          <EnvironmentList
            environments={content.environments}
            selected={selected?.id ?? null}
            onSelect={setSelection}
            onCreate={() => setPending({ kind: 'create' })}
          />
          <div className="min-w-0 flex-1 overflow-y-auto px-4 py-3.5">
            <form id={FORM_ID} onSubmit={(event) => void submit(event)} />
            {selected ? (
              <EnvironmentForm
                key={selected.id}
                draft={drafts.valueOf(selected)}
                inheritedType={collection.auth.type}
                nameTaken={drafts.isNameTaken(selected)}
                variableInfo={variableInfo}
                onChange={(draft) => drafts.change(selected.id, draft)}
              >
                <EnvironmentVariables
                  collection={collection}
                  content={content}
                  environment={selected}
                />
              </EnvironmentForm>
            ) : (
              <CollectionAuthForm
                auth={drafts.collectionAuth}
                variableInfo={variableInfo}
                onChange={drafts.changeCollectionAuth}
              />
            )}
          </div>
        </div>
      </Dialog>
      {pending?.kind === 'create' && (
        <NewEnvironmentDialog
          collectionId={collectionId}
          onCreated={setSelection}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog
          title={copy.deleteTitle}
          message={copy.deleteMessage(pending.environment.name)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteEnvironment(pending.environment)}
          onClose={() => setPending(null)}
        />
      )}
    </>
  );
}
