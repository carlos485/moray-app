import type { EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { Exchange } from '../../state/response-store';
import { useCollectionData, useResponses, useWorkspace } from '../../state/stores-context';
import { getActiveEnvironmentId, getCollectionWorkspace } from '../../state/workspace-logic';
import { useSyncState } from '../sync/use-sync';
import { VaultStatusButton } from '../vault/VaultStatusButton';
import packageInfo from '../../../package.json';

const ENCODING = 'UTF-8';

function activeEnvironmentSummary(
  environments: EnvironmentRecord[],
  active: EnvironmentRecord | undefined,
): string {
  if (environments.length === 0) return es.status.noEnvironments;
  if (!active) return es.status.noActiveEnvironment;
  return active.baseUrl ? `${active.name} · ${active.baseUrl}` : active.name;
}

function sendStateLabel(exchange: Exchange | undefined): string {
  if (exchange?.status === 'sending') return es.status.sending;
  const wasCancelled = exchange?.status === 'failed' && exchange.failure.kind === 'cancelled';
  return wasCancelled ? es.status.cancelled : es.status.ready;
}

/** Where the selected request stands. */
function SendState({ collectionId }: { collectionId: string }) {
  const endpointId = useWorkspace(
    (state) => getCollectionWorkspace(state.workspace, collectionId).selectedEndpointId,
  );
  const exchange = useResponses((state) => (endpointId ? state.exchanges[endpointId] : undefined));
  return endpointId ? <span>{sendStateLabel(exchange)}</span> : null;
}

/** What the two highlight colours of the editor mean. */
function HighlightLegend() {
  return (
    <>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-2.5 rounded-[3px] border border-pv-line bg-pv-bg" />
        {es.status.pathVariable}
      </span>
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-2.5 rounded-[3px] bg-var-bg" />
        {es.status.variable}
      </span>
    </>
  );
}

/** The thin bar at the bottom: where requests go, vault state and sync backlog (SPEC §3.1). */
export function StatusBar({
  collectionId,
  newTab,
}: {
  collectionId: string | null;
  /** A new tab is in front: it belongs to no collection. */
  newTab: boolean;
}) {
  const content = useCollectionData((state) =>
    collectionId ? state.contents[collectionId] : undefined,
  );
  const activeEnvironmentId = useWorkspace((state) =>
    collectionId ? getActiveEnvironmentId(state.workspace, collectionId) : null,
  );
  const pending = useSyncState()?.pendingCount;
  const draftCount = content?.drafts.length ?? 0;
  const environment = content?.environments.find(
    (candidate) => candidate.id === activeEnvironmentId,
  );

  return (
    <footer className="flex h-6 shrink-0 items-center gap-4 border-t border-border bg-bar px-3 text-[11.5px] text-fg-muted">
      {newTab && <span>{es.newTab.status}</span>}
      {!newTab && collectionId && (
        <>
          <span>{activeEnvironmentSummary(content?.environments ?? [], environment)}</span>
          <span>{es.status.onlyYou}</span>
          <HighlightLegend />
        </>
      )}
      <span className="flex-1" />
      {newTab && <span>{es.newTab.statusHint}</span>}
      {!newTab && collectionId && <SendState collectionId={collectionId} />}
      {draftCount > 0 && <span>{es.status.drafts(draftCount)}</span>}
      <VaultStatusButton />
      {pending !== undefined && <span>{es.sync.pendingCount(pending)}</span>}
      <span>{ENCODING}</span>
      <span>
        {es.app.name} {packageInfo.version}
      </span>
    </footer>
  );
}
