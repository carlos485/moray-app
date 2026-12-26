import { useState } from 'react';
import type { ImportedVariable } from '../../core/importers/types';
import { shadowingOf } from '../../core/variables/shadowing';
import type { VariableContext } from '../../core/variables/types';
import type { CollectionRecord, VariableRecord } from '../../data/local/records';
import { newId } from '../../data/local/sql';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Dialog } from '../../ui/Dialog';
import { ProtectedBanner } from './ProtectedBanner';
import { VariableDialog } from './VariableDialog';
import { VariableScopeSidebar } from './VariableScopeSidebar';
import { VariablesEmptyState } from './VariablesEmptyState';
import { VariablesSummary } from './VariablesSummary';
import { VariableTable } from './VariableTable';

const PANEL_WIDTH_REM = 70;

type Pending =
  { kind: 'edit'; variable?: VariableRecord } | { kind: 'delete'; variable: VariableRecord };

interface ScopeViewProps {
  collection: CollectionRecord;
  content: CollectionContent;
  environmentId: string | null;
  activeEnvironmentId: string | null;
  onRequest: (pending: Pending) => void;
}

/** The variables defined at one level: header, search, protected banner and table. */
function ScopeView({
  collection,
  content,
  environmentId,
  activeEnvironmentId,
  onRequest,
}: ScopeViewProps) {
  const { data } = useStores();
  const customVariables = useCollectionData((state) => state.customVariables);
  const [search, setSearch] = useState('');
  const copy = es.variables;

  const environment = content.environments.find((candidate) => candidate.id === environmentId);
  const variables = content.variables.filter(
    (variable) => variable.environmentId === environmentId,
  );
  const matches = variables.filter((variable) =>
    variable.key.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const level = environment ? 'environment' : 'collection';
  const contextEnvironment =
    environment ?? content.environments.find((candidate) => candidate.id === activeEnvironmentId);
  const context: VariableContext = {
    collectionId: collection.id,
    activeEnvironmentId: contextEnvironment?.id ?? null,
    collectionVariables: content.variables.filter((variable) => variable.environmentId === null),
    environmentVariables: content.variables.filter(
      (variable) => variable.environmentId === contextEnvironment?.id,
    ),
    customVariables,
  };
  const location = environment ? `${collection.name} / ${environment.name}` : collection.name;

  const noteFor = (variable: VariableRecord): string | null => {
    const shadowing = shadowingOf(variable.key, level, context);
    if (shadowing === null) return null;
    if (shadowing === 'environment') {
      return copy.shadowedByEnvironment(contextEnvironment?.name ?? '');
    }
    return copy.shadowedByCustom(
      contextEnvironment ? `${collection.name} · ${contextEnvironment.name}` : collection.name,
    );
  };

  const importVariables = async (imported: ImportedVariable[]) => {
    for (const variable of imported) {
      await data.getState().saveVariable({
        id: newId(),
        collectionId: collection.id,
        environmentId,
        key: variable.key,
        value: variable.value,
        isSecret: variable.isSecret,
        isProtected: false,
        enabled: variable.enabled,
      });
    }
  };

  if (variables.length === 0) {
    return (
      <VariablesEmptyState
        level={level}
        existingNames={variables.map((variable) => variable.key)}
        onCreate={() => onRequest({ kind: 'edit' })}
        onImport={importVariables}
      />
    );
  }

  return (
    <>
      <div className="flex items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold">
            {environment ? copy.environmentTitle(environment.name) : copy.collectionScope}
          </h3>
          <p className="truncate text-xs text-fg-muted">
            {!environment && copy.collectionSubtitle}
            {environment &&
              (environment.baseUrl ? copy.baseUrl(environment.baseUrl) : copy.noBaseUrl)}
          </p>
        </div>
        <input
          value={search}
          aria-label={copy.searchLabel}
          placeholder={copy.searchPlaceholder}
          className="w-44 rounded-md border border-border-strong bg-field px-2.5 py-1 focus:border-accent focus:outline-none"
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button variant="primary" onClick={() => onRequest({ kind: 'edit' })}>
          {copy.add}
        </Button>
      </div>
      <ProtectedBanner variables={variables} location={location} />
      <div className="min-h-0 overflow-y-auto">
        {matches.length === 0 ? (
          <p className="text-fg-muted">{copy.noMatches}</p>
        ) : (
          <VariableTable
            variables={matches}
            location={location}
            noteFor={noteFor}
            onToggleEnabled={(target) =>
              void data.getState().saveVariable({ ...target, enabled: !target.enabled })
            }
            onEdit={(variable) => onRequest({ kind: 'edit', variable })}
            onDelete={(variable) => onRequest({ kind: 'delete', variable })}
          />
        )}
      </div>
      <p className="text-xs text-fg-muted">{copy.footnote}</p>
    </>
  );
}

interface VariablesPanelProps {
  collectionId: string;
  content: CollectionContent;
  onClose: () => void;
  onOpenPersonal: () => void;
}

export function VariablesPanel({
  collectionId,
  content,
  onClose,
  onOpenPersonal,
}: VariablesPanelProps) {
  const { data } = useStores();
  const collection = useCollectionData(
    (state) => state.collections.find((candidate) => candidate.id === collectionId) ?? null,
  );
  const customCount = useCollectionData((state) => state.customVariables.length);
  const activeEnvironmentId = useWorkspace((state) =>
    getActiveEnvironmentId(state.workspace, collectionId),
  );
  const [environmentId, setEnvironmentId] = useState(activeEnvironmentId);
  const [showingEffective, setShowingEffective] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  if (!collection) return null;

  const deleteVariable = async (variable: VariableRecord) => {
    await data.getState().deleteVariable(variable);
    setPending(null);
  };

  return (
    <Dialog
      flush
      widthRem={PANEL_WIDTH_REM}
      title={es.variables.panelTitle(collection.name)}
      aside={es.variables.precedence}
      onClose={onClose}
    >
      <div className="flex h-[37rem] max-h-[70vh]">
        <VariableScopeSidebar
          environments={content.environments}
          variables={content.variables}
          activeEnvironmentId={activeEnvironmentId}
          customCount={customCount}
          selected={showingEffective ? undefined : environmentId}
          onSelect={(next) => {
            setEnvironmentId(next);
            setShowingEffective(false);
          }}
          onOpenPersonal={onOpenPersonal}
          showingEffective={showingEffective}
          onToggleEffective={() => setShowingEffective(!showingEffective)}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-3 px-4 py-3.5">
          {showingEffective ? (
            <div className="min-h-0 overflow-auto">
              <VariablesSummary collectionId={collectionId} content={content} />
            </div>
          ) : (
            <ScopeView
              key={environmentId ?? 'collection'}
              collection={collection}
              content={content}
              environmentId={environmentId}
              activeEnvironmentId={activeEnvironmentId}
              onRequest={setPending}
            />
          )}
        </div>
      </div>
      {pending?.kind === 'edit' && (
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
