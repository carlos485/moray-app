import type { EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { getActiveEnvironmentId } from '../../state/workspace-logic';

const NO_ENVIRONMENT = '';
const NO_ENVIRONMENTS: EnvironmentRecord[] = [];

interface EnvironmentSelectorProps {
  collectionId: string;
  onCreateEnvironment: () => void;
}

/** Operates on the active collection; the choice is remembered per collection (SPEC §3.6). */
export function EnvironmentSelector({
  collectionId,
  onCreateEnvironment,
}: EnvironmentSelectorProps) {
  const { workspace } = useStores();
  const environments =
    useCollectionData((state) => state.contents[collectionId]?.environments) ?? NO_ENVIRONMENTS;
  const activeId = useWorkspace((state) => getActiveEnvironmentId(state.workspace, collectionId));

  if (environments.length === 0) {
    return (
      <button
        type="button"
        title={es.environments.createFirst}
        className="rounded px-2 py-1 text-sm text-fg-muted hover:bg-sidebar hover:text-fg"
        onClick={onCreateEnvironment}
      >
        {es.environments.noEnvironments} · {es.environments.createFirst}
      </button>
    );
  }

  const isKnown = environments.some((environment) => environment.id === activeId);
  return (
    <div className="flex items-center gap-1.5 text-fg-muted">
      <span aria-hidden="true">{es.environments.label}</span>
      <select
        aria-label={es.environments.selectorLabel}
        value={isKnown && activeId ? activeId : NO_ENVIRONMENT}
        className="rounded border border-border bg-field px-2 py-0.5 text-fg"
        onChange={(event) =>
          void workspace.getState().setActiveEnvironment(collectionId, event.target.value || null)
        }
      >
        <option value={NO_ENVIRONMENT}>{es.environments.none}</option>
        {environments.map((environment) => (
          <option key={environment.id} value={environment.id}>
            {environment.name}
          </option>
        ))}
      </select>
    </div>
  );
}
