import { useEffect, useState } from 'react';
import type { CustomVariable } from '../../core/variables/types';
import { es } from '../../i18n/es';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { ProtectedCell } from '../vault/ProtectedCell';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Dialog } from '../../ui/Dialog';
import { CustomVariableDialog } from './CustomVariableDialog';
import { isTargetActive, targetLabel, type TargetCollection } from './targets';
import { useTargetData } from './use-target-data';

type Pending =
  { kind: 'edit'; variable?: CustomVariable } | { kind: 'delete'; variable: CustomVariable };

interface RowProps {
  variable: CustomVariable;
  targetCollections: TargetCollection[];
  onEdit: () => void;
  onDelete: () => void;
}

function CustomVariableRow({ variable, targetCollections, onEdit, onDelete }: RowProps) {
  const [revealed, setRevealed] = useState(false);
  const hidden = variable.isSecret && !revealed;

  return (
    <tr className="border-t border-border align-top">
      <td className="py-1 pr-2 font-mono">{variable.key}</td>
      <td className="max-w-48 truncate py-1 pr-2 font-mono">
        {variable.isProtected ? (
          <ProtectedCell sealed={variable.sealed} />
        ) : hidden ? (
          es.variables.masked
        ) : (
          variable.value
        )}
      </td>
      <td className="py-1 pr-2">
        <ul className="flex flex-wrap gap-1">
          {variable.targets.map((target) => {
            const active = isTargetActive(target, targetCollections);
            return (
              <li
                key={JSON.stringify(target)}
                title={active ? undefined : es.customVariables.inactiveHint}
                className={`rounded bg-bg px-2 text-xs ${active ? '' : 'opacity-50'}`}
              >
                {targetLabel(target, targetCollections)}
                {!active && ` (${es.customVariables.inactive})`}
              </li>
            );
          })}
        </ul>
      </td>
      <td className="py-1 text-right">
        {variable.isSecret && !variable.isProtected && (
          <Button onClick={() => setRevealed(!revealed)}>
            {revealed ? es.variables.hide : es.variables.reveal}
            <span className="sr-only">: {variable.key}</span>
          </Button>
        )}{' '}
        <Button onClick={onEdit}>
          {es.variables.edit}
          <span className="sr-only">: {variable.key}</span>
        </Button>{' '}
        <Button variant="danger" onClick={onDelete}>
          {es.common.delete}
          <span className="sr-only">: {variable.key}</span>
        </Button>
      </td>
    </tr>
  );
}

export function CustomVariablesManager({ onClose }: { onClose: () => void }) {
  const { data } = useStores();
  const customVariables = useCollectionData((state) => state.customVariables);
  const { ready, targetCollections, scopes } = useTargetData();
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    void data.getState().loadAllContents();
  }, [data]);

  const deleteVariable = async (variable: CustomVariable) => {
    await data.getState().deleteCustomVariable(variable);
    setPending(null);
  };

  return (
    <Dialog
      wide
      title={es.customVariables.title}
      onClose={onClose}
      footer={<Button onClick={onClose}>{es.common.close}</Button>}
    >
      <div className="flex flex-col gap-3">
        <p className="text-fg-muted">{es.customVariables.intro}</p>
        {ready && customVariables.length === 0 && (
          <p className="text-fg-muted">{es.customVariables.empty}</p>
        )}
        {ready && customVariables.length > 0 && (
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-fg-muted">
              <tr>
                <th>{es.customVariables.columns.name}</th>
                <th>{es.customVariables.columns.value}</th>
                <th>{es.customVariables.columns.targets}</th>
                <th className="text-right">{es.customVariables.columns.actions}</th>
              </tr>
            </thead>
            <tbody>
              {customVariables.map((variable) => (
                <CustomVariableRow
                  key={variable.id}
                  variable={variable}
                  targetCollections={targetCollections}
                  onEdit={() => setPending({ kind: 'edit', variable })}
                  onDelete={() => setPending({ kind: 'delete', variable })}
                />
              ))}
            </tbody>
          </table>
        )}
        <div>
          <Button disabled={!ready} onClick={() => setPending({ kind: 'edit' })}>
            {es.customVariables.add}
          </Button>
        </div>
      </div>
      {pending?.kind === 'edit' && (
        <CustomVariableDialog
          key={pending.variable?.id ?? 'new'}
          existing={pending.variable}
          targetCollections={targetCollections}
          scopes={scopes}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'delete' && (
        <ConfirmDialog
          title={es.customVariables.deleteTitle}
          message={es.customVariables.deleteMessage(pending.variable.key)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteVariable(pending.variable)}
          onClose={() => setPending(null)}
        />
      )}
    </Dialog>
  );
}
