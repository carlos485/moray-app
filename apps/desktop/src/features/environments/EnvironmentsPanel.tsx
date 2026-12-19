import { useState } from 'react';
import type { EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useStores } from '../../state/stores-context';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Dialog } from '../../ui/Dialog';
import { TextPromptDialog } from '../../ui/TextPromptDialog';
import { useEditorContext } from '../endpoint-editor/use-editor-context';
import { CollectionAuthForm } from './CollectionAuthForm';
import { EnvironmentForm } from './EnvironmentForm';

type Selection = { kind: 'collection' } | { kind: 'environment'; id: string };
type Pending = { kind: 'create' } | { kind: 'delete'; environment: EnvironmentRecord };

const LIST_ITEM_CLASS = 'flex-1 truncate rounded px-2 py-1 text-left text-sm';

interface EnvironmentsPanelProps {
  collectionId: string;
  content: CollectionContent;
  onClose: () => void;
}

export function EnvironmentsPanel({ collectionId, content, onClose }: EnvironmentsPanelProps) {
  const { data, workspace } = useStores();
  const collection = useCollectionData(
    (state) => state.collections.find((candidate) => candidate.id === collectionId) ?? null,
  );
  const { variableInfo } = useEditorContext(collectionId, content);
  const [selection, setSelection] = useState<Selection>({ kind: 'collection' });
  const [pending, setPending] = useState<Pending | null>(null);

  const selected =
    selection.kind === 'environment'
      ? content.environments.find((environment) => environment.id === selection.id)
      : undefined;

  const createEnvironment = async (name: string) => {
    const id = await data.getState().createEnvironment(collectionId, name);
    setSelection({ kind: 'environment', id });
    setPending(null);
  };

  const deleteEnvironment = async (environment: EnvironmentRecord) => {
    await data.getState().deleteEnvironment(environment);
    const activeId = getActiveEnvironmentId(workspace.getState().workspace, collectionId);
    if (activeId === environment.id) {
      await workspace.getState().setActiveEnvironment(collectionId, null);
    }
    setSelection({ kind: 'collection' });
    setPending(null);
  };

  return (
    <Dialog
      wide
      title={es.environments.panelTitle}
      onClose={onClose}
      footer={<Button onClick={onClose}>{es.common.close}</Button>}
    >
      <div className="flex min-h-80 gap-4">
        <nav aria-label={es.environments.list} className="flex w-56 shrink-0 flex-col gap-1">
          <button
            type="button"
            aria-current={selection.kind === 'collection'}
            className={`${LIST_ITEM_CLASS} ${selection.kind === 'collection' ? 'bg-sidebar' : 'hover:bg-sidebar'}`}
            onClick={() => setSelection({ kind: 'collection' })}
          >
            {es.environments.collectionEntry}
          </button>
          {content.environments.map((environment, index) => (
            <div key={environment.id} className="flex items-center gap-1">
              <button
                type="button"
                aria-current={selected?.id === environment.id}
                className={`${LIST_ITEM_CLASS} ${selected?.id === environment.id ? 'bg-sidebar' : 'hover:bg-sidebar'}`}
                onClick={() => setSelection({ kind: 'environment', id: environment.id })}
              >
                {environment.name}
              </button>
              <button
                type="button"
                aria-label={`${es.environments.moveUp}: ${environment.name}`}
                disabled={index === 0}
                className="px-1 text-fg-muted hover:text-fg disabled:opacity-30"
                onClick={() => void data.getState().moveEnvironment(environment, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`${es.environments.moveDown}: ${environment.name}`}
                disabled={index === content.environments.length - 1}
                className="px-1 text-fg-muted hover:text-fg disabled:opacity-30"
                onClick={() => void data.getState().moveEnvironment(environment, 1)}
              >
                ↓
              </button>
            </div>
          ))}
          {content.environments.length === 0 && (
            <p className="px-2 text-xs text-fg-muted">{es.environments.empty}</p>
          )}
          <Button className="mt-2" onClick={() => setPending({ kind: 'create' })}>
            {es.environments.add}
          </Button>
        </nav>
        <section className="min-w-0 flex-1">
          {selection.kind === 'collection' && collection && (
            <CollectionAuthForm
              auth={collection.auth}
              variableInfo={variableInfo}
              onSave={(auth) => data.getState().saveCollectionAuth(collectionId, auth)}
            />
          )}
          {selected && (
            <div className="flex flex-col gap-4">
              <EnvironmentForm
                key={selected.id}
                environment={selected}
                variableInfo={variableInfo}
                onSave={(environment) => data.getState().saveEnvironment(environment)}
              />
              <div>
                <Button
                  variant="danger"
                  onClick={() => setPending({ kind: 'delete', environment: selected })}
                >
                  {es.environments.delete}
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>
      {pending?.kind === 'create' && (
        <TextPromptDialog
          title={es.environments.add}
          label={es.environments.newName}
          submitLabel={es.common.create}
          onSubmit={(name) => void createEnvironment(name)}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog
          title={es.environments.deleteTitle}
          message={es.environments.deleteMessage(pending.environment.name)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteEnvironment(pending.environment)}
          onClose={() => setPending(null)}
        />
      )}
    </Dialog>
  );
}
