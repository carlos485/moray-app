import { useState, type KeyboardEvent } from 'react';
import { describeAge } from '../../core/format/age';
import type { CollectionSummary } from '../../data/local/repositories/collections';
import { es } from '../../i18n/es';
import { useCollectionData, useWorkspace } from '../../state/stores-context';
import { COLLECTION_COLOR_HEX } from '../../ui/collection-colors';
import { CollectionIcon } from '../../ui/CollectionIcon';
import { Kbd } from '../../ui/Kbd';
import { editedText } from '../collections/age-text';
import { useCollectionSummaries } from '../collections/use-collection-summaries';

function metaLine(summary: CollectionSummary | undefined): string {
  if (!summary) return '';
  return [
    es.picker.endpoints(summary.endpointCount),
    es.picker.environments(summary.environmentCount),
    editedText(describeAge(summary.updatedAt)),
  ].join(' · ');
}

/** Lists the user's collections; the arrows move the selection and Enter opens it. */
export function CollectionList({ onOpen }: { onOpen: (collectionId: string) => void }) {
  const collections = useCollectionData((state) => state.collections);
  const openIds = useWorkspace((state) => state.workspace.openCollectionIds);
  const { byId: summaries } = useCollectionSummaries();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const copy = es.newTab;

  const needle = query.trim().toLowerCase();
  const matches = collections.filter((collection) =>
    collection.name.toLowerCase().includes(needle),
  );
  const current =
    matches.find((collection) => collection.id === selectedId) ??
    matches.find((collection) => !openIds.includes(collection.id)) ??
    matches[0];

  const move = (step: number) => {
    const index = current ? matches.indexOf(current) : -1;
    const next = matches[Math.min(matches.length - 1, Math.max(0, index + step))];
    if (next) setSelectedId(next.id);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown') move(1);
    else if (event.key === 'ArrowUp') move(-1);
    else if (event.key === 'Enter' && current) onOpen(current.id);
    else return;
    event.preventDefault();
  };

  return (
    <section aria-label={copy.openExisting} className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center gap-2 rounded-md border border-accent bg-field px-2.5 py-1.75">
        <input
          autoFocus
          value={query}
          aria-label={copy.searchLabel}
          placeholder={copy.searchPlaceholder}
          className="min-w-0 flex-1 bg-transparent text-fg outline-none"
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <span className="text-[11.5px] text-fg-muted">{copy.count(collections.length)}</span>
      </div>
      <h2 className="px-0.5 pt-2 pb-0.5 text-[11px] font-semibold tracking-wider text-fg-muted uppercase">
        {es.picker.mine}
      </h2>
      {matches.length === 0 && <p className="px-0.5 text-fg-muted">{es.picker.empty}</p>}
      <ul className="flex flex-col gap-1.5">
        {matches.map((collection) => {
          const selected = collection.id === current?.id;
          const isOpen = openIds.includes(collection.id);
          return (
            <li key={collection.id}>
              <button
                type="button"
                aria-current={selected ? 'true' : undefined}
                className={`flex w-full items-center gap-2.5 rounded-md border px-2.5 py-1.75 text-left ${
                  selected ? 'border-accent bg-selsoft' : 'border-transparent hover:bg-chip'
                }`}
                onClick={() => onOpen(collection.id)}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: COLLECTION_COLOR_HEX[collection.color] }}
                />
                <CollectionIcon />
                <span className="flex min-w-0 flex-1 flex-col gap-px">
                  <span className="truncate font-medium">{collection.name}</span>
                  <span className="truncate text-xs text-fg-muted">
                    {metaLine(summaries[collection.id])}
                  </span>
                </span>
                {isOpen && (
                  <span className="rounded-full border border-border-strong px-2 py-px text-[11.5px] text-fg-muted">
                    {copy.alreadyOpen}
                  </span>
                )}
                {!isOpen && selected && (
                  <span className="flex items-center gap-1.5 text-xs text-accent">
                    {copy.openHere} <Kbd>Enter</Kbd>
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mx-0.5 mt-1.5 text-xs text-fg-muted">{copy.oneTabNote}</p>
    </section>
  );
}
