import { useState, type MouseEvent } from 'react';
import { es } from '../../i18n/es';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { BrushStroke } from '../../ui/watercolor/Details';
import { UnsavedChangesDialog } from '../drafts/UnsavedChangesDialog';
import { useShortcuts } from '../layout/use-shortcuts';
import { CollectionPicker } from './CollectionPicker';

const MIDDLE_MOUSE_BUTTON = 1;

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
    <div className="flex items-end gap-px border-b border-border bg-bar px-2 pt-1">
      <div
        role="tablist"
        aria-label={es.tabs.ariaLabel}
        className="flex min-w-0 gap-px overflow-x-auto"
      >
        {openIds.map((id) => {
          const name = collections.find((collection) => collection.id === id)?.name ?? '';
          const isActive = id === activeId;
          const hasDrafts = draftsOf(id).length > 0;
          return (
            <div
              key={id}
              className={`relative flex items-center gap-2 rounded-t border border-b-0 px-3 py-1 text-sm ${
                isActive
                  ? 'border-border bg-bg text-fg'
                  : 'border-transparent text-fg-muted hover:text-fg'
              }`}
              onAuxClick={(event) => closeOnMiddleClick(event, id)}
            >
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
                  className="text-accent"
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
        className="mb-1 rounded px-2 text-fg-muted hover:bg-sidebar hover:text-fg"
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
