import { useEffect, useState } from 'react';
import { es } from '../../i18n/es';
import { getCollectionWorkspace } from '../../state/workspace-logic';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { CollectionPicker } from '../collections/CollectionPicker';
import { CollectionTabs } from '../collections/CollectionTabs';
import { Sidebar } from '../sidebar/Sidebar';
import { knownEndpointIds, resolveOpenEndpoints } from '../sidebar/sidebar-model';

/** Loads each open collection's content once, dropping open endpoints that no longer exist. */
function useOpenCollectionContent(openIds: string[]) {
  const { workspace, data } = useStores();
  const contents = useCollectionData((state) => state.contents);

  useEffect(() => {
    for (const id of openIds.filter((candidate) => contents[candidate] === undefined)) {
      void data
        .getState()
        .loadContent(id)
        .then((content) => workspace.getState().pruneEndpoints(id, knownEndpointIds(content)));
    }
  }, [openIds, contents, data, workspace]);
}

function MainView({ collectionId }: { collectionId: string }) {
  const content = useCollectionData((state) => state.contents[collectionId]);
  const selectedId = useWorkspace(
    (state) => getCollectionWorkspace(state.workspace, collectionId).selectedEndpointId,
  );
  const selected = content
    ? resolveOpenEndpoints(content, selectedId ? [selectedId] : [])[0]?.endpoint
    : undefined;

  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-2 text-fg-muted">
      {selected ? (
        <>
          <h1 className="text-lg font-semibold text-fg">{selected.name}</h1>
          <p>{es.main.editorPending}</p>
        </>
      ) : (
        <p>{es.main.noEndpointSelected}</p>
      )}
    </section>
  );
}

function EmptyState() {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3">
      <p className="text-fg-muted">{es.main.noCollections}</p>
      <Button variant="primary" onClick={() => setPickerOpen(true)}>
        {es.main.createFirst}
      </Button>
      {pickerOpen && <CollectionPicker onClose={() => setPickerOpen(false)} />}
    </div>
  );
}

function StatusBar({ collectionId }: { collectionId: string | null }) {
  const draftCount = useCollectionData((state) =>
    collectionId ? (state.contents[collectionId]?.drafts.length ?? 0) : 0,
  );

  return (
    <footer className="flex h-6 items-center justify-between border-t border-border bg-bar px-3 text-xs text-fg-muted">
      <span>{es.app.name}</span>
      {draftCount > 0 && <span>{es.status.drafts(draftCount)}</span>}
    </footer>
  );
}

export function AppShell() {
  const openIds = useWorkspace((state) => state.workspace.openCollectionIds);
  const activeId = useWorkspace((state) => state.workspace.activeCollectionId);
  useOpenCollectionContent(openIds);

  return (
    <div className="flex h-screen flex-col bg-bg text-fg">
      <CollectionTabs />
      {activeId ? (
        <div className="flex min-h-0 flex-1">
          <Sidebar key={activeId} collectionId={activeId} />
          <MainView collectionId={activeId} />
        </div>
      ) : (
        <EmptyState />
      )}
      <StatusBar collectionId={activeId} />
    </div>
  );
}
