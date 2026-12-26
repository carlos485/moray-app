import { useState, type MouseEvent } from 'react';
import { es } from '../../i18n/es';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { BrushStroke } from '../../ui/watercolor/Details';
import { UnsavedChangesDialog } from '../drafts/UnsavedChangesDialog';
import { useShortcuts } from '../layout/use-shortcuts';
import { CollectionPicker } from './CollectionPicker';

const MIDDLE_MOUSE_BUTTON = 1;

function CollectionIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <rect x="2" y="3" width="12" height="10" rx="2" />
      <path d="M2 6h12" />
    </svg>
  );
}

export function CollectionTabs() {
  const { workspace, data } = useStores();
  const openIds = useWorkspace((state) => state.workspace.openCollectionIds);
  const activeId = useWorkspace((state) => state.workspace.activeCollectionId);
  const collections = useCollectionData((state) => state.collections);
  const contents = useCollectionData((state) => state.contents);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [closingId, setClosingId] = useState<string | null>(null);

  const draftsOf = (collectionId: string) => contents[collectionId]?.drafts ?? [];

  const requestClose = (collectionId: string) => {
    if (draftsOf(collectionId).length === 0) {
      void workspace.getState().closeCollection(collectionId);
      return;
    }
    setClosingId(collectionId);
  };

  const finishClose = async (collectionId: string, save: boolean) => {
    const draftIds = draftsOf(collectionId).map((draft) => draft.endpointId);
    if (save) {
      await data.getState().saveDrafts(collectionId, draftIds);
    } else {
      for (const draftId of draftIds) await data.getState().discardDraft(collectionId, draftId);
    }
    await workspace.getState().closeCollection(collectionId);
    setClosingId(null);
  };

  useShortcuts({
    openPicker: () => setPickerOpen(true),
    closeCollection: () => activeId && requestClose(activeId),
    goToCollection: (index = -1) => {
      const id = openIds[index];
      if (id) void workspace.getState().activateCollection(id);
    },
  });

  const closeOnMiddleClick = (event: MouseEvent, collectionId: string) => {
    if (event.button !== MIDDLE_MOUSE_BUTTON) return;
    event.preventDefault();
    requestClose(collectionId);
  };

  return (
    <div className="flex h-full items-stretch">
      <div
        role="tablist"
        aria-label={es.tabs.ariaLabel}
        className="flex min-w-0 items-stretch overflow-x-auto"
      >
        {openIds.map((id) => {
          const name = collections.find((collection) => collection.id === id)?.name ?? '';
          const isActive = id === activeId;
          const hasDrafts = draftsOf(id).length > 0;
          return (
            <div
              key={id}
              className={`relative flex items-center gap-2 border-r border-border px-3.5 text-sm ${
                isActive ? 'bg-bg font-medium text-fg' : 'text-fg-muted hover:text-fg'
              }`}
              onAuxClick={(event) => closeOnMiddleClick(event, id)}
            >
              {isActive && <CollectionIcon />}
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                className="max-w-48 truncate"
                onClick={() => void workspace.getState().activateCollection(id)}
              >
                {name}
              </button>
              {hasDrafts && (
                <span
                  role="img"
                  aria-label={es.tabs.hasDrafts}
                  title={es.tabs.hasDrafts}
                  className="text-[10px] text-warn"
                >
                  ●
                </span>
              )}
              <button
                type="button"
                aria-label={`${es.tabs.close}: ${name}`}
                className="text-fg-muted hover:text-fg"
                onClick={() => requestClose(id)}
              >
                ×
              </button>
              {isActive && <BrushStroke />}
            </div>
          );
        })}
      </div>
      <button
        type="button"
        aria-label={es.tabs.add}
        title={es.tabs.add}
        className="w-9 text-lg text-fg-muted hover:bg-sidebar hover:text-fg"
        onClick={() => setPickerOpen(true)}
      >
        +
      </button>
      {pickerOpen && <CollectionPicker onClose={() => setPickerOpen(false)} />}
      {closingId && (
        <UnsavedChangesDialog
          message={es.unsaved.collectionMessage}
          endpointNames={draftsOf(closingId).map((draft) => draft.endpoint.name)}
          saveLabel={es.common.saveAll}
          onSave={() => void finishClose(closingId, true)}
          onDiscard={() => void finishClose(closingId, false)}
          onCancel={() => setClosingId(null)}
        />
      )}
    </div>
  );
}
