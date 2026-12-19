import { useState } from 'react';
import { es } from '../../i18n/es';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { TextPromptDialog } from '../../ui/TextPromptDialog';

interface CollectionPickerProps {
  onClose: () => void;
}

export function CollectionPicker({ onClose }: CollectionPickerProps) {
  const { workspace, data } = useStores();
  const collections = useCollectionData((state) => state.collections);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const needle = query.trim().toLowerCase();
  const matches = collections.filter((collection) =>
    collection.name.toLowerCase().includes(needle),
  );

  const open = async (collectionId: string) => {
    await workspace.getState().openCollection(collectionId);
    onClose();
  };

  const create = async (name: string) => {
    const collectionId = await data.getState().createCollection(name);
    await open(collectionId);
  };

  if (creating) {
    return (
      <TextPromptDialog
        title={es.picker.newCollection}
        label={es.picker.newCollectionName}
        submitLabel={es.common.create}
        onSubmit={create}
        onClose={() => setCreating(false)}
      />
    );
  }

  return (
    <Dialog
      title={es.picker.title}
      onClose={onClose}
      footer={<Button onClick={() => setCreating(true)}>{es.picker.newCollection}</Button>}
    >
      <input
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={es.picker.searchPlaceholder}
        aria-label={es.picker.searchPlaceholder}
        className="mb-2 w-full rounded border border-border bg-bg px-2 py-1 text-fg"
      />
      {matches.length === 0 ? (
        <p className="text-fg-muted">{es.picker.empty}</p>
      ) : (
        <ul className="max-h-64 overflow-y-auto">
          {matches.map((collection) => (
            <li key={collection.id}>
              <button
                type="button"
                className="w-full rounded px-2 py-1 text-left hover:bg-sidebar"
                onClick={() => void open(collection.id)}
              >
                {collection.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
