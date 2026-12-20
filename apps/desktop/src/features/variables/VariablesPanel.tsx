import { useState } from 'react';
import type { VariableRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { ProtectedCell } from '../vault/ProtectedCell';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Dialog } from '../../ui/Dialog';
import { VariableDialog } from './VariableDialog';
import { VariablesSummary } from './VariablesSummary';

const COLLECTION_SCOPE = '';

type View = 'list' | 'summary';
const VIEWS: { id: View; label: string }[] = [
  { id: 'list', label: es.variables.viewList },
  { id: 'summary', label: es.variables.viewSummary },
];

type Pending =
  { kind: 'edit'; variable?: VariableRecord } | { kind: 'delete'; variable: VariableRecord };

interface VariableRowProps {
  variable: VariableRecord;
  onToggleEnabled: (variable: VariableRecord) => void;
  onEdit: (variable: VariableRecord) => void;
  onDelete: (variable: VariableRecord) => void;
}

function VariableRow({ variable, onToggleEnabled, onEdit, onDelete }: VariableRowProps) {
  const [revealed, setRevealed] = useState(false);
  const hidden = variable.isSecret && !revealed;

  return (
    <tr className="border-t border-border">
      <td className="py-1 pr-2">
        <input
          type="checkbox"
          aria-label={`${es.variables.enabled}: ${variable.key}`}
          checked={variable.enabled}
          onChange={() => onToggleEnabled(variable)}
        />
      </td>
      <td className="py-1 pr-2 font-mono">{variable.key}</td>
      <td className="max-w-64 truncate py-1 pr-2 font-mono">
        {variable.isProtected ? (
          <ProtectedCell sealed={variable.sealed} />
        ) : hidden ? (
          es.variables.masked
        ) : (
          variable.value
        )}
      </td>
      <td className="py-1 text-right">
        {variable.isSecret && !variable.isProtected && (
          <Button onClick={() => setRevealed(!revealed)}>
            {revealed ? es.variables.hide : es.variables.reveal}
            <span className="sr-only">: {variable.key}</span>
          </Button>
        )}{' '}
        <Button onClick={() => onEdit(variable)}>
          {es.variables.edit}
          <span className="sr-only">: {variable.key}</span>
        </Button>{' '}
        <Button variant="danger" onClick={() => onDelete(variable)}>
          {es.common.delete}
          <span className="sr-only">: {variable.key}</span>
        </Button>
      </td>
    </tr>
  );
}

interface VariablesPanelProps {
  collectionId: string;
  content: CollectionContent;
  onClose: () => void;
}

export function VariablesPanel({ collectionId, content, onClose }: VariablesPanelProps) {
  const { data } = useStores();
  const collection = useCollectionData(
    (state) => state.collections.find((candidate) => candidate.id === collectionId) ?? null,
  );
  const [view, setView] = useState<View>('list');
  const [scope, setScope] = useState(COLLECTION_SCOPE);
  const [pending, setPending] = useState<Pending | null>(null);

  const environmentId = scope === COLLECTION_SCOPE ? null : scope;
  const variables = content.variables.filter(
    (variable) => variable.environmentId === environmentId,
  );

  const deleteVariable = async (variable: VariableRecord) => {
    await data.getState().deleteVariable(variable);
    setPending(null);
  };

  return (
    <Dialog
      wide
      title={es.variables.panelTitle}
      onClose={onClose}
      footer={<Button onClick={onClose}>{es.common.close}</Button>}
    >
      <div
        role="tablist"
        aria-label={es.variables.views}
        className="mb-3 flex gap-1 border-b border-border"
      >
        {VIEWS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={view === id}
            className={`-mb-px border-b-2 px-3 py-1.5 text-sm ${
              view === id
                ? 'border-accent text-fg'
                : 'border-transparent text-fg-muted hover:text-fg'
            }`}
            onClick={() => setView(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {view === 'summary' && <VariablesSummary collectionId={collectionId} content={content} />}
      {view === 'list' && (
        <div className="flex flex-col gap-3">
          <label className="flex items-center gap-2">
            {es.variables.scope}
            <select
              value={scope}
              className="rounded border border-border-strong bg-field px-2 py-1"
              onChange={(event) => setScope(event.target.value)}
            >
              <option value={COLLECTION_SCOPE}>{es.variables.collection}</option>
              {content.environments.map((environment) => (
                <option key={environment.id} value={environment.id}>
                  {environment.name}
                </option>
              ))}
            </select>
          </label>
          {variables.length === 0 ? (
            <p className="text-fg-muted">{es.variables.empty}</p>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {variables.map((variable) => (
                  <VariableRow
                    key={variable.id}
                    variable={variable}
                    onToggleEnabled={(target) =>
                      void data.getState().saveVariable({ ...target, enabled: !target.enabled })
                    }
                    onEdit={(target) => setPending({ kind: 'edit', variable: target })}
                    onDelete={(target) => setPending({ kind: 'delete', variable: target })}
                  />
                ))}
              </tbody>
            </table>
          )}
          <div>
            <Button onClick={() => setPending({ kind: 'edit' })}>{es.variables.add}</Button>
          </div>
        </div>
      )}
      {pending?.kind === 'edit' && collection && (
        <VariableDialog
          key={pending.variable?.id ?? 'new'}
          collection={collection}
          content={content}
          environmentId={environmentId}
          existing={pending.variable}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog
          title={es.variables.deleteTitle}
          message={es.variables.deleteMessage(pending.variable.key)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteVariable(pending.variable)}
          onClose={() => setPending(null)}
        />
      )}
    </Dialog>
  );
}
