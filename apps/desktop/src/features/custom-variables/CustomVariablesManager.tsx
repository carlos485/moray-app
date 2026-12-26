import { useEffect, useState } from 'react';
import type { CustomVariable } from '../../core/variables/types';
import { es } from '../../i18n/es';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Dialog } from '../../ui/Dialog';
import { CustomVariableForm } from './CustomVariableForm';
import { CustomVariableTable } from './CustomVariableTable';
import { useTargetData } from './use-target-data';

const PANEL_WIDTH_REM = 68;
const NEW_VARIABLE = 'new';

export function CustomVariablesManager({ onClose }: { onClose: () => void }) {
  const { data } = useStores();
  const customVariables = useCollectionData((state) => state.customVariables);
  const { ready, targetCollections, scopes } = useTargetData();
  const [selection, setSelection] = useState<string | null>(null);
  /** Remounts the form, discarding its edits and any revealed value. */
  const [revision, setRevision] = useState(0);
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<CustomVariable | null>(null);
  const copy = es.customVariables;

  useEffect(() => {
    void data.getState().loadAllContents();
  }, [data]);

  const creating = selection === NEW_VARIABLE;
  const selected = creating
    ? undefined
    : (customVariables.find((variable) => variable.id === selection) ?? customVariables[0]);
  const matches = customVariables.filter((variable) =>
    variable.key.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const show = (next: string | null) => {
    setSelection(next);
    setRevision((current) => current + 1);
  };

  const deleteVariable = async (variable: CustomVariable) => {
    await data.getState().deleteCustomVariable(variable);
    setDeleting(null);
    show(null);
  };

  return (
    <Dialog
      flush
      widthRem={PANEL_WIDTH_REM}
      title={copy.title}
      aside={copy.aside}
      onClose={onClose}
    >
      <div className="flex h-[37rem] max-h-[70vh]">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5 px-4 py-3">
          <div className="flex gap-2">
            <input
              value={search}
              aria-label={es.variables.searchLabel}
              placeholder={es.variables.searchPlaceholder}
              className="min-w-0 flex-1 rounded-md border border-border-strong bg-field px-2 py-1.25 focus:border-accent focus:outline-none"
              onChange={(event) => setSearch(event.target.value)}
            />
            <Button variant="primary" disabled={!ready} onClick={() => show(NEW_VARIABLE)}>
              {copy.add}
            </Button>
          </div>
          <div className="min-h-0 overflow-y-auto">
            {ready && customVariables.length === 0 && <p className="text-fg-muted">{copy.empty}</p>}
            {ready && matches.length > 0 && (
              <CustomVariableTable
                variables={matches}
                targetCollections={targetCollections}
                selectedId={selected?.id ?? null}
                onSelect={show}
                onToggleEnabled={(variable) =>
                  void data
                    .getState()
                    .saveCustomVariable({ ...variable, enabled: !variable.enabled })
                }
              />
            )}
          </div>
          <p className="text-xs text-fg-muted">{copy.precedence}</p>
        </div>
        <div className="w-[23rem] shrink-0 overflow-y-auto border-l border-border bg-sidebar px-4 py-3">
          {ready && (creating || selected) ? (
            <CustomVariableForm
              key={`${selected?.id ?? NEW_VARIABLE}-${revision}`}
              existing={selected}
              targetCollections={targetCollections}
              scopes={scopes}
              onSaved={show}
              onCancel={() => show(creating ? null : (selected?.id ?? null))}
              onDelete={selected && (() => setDeleting(selected))}
            />
          ) : (
            <p className="text-fg-muted">{copy.intro}</p>
          )}
        </div>
      </div>
      {deleting && (
        <ConfirmDialog
          title={copy.deleteTitle}
          message={copy.deleteMessage(deleting.key)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteVariable(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </Dialog>
  );
}
