import { useRef, useState, type MouseEvent } from 'react';
import type { FolderRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { adjacentEndpointId, getCollectionWorkspace } from '../../state/workspace-logic';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { SidebarWash } from '../../ui/watercolor/Details';
import { ContextMenu, type ContextMenuItem } from '../../ui/ContextMenu';
import { TextPromptDialog } from '../../ui/TextPromptDialog';
import { UnsavedChangesDialog } from '../drafts/UnsavedChangesDialog';
import { useShortcuts } from '../layout/use-shortcuts';
import { EndpointTree, type TreeTarget } from './EndpointTree';
import { OpenEndpoints } from './OpenEndpoints';
import {
  buildTree,
  knownEndpointIds,
  resolveOpenEndpoints,
  type OpenEndpointRow,
} from './sidebar-model';

type Pending =
  | { kind: 'newFolder'; parentId: string | null }
  | { kind: 'renameFolder'; folder: FolderRecord }
  | { kind: 'deleteFolder'; folder: FolderRecord }
  | { kind: 'deleteEndpoint'; target: TreeTarget & { kind: 'endpoint' } }
  | { kind: 'closeEndpoint'; row: OpenEndpointRow };

interface MenuState {
  x: number;
  y: number;
  target: TreeTarget;
}

const EMPTY_CONTENT: CollectionContent = {
  folders: [],
  endpoints: [],
  drafts: [],
  environments: [],
  variables: [],
};

interface SidebarProps {
  collectionId: string;
  onOpenEnvironments: () => void;
  onOpenVariables: () => void;
}

export function Sidebar({ collectionId, onOpenEnvironments, onOpenVariables }: SidebarProps) {
  const { workspace, data } = useStores();
  const content = useCollectionData((state) => state.contents[collectionId]) ?? EMPTY_CONTENT;
  const collectionWorkspace = useWorkspace((state) =>
    getCollectionWorkspace(state.workspace, collectionId),
  );
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const openRows = resolveOpenEndpoints(content, collectionWorkspace.openEndpointIds);
  const tree = buildTree(content, query);
  const isSearching = query.trim() !== '';

  const createEndpoint = async (folderId: string | null) => {
    const endpointId = await data
      .getState()
      .createEndpointDraft(collectionId, folderId, es.sidebar.untitled);
    await workspace.getState().openEndpoint(collectionId, endpointId);
  };

  const closeEndpoint = async (endpointId: string) => {
    await workspace.getState().closeEndpoint(collectionId, endpointId);
    setPending(null);
  };

  const requestCloseEndpoint = (row: OpenEndpointRow) => {
    if (row.hasDraft) setPending({ kind: 'closeEndpoint', row });
    else void closeEndpoint(row.endpoint.id);
  };

  const finishCloseEndpoint = async (row: OpenEndpointRow, save: boolean) => {
    if (save) await data.getState().saveDrafts(collectionId, [row.endpoint.id]);
    else await data.getState().discardDraft(collectionId, row.endpoint.id);
    await closeEndpoint(row.endpoint.id);
  };

  const cycleEndpoint = (direction: 1 | -1) => {
    const next = adjacentEndpointId(
      collectionWorkspace.openEndpointIds,
      collectionWorkspace.selectedEndpointId,
      direction,
    );
    if (next) void workspace.getState().selectEndpoint(collectionId, next);
  };

  useShortcuts({
    newEndpoint: () => void createEndpoint(null),
    closeEndpoint: () => {
      const selected = openRows.find(
        (row) => row.endpoint.id === collectionWorkspace.selectedEndpointId,
      );
      if (selected) requestCloseEndpoint(selected);
    },
    nextEndpoint: () => cycleEndpoint(1),
    previousEndpoint: () => cycleEndpoint(-1),
    search: () => searchInput.current?.focus(),
    saveAll: () => {
      const draftIds = content.drafts.map((draft) => draft.endpointId);
      if (draftIds.length > 0) void data.getState().saveDrafts(collectionId, draftIds);
    },
  });

  const deleteFolder = async (folder: FolderRecord) => {
    await data.getState().deleteFolder(folder);
    const reloaded = data.getState().contents[collectionId] ?? EMPTY_CONTENT;
    await workspace.getState().pruneEndpoints(collectionId, knownEndpointIds(reloaded));
    setPending(null);
  };

  const deleteEndpoint = async (target: TreeTarget & { kind: 'endpoint' }) => {
    await data.getState().deleteEndpoint(target.endpoint);
    await workspace.getState().closeEndpoint(collectionId, target.endpoint.id);
    setPending(null);
  };

  const showMenu = (event: MouseEvent, target: TreeTarget) => {
    event.preventDefault();
    setMenu({ x: event.clientX, y: event.clientY, target });
  };

  const menuItems = (target: TreeTarget): ContextMenuItem[] =>
    target.kind === 'folder'
      ? [
          { label: es.sidebar.newEndpoint, onSelect: () => void createEndpoint(target.folder.id) },
          {
            label: es.sidebar.newFolder,
            onSelect: () => setPending({ kind: 'newFolder', parentId: target.folder.id }),
          },
          {
            label: es.common.rename,
            onSelect: () => setPending({ kind: 'renameFolder', folder: target.folder }),
          },
          {
            label: es.common.delete,
            onSelect: () => setPending({ kind: 'deleteFolder', folder: target.folder }),
          },
        ]
      : [
          {
            label: es.common.delete,
            onSelect: () => setPending({ kind: 'deleteEndpoint', target }),
          },
        ];

  return (
    <aside className="relative flex w-64 shrink-0 flex-col overflow-hidden border-r border-border bg-sidebar">
      <OpenEndpoints
        rows={openRows}
        selectedId={collectionWorkspace.selectedEndpointId}
        onSelect={(endpointId) =>
          void workspace.getState().selectEndpoint(collectionId, endpointId)
        }
        onClose={requestCloseEndpoint}
      />
      <section aria-label={es.sidebar.endpoints} className="flex min-h-0 flex-1 flex-col py-2">
        <div className="flex items-center justify-between px-3 pb-1">
          <h2 className="text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
            {es.sidebar.endpoints}
          </h2>
          <div className="flex gap-1">
            <button
              type="button"
              aria-label={es.sidebar.newEndpoint}
              title={es.sidebar.newEndpoint}
              className="rounded px-1.5 text-fg-muted hover:bg-bar hover:text-fg"
              onClick={() => void createEndpoint(null)}
            >
              +
            </button>
            <button
              type="button"
              aria-label={es.sidebar.newFolder}
              title={es.sidebar.newFolder}
              className="rounded px-1.5 text-fg-muted hover:bg-bar hover:text-fg"
              onClick={() => setPending({ kind: 'newFolder', parentId: null })}
            >
              ⊞
            </button>
          </div>
        </div>
        <input
          ref={searchInput}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={es.sidebar.searchPlaceholder}
          aria-label={es.sidebar.searchPlaceholder}
          className="mx-3 mb-2 rounded border border-border bg-bg px-2 py-1 text-sm text-fg"
        />
        <div data-tree-scroll className="relative min-h-0 flex-1 overflow-y-auto">
          {tree.length === 0 ? (
            <p className="px-3 text-xs text-fg-muted">
              {isSearching ? es.sidebar.noResults : es.sidebar.treeEmpty}
            </p>
          ) : (
            <EndpointTree
              nodes={tree}
              selectedId={collectionWorkspace.selectedEndpointId}
              expandAll={isSearching}
              onOpenEndpoint={(endpointId) =>
                void workspace.getState().openEndpoint(collectionId, endpointId)
              }
              onContextMenu={showMenu}
            />
          )}
        </div>
      </section>
      <footer className="flex gap-3 border-t border-border px-3 py-2 text-sm text-fg-muted">
        <button type="button" className="hover:text-fg" onClick={onOpenEnvironments}>
          {es.sidebar.environments}
        </button>
        <button type="button" className="hover:text-fg" onClick={onOpenVariables}>
          {es.sidebar.variables}
        </button>
      </footer>
      {menu && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems(menu.target)}
          onClose={() => setMenu(null)}
        />
      )}
      {pending?.kind === 'newFolder' && (
        <TextPromptDialog
          title={es.sidebar.newFolder}
          label={es.sidebar.newFolderName}
          submitLabel={es.common.create}
          onSubmit={(name) =>
            void data
              .getState()
              .createFolder(collectionId, pending.parentId, name)
              .then(() => setPending(null))
          }
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'renameFolder' && (
        <TextPromptDialog
          title={es.sidebar.renameFolder}
          label={es.sidebar.newFolderName}
          initialValue={pending.folder.name}
          submitLabel={es.common.rename}
          onSubmit={(name) =>
            void data
              .getState()
              .renameFolder(pending.folder, name)
              .then(() => setPending(null))
          }
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'deleteFolder' && (
        <ConfirmDialog
          title={es.confirmDelete.folderTitle}
          message={es.confirmDelete.folderMessage(pending.folder.name)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteFolder(pending.folder)}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'deleteEndpoint' && (
        <ConfirmDialog
          title={es.confirmDelete.endpointTitle}
          message={es.confirmDelete.endpointMessage(pending.target.endpoint.name)}
          confirmLabel={es.common.delete}
          onConfirm={() => void deleteEndpoint(pending.target)}
          onClose={() => setPending(null)}
        />
      )}
      {pending?.kind === 'closeEndpoint' && (
        <UnsavedChangesDialog
          message={es.unsaved.endpointMessage(pending.row.endpoint.name)}
          endpointNames={[]}
          saveLabel={es.common.save}
          onSave={() => void finishCloseEndpoint(pending.row, true)}
          onDiscard={() => void finishCloseEndpoint(pending.row, false)}
          onCancel={() => setPending(null)}
        />
      )}
      <SidebarWash />
    </aside>
  );
}
