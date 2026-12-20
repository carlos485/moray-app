import { useEffect, useState, type KeyboardEvent } from 'react';
import { describeAge } from '../../core/format/age';
import type { CollectionSummary } from '../../data/local/repositories/collections';
import { es } from '../../i18n/es';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { TextPromptDialog } from '../../ui/TextPromptDialog';
import { ImportDialog } from '../import/ImportDialog';
import { editedText } from './age-text';

interface CollectionPickerProps {
  onClose: () => void;
}

function metaLine(summary: CollectionSummary | undefined): string {
  if (!summary) return '';
  return [
    es.picker.endpoints(summary.endpointCount),
    es.picker.environments(summary.environmentCount),
    editedText(describeAge(summary.updatedAt)),
  ].join(' · ');
}

function CollectionIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
      className="shrink-0 text-fg-muted"
    >
      <rect x="2" y="3" width="12" height="10" rx="2" />
      <path d="M2 6h12" />
    </svg>
  );
}

/** Lists the user's collections with what is inside each; Enter or «Abrir» opens the selected one. */
export function CollectionPicker({ onClose }: CollectionPickerProps) {
  const { workspace, data } = useStores();
  const collections = useCollectionData((state) => state.collections);
  const openIds = useWorkspace((state) => state.workspace.openCollectionIds);
  const [summaries, setSummaries] = useState<Record<string, CollectionSummary>>({});
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void data
      .getState()
      .loadSummaries()
      .then((loaded) => {
        if (!cancelled)
          setSummaries(Object.fromEntries(loaded.map((summary) => [summary.id, summary])));
      });
    return () => {
      cancelled = true;
    };
  }, [data]);

  const needle = query.trim().toLowerCase();
  const matches = collections.filter((collection) =>
    collection.name.toLowerCase().includes(needle),
  );
  const current = matches.find((collection) => collection.id === selectedId) ?? matches[0];

  const open = async (collectionId: string) => {
    await workspace.getState().openCollection(collectionId);
    onClose();
  };

  const create = async (name: string) => {
    const collectionId = await data.getState().createCollection(name);
    await open(collectionId);
  };

  const move = (step: number) => {
    const index = current ? matches.indexOf(current) : -1;
    const next = matches[Math.min(matches.length - 1, Math.max(0, index + step))];
    if (next) setSelectedId(next.id);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') move(1);
    else if (event.key === 'ArrowUp') move(-1);
    else if (event.key === 'Enter' && current) void open(current.id);
    else return;
    event.preventDefault();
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
  if (importing) return <ImportDialog onClose={() => setImporting(false)} />;

  return (
    <Dialog
      title={es.picker.title}
      aside="Ctrl+O"
      widthRem={45}
      onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between">
          <Button onClick={() => setImporting(true)}>{es.picker.import}</Button>
          <div className="flex gap-2">
            <Button onClick={() => setCreating(true)}>{es.picker.newCollection}</Button>
            <Button
              variant="primary"
              disabled={!current}
              onClick={() => current && void open(current.id)}
            >
              {es.picker.open}
            </Button>
          </div>
        </div>
      }
    >
      {/* Arrow keys and Enter act on the list while the search box has the focus. */}
      <div onKeyDown={onKeyDown}>
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={es.picker.searchPlaceholder}
          aria-label={es.picker.searchPlaceholder}
          className="mb-3 w-full rounded border border-border bg-field px-2.5 py-2 text-fg"
        />
        <h3 className="mb-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
          {es.picker.mine}
        </h3>
        {matches.length === 0 ? (
          <p className="text-fg-muted">{es.picker.empty}</p>
        ) : (
          <ul className="max-h-72 overflow-y-auto">
            {matches.map((collection) => (
              <li key={collection.id}>
                <button
                  type="button"
                  aria-current={collection.id === current?.id}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left ${
                    collection.id === current?.id ? 'bg-selsoft' : 'hover:bg-sidebar'
                  }`}
                  onClick={() => setSelectedId(collection.id)}
                  onDoubleClick={() => void open(collection.id)}
                >
                  <CollectionIcon />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{collection.name}</span>
                    <span className="block truncate text-xs text-fg-muted">
                      {metaLine(summaries[collection.id])}
                    </span>
                  </span>
                  {openIds.includes(collection.id) && (
                    <span className="rounded-full border border-border px-2 text-xs text-fg-muted">
                      {es.picker.opened}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
