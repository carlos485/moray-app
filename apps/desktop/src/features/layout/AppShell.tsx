import { useEffect, useState } from 'react';
import { es } from '../../i18n/es';
import { getCollectionWorkspace } from '../../state/workspace-logic';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import type { ContextMenuItem } from '../../ui/ContextMenu';
import { SyncNotices } from '../sync/SyncNotices';
import { CustomVariablesManager } from '../custom-variables/CustomVariablesManager';
import { EndpointEditor } from '../endpoint-editor/EndpointEditor';
import { NewEnvironmentDialog } from '../environments/NewEnvironmentDialog';
import { EnvironmentsPanel } from '../environments/EnvironmentsPanel';
import { HomeScreen } from '../home/HomeScreen';
import { ImportDialog } from '../import/ImportDialog';
import { IconRail } from './IconRail';
import { StatusBar } from './StatusBar';
import { TopBar } from './TopBar';
import { useShortcuts } from './use-shortcuts';
import { SettingsDialog } from '../settings/SettingsDialog';
import { Sidebar } from '../sidebar/Sidebar';
import { VaultPrompts } from '../vault/VaultPrompts';
import { knownEndpointIds, resolveOpenEndpoints } from '../sidebar/sidebar-model';
import { VariablesPanel } from '../variables/VariablesPanel';

/**
 * Loads each open collection's content once, dropping open endpoints that no longer exist.
 * Returns true when a load failed, so the user is told instead of facing an empty view.
 */
function useOpenCollectionContent(openIds: string[]): boolean {
  const { workspace, data } = useStores();
  const contents = useCollectionData((state) => state.contents);
  const [failedIds, setFailedIds] = useState<string[]>([]);

  useEffect(() => {
    const toLoad = openIds.filter(
      (candidate) => contents[candidate] === undefined && !failedIds.includes(candidate),
    );
    for (const id of toLoad) {
      data
        .getState()
        .loadContent(id)
        .then((content) => workspace.getState().pruneEndpoints(id, knownEndpointIds(content)))
        .catch((error: unknown) => {
          console.error('Could not load the collection content', error);
          setFailedIds((current) => [...current, id]);
        });
    }
  }, [openIds, contents, failedIds, data, workspace]);

  return openIds.some((id) => failedIds.includes(id));
}

function MainView({
  collectionId,
  onCreateEnvironment,
}: {
  collectionId: string;
  onCreateEnvironment: () => void;
}) {
  const content = useCollectionData((state) => state.contents[collectionId]);
  const selectedId = useWorkspace(
    (state) => getCollectionWorkspace(state.workspace, collectionId).selectedEndpointId,
  );
  const selected = content
    ? resolveOpenEndpoints(content, selectedId ? [selectedId] : [])[0]
    : undefined;

  if (!content || !selected) {
    return (
      <section className="flex flex-1 items-center justify-center text-fg-muted">
        <p>{es.main.noEndpointSelected}</p>
      </section>
    );
  }
  return (
    <EndpointEditor
      key={selected.endpoint.id}
      collectionId={collectionId}
      endpoint={selected.endpoint}
      content={content}
      hasDraft={selected.hasDraft}
      onCreateEnvironment={onCreateEnvironment}
    />
  );
}

type Panel = 'environments' | 'variables';

function CollectionPanel({
  panel,
  collectionId,
  onClose,
}: {
  panel: Panel;
  collectionId: string;
  onClose: () => void;
}) {
  const content = useCollectionData((state) => state.contents[collectionId]);
  if (!content) return null;
  return panel === 'environments' ? (
    <EnvironmentsPanel collectionId={collectionId} content={content} onClose={onClose} />
  ) : (
    <VariablesPanel collectionId={collectionId} content={content} onClose={onClose} />
  );
}

export function AppShell() {
  const { workspace } = useStores();
  const openIds = useWorkspace((state) => state.workspace.openCollectionIds);
  const activeId = useWorkspace((state) => state.workspace.activeCollectionId);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [customVariablesOpen, setCustomVariablesOpen] = useState(false);
  const [newEnvironmentOpen, setNewEnvironmentOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  useShortcuts({
    settings: () => setSettingsOpen(true),
    environments: () => activeId && setPanel('environments'),
  });
  const contentLoadFailed = useOpenCollectionContent(openIds);
  const menuItems: ContextMenuItem[] = [
    { label: es.customVariables.open, onSelect: () => setCustomVariablesOpen(true) },
    { label: es.importer.open, onSelect: () => setImportOpen(true) },
    { label: es.settings.open, onSelect: () => setSettingsOpen(true) },
  ];

  return (
    <div className="flex h-screen flex-col bg-bg text-fg">
      <TopBar
        activeCollectionId={activeId}
        onNewEnvironment={() => setNewEnvironmentOpen(true)}
        onManageEnvironments={() => setPanel('environments')}
        onHome={() => void workspace.getState().showHome()}
        menuItems={menuItems}
      />
      {contentLoadFailed && (
        <p role="alert" className="border-b border-border bg-bar px-3 py-2 text-sm">
          {es.main.contentLoadFailed}
        </p>
      )}
      {activeId ? (
        <div className="flex min-h-0 flex-1">
          <IconRail
            onEnvironments={() => setPanel('environments')}
            onVariables={() => setPanel('variables')}
          />
          <Sidebar key={activeId} collectionId={activeId} />
          <MainView
            collectionId={activeId}
            onCreateEnvironment={() => setNewEnvironmentOpen(true)}
          />
        </div>
      ) : (
        <HomeScreen
          onCustomVariables={() => setCustomVariablesOpen(true)}
          onSettings={() => setSettingsOpen(true)}
        />
      )}
      <StatusBar collectionId={activeId} />
      <SyncNotices />
      {customVariablesOpen && (
        <CustomVariablesManager onClose={() => setCustomVariablesOpen(false)} />
      )}
      {activeId && panel && (
        <CollectionPanel panel={panel} collectionId={activeId} onClose={() => setPanel(null)} />
      )}
      {activeId && newEnvironmentOpen && (
        <NewEnvironmentDialog
          collectionId={activeId}
          onClose={() => setNewEnvironmentOpen(false)}
        />
      )}
      {importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {/* Last, so it stacks above the panels that can open it. */}
      <VaultPrompts onOpenSettings={() => setSettingsOpen(true)} />
    </div>
  );
}
