import { useEffect, useState } from 'react';
import { es } from '../../i18n/es';
import type { EndpointRecord } from '../../data/local/records';
import type { ProtectedVariable } from '../../data/local/repositories/protected-variables';
import type { CollectionContent } from '../../state/collection-data-store';
import {
  getActiveEnvironmentId,
  getCollectionWorkspace,
  getRecentEndpointIds,
} from '../../state/workspace-logic';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import type { ContextMenuItem } from '../../ui/ContextMenu';
import { SyncNotices } from '../sync/SyncNotices';
import { CustomVariablesManager } from '../custom-variables/CustomVariablesManager';
import { EndpointEditor } from '../endpoint-editor/EndpointEditor';
import { AppActionsContext, type AppActions } from './app-actions';
import { NewEnvironmentDialog } from '../environments/NewEnvironmentDialog';
import { EnvironmentsPanel } from '../environments/EnvironmentsPanel';
import { HomeScreen } from '../home/HomeScreen';
import { ImportDialog } from '../import/ImportDialog';
import type { ImportSource } from '../import/parse-source';
import { EmptyCollectionView } from '../main/EmptyCollectionView';
import { NoEndpointSelectedView } from '../main/NoEndpointSelectedView';
import { NewTabView } from '../new-tab/NewTabView';
import { useNewTab } from '../new-tab/use-new-tab';
import { NewFolderDialog } from '../sidebar/NewFolderDialog';
import { useCreateEndpoint } from '../sidebar/use-create-endpoint';
import { IconRail } from './IconRail';
import { StatusBar } from './StatusBar';
import { TopBar } from './TopBar';
import { useShortcuts } from './use-shortcuts';
import type { SettingsPage } from '../settings/pages';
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

interface MainViewProps {
  collectionId: string;
  onCreateEnvironment: () => void;
  onManageEnvironments: () => void;
  onImport: (source: ImportSource) => void;
}

const RECENT_SHOWN = 3;

function MainView({
  collectionId,
  onCreateEnvironment,
  onManageEnvironments,
  onImport,
}: MainViewProps) {
  const { workspace } = useStores();
  const content = useCollectionData((state) => state.contents[collectionId]);
  const workspaceState = useWorkspace((state) => state.workspace);
  const createEndpoint = useCreateEndpoint(collectionId);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const selectedId = getCollectionWorkspace(workspaceState, collectionId).selectedEndpointId;
  const selected = content
    ? resolveOpenEndpoints(content, selectedId ? [selectedId] : [])[0]
    : undefined;

  if (!content) return null;
  if (selected) {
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
  if (content.endpoints.length === 0 && content.drafts.length === 0) {
    const environment = content.environments.find(
      (candidate) => candidate.id === getActiveEnvironmentId(workspaceState, collectionId),
    );
    return (
      <EmptyCollectionView
        environmentWithBaseUrl={environment?.baseUrl ? environment.name : null}
        onNewEndpoint={() => void createEndpoint()}
        onPasteCurl={() => onImport('curl')}
        onImport={() => onImport('postmanCollection')}
      />
    );
  }
  return (
    <>
      <NoEndpointSelectedView
        recent={recentEndpoints(content, getRecentEndpointIds(workspaceState, collectionId))}
        onOpenEndpoint={(endpointId) =>
          void workspace.getState().openEndpoint(collectionId, endpointId)
        }
        onNewEndpoint={() => void createEndpoint()}
        onNewFolder={() => setNewFolderOpen(true)}
        onImport={() => onImport('postmanCollection')}
        onEnvironments={onManageEnvironments}
      />
      {newFolderOpen && (
        <NewFolderDialog
          collectionId={collectionId}
          parentId={null}
          onClose={() => setNewFolderOpen(false)}
        />
      )}
    </>
  );
}

/** The latest endpoints worked on; a collection nobody opened yet shows its first ones. */
function recentEndpoints(content: CollectionContent, recentIds: string[]): EndpointRecord[] {
  const byId = new Map(content.endpoints.map((endpoint) => [endpoint.id, endpoint]));
  const recent = recentIds.flatMap((id) => byId.get(id) ?? []);
  return (recent.length > 0 ? recent : content.endpoints).slice(0, RECENT_SHOWN);
}

type Panel = 'environments' | 'variables';

function CollectionPanel({
  panel,
  collectionId,
  onClose,
  onOpenPersonal,
  environmentId,
}: {
  environmentId?: string;
  panel: Panel;
  collectionId: string;
  onClose: () => void;
  onOpenPersonal: () => void;
}) {
  const content = useCollectionData((state) => state.contents[collectionId]);
  if (!content) return null;
  return panel === 'environments' ? (
    <EnvironmentsPanel
      collectionId={collectionId}
      content={content}
      onClose={onClose}
      initialEnvironmentId={environmentId}
    />
  ) : (
    <VariablesPanel
      collectionId={collectionId}
      content={content}
      onClose={onClose}
      onOpenPersonal={onOpenPersonal}
    />
  );
}

export function AppShell() {
  const { workspace } = useStores();
  const openIds = useWorkspace((state) => state.workspace.openCollectionIds);
  const activeId = useWorkspace((state) => state.workspace.activeCollectionId);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [customVariablesOpen, setCustomVariablesOpen] = useState(false);
  const [newEnvironmentOpen, setNewEnvironmentOpen] = useState(false);
  const [importSource, setImportSource] = useState<ImportSource | null>(null);
  const [settingsPage, setSettingsPage] = useState<SettingsPage | null>(null);
  const openSettings = () => setSettingsPage('appearance');
  const newTab = useNewTab();
  const [focusedEnvironmentId, setFocusedEnvironmentId] = useState<string>();
  const closePanel = () => {
    setPanel(null);
    setFocusedEnvironmentId(undefined);
  };
  const goToVariable = async ({ collectionId, environmentId }: ProtectedVariable) => {
    setSettingsPage(null);
    if (!collectionId) return setCustomVariablesOpen(true);
    newTab.leave();
    await workspace.getState().openCollection(collectionId);
    setFocusedEnvironmentId(environmentId ?? undefined);
    setPanel(environmentId ? 'environments' : 'variables');
  };
  useShortcuts({
    settings: openSettings,
    environments: () => activeId && !newTab.isActive && setPanel('environments'),
  });
  const contentLoadFailed = useOpenCollectionContent(openIds);
  const menuItems: ContextMenuItem[] = [
    { label: es.customVariables.open, onSelect: () => setCustomVariablesOpen(true) },
    { label: es.importer.open, onSelect: () => setImportSource('postmanCollection') },
    { label: es.settings.open, onSelect: openSettings },
  ];

  const appActions: AppActions = {
    openEnvironments: (environmentId) => {
      setFocusedEnvironmentId(environmentId);
      setPanel('environments');
    },
    openSettings: setSettingsPage,
  };

  return (
    <div className="flex h-screen flex-col bg-bg text-fg">
      <TopBar
        activeCollectionId={activeId}
        onNewEnvironment={() => setNewEnvironmentOpen(true)}
        onManageEnvironments={() => setPanel('environments')}
        onHome={() => void workspace.getState().showHome()}
        menuItems={menuItems}
        newTab={newTab}
      />
      {contentLoadFailed && (
        <p role="alert" className="border-b border-border bg-bar px-3 py-2 text-sm">
          {es.main.contentLoadFailed}
        </p>
      )}
      {newTab.isOpen && <NewTabView newTab={newTab} />}
      {!newTab.isActive && activeId && (
        <div className="flex min-h-0 flex-1">
          <IconRail
            onEnvironments={() => setPanel('environments')}
            onVariables={() => setPanel('variables')}
          />
          <Sidebar key={activeId} collectionId={activeId} />
          <AppActionsContext value={appActions}>
            <MainView
              collectionId={activeId}
              onCreateEnvironment={() => setNewEnvironmentOpen(true)}
              onManageEnvironments={() => setPanel('environments')}
              onImport={setImportSource}
            />
          </AppActionsContext>
        </div>
      )}
      {!newTab.isActive && !activeId && (
        <HomeScreen
          onCustomVariables={() => setCustomVariablesOpen(true)}
          onSettings={openSettings}
        />
      )}
      <StatusBar collectionId={activeId} newTab={newTab.isActive} />
      <SyncNotices />
      {customVariablesOpen && (
        <CustomVariablesManager onClose={() => setCustomVariablesOpen(false)} />
      )}
      {activeId && panel && (
        <CollectionPanel
          panel={panel}
          collectionId={activeId}
          environmentId={focusedEnvironmentId}
          onClose={closePanel}
          onOpenPersonal={() => {
            closePanel();
            setCustomVariablesOpen(true);
          }}
        />
      )}
      {activeId && newEnvironmentOpen && (
        <NewEnvironmentDialog
          collectionId={activeId}
          onClose={() => setNewEnvironmentOpen(false)}
        />
      )}
      {importSource && (
        <ImportDialog initialSource={importSource} onClose={() => setImportSource(null)} />
      )}
      {settingsPage && (
        <SettingsDialog
          initialPage={settingsPage}
          onClose={() => setSettingsPage(null)}
          onGoToVariable={(variable) => void goToVariable(variable)}
        />
      )}
      {/* Last, so it stacks above the panels that can open it. */}
      <VaultPrompts onOpenSettings={() => setSettingsPage('vault')} />
    </div>
  );
}
