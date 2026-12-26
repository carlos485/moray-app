import { useState } from 'react';
import {
  CollectionFilter,
  CollectionSort,
  listForHome,
  type UpdatedAtById,
} from '../../core/collections/collection-list';
import type { CollectionRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import { useCollectionData, useStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { WATERCOLOR_FILTERS, WATERCOLOR_PALETTE } from '../../ui/watercolor/constants';
import { ExampleCollectionDialog } from '../collections/ExampleCollectionDialog';
import { NewCollectionDialog } from '../collections/NewCollectionDialog';
import { useCollectionSummaries } from '../collections/use-collection-summaries';
import { ImportDialog } from '../import/ImportDialog';
import { useShortcuts } from '../layout/use-shortcuts';
import { CollectionCard } from './CollectionCard';
import { EmptyHome } from './EmptyHome';
import { Greeting } from './Greeting';
import { HomeNav } from './HomeNav';

type HomeDialog = 'create' | 'import' | 'example';

interface HomeScreenProps {
  onCustomVariables: () => void;
  onSettings: () => void;
}

const FILTERS = Object.values(CollectionFilter);
const SORTS = Object.values(CollectionSort);
const SEGMENT_CLASS = 'px-3 py-1.5 enabled:hover:bg-chip';

function BottomWash() {
  const palette = WATERCOLOR_PALETTE;
  const wash = { opacity: 'var(--wash-opacity)' };
  return (
    <svg
      width="420"
      height="220"
      viewBox="0 0 420 220"
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-12.5 -right-15"
    >
      <g filter={`url(#${WATERCOLOR_FILTERS.wash})`} style={wash}>
        <ellipse cx="260" cy="110" rx="190" ry="90" fill={palette.siena} />
        <ellipse cx="270" cy="115" rx="120" ry="56" fill={palette.ocre} />
        <ellipse cx="275" cy="118" rx="60" ry="28" fill={palette.salvia} />
      </g>
    </svg>
  );
}

function FilterGroup({
  value,
  onChange,
}: {
  value: CollectionFilter;
  onChange: (filter: CollectionFilter) => void;
}) {
  return (
    <div
      role="group"
      aria-label={es.home.filterLabel}
      className="flex divide-x divide-border overflow-hidden rounded-md border border-border-strong"
    >
      {FILTERS.map((filter) => (
        <button
          key={filter}
          type="button"
          aria-pressed={filter === value}
          className={`${SEGMENT_CLASS} ${filter === value ? 'bg-sel' : ''}`}
          onClick={() => onChange(filter)}
        >
          {es.home.filters[filter]}
        </button>
      ))}
    </div>
  );
}

function ListBody({
  collections,
  summaries,
  filter,
  onOpen,
}: {
  collections: CollectionRecord[];
  summaries: ReturnType<typeof useCollectionSummaries>['byId'];
  filter: CollectionFilter;
  onOpen: (collectionId: string) => void;
}) {
  if (collections.length === 0) {
    const message = filter === CollectionFilter.Shared ? es.home.noShared : es.home.noMatches;
    return <p className="text-fg-muted">{message}</p>;
  }
  return (
    <ul className="grid grid-cols-3 gap-3.5">
      {collections.map((collection) => (
        <li key={collection.id} className="flex *:flex-1">
          <CollectionCard
            collection={collection}
            summary={summaries[collection.id]}
            onOpen={() => onOpen(collection.id)}
          />
        </li>
      ))}
    </ul>
  );
}

export function HomeScreen({ onCustomVariables, onSettings }: HomeScreenProps) {
  const { workspace } = useStores();
  const collections = useCollectionData((state) => state.collections);
  const { byId: summaries, failed } = useCollectionSummaries();
  const [dialog, setDialog] = useState<HomeDialog | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CollectionFilter>(CollectionFilter.All);
  const [sort, setSort] = useState<CollectionSort>(CollectionSort.Recent);
  const create = () => setDialog('create');
  useShortcuts({ newEndpoint: create });

  const updatedAt: UpdatedAtById = Object.fromEntries(
    Object.entries(summaries).map(([id, summary]) => [id, summary.updatedAt]),
  );
  const visible = listForHome(collections, updatedAt, { query, filter, sort });
  const closeDialog = () => setDialog(null);

  const dialogs = (
    <>
      {dialog === 'create' && <NewCollectionDialog onClose={closeDialog} />}
      {dialog === 'import' && <ImportDialog onClose={closeDialog} />}
      {dialog === 'example' && <ExampleCollectionDialog onClose={closeDialog} />}
    </>
  );

  if (collections.length === 0) {
    return (
      <div className="min-h-0 flex-1 bg-bg">
        <EmptyHome
          onCreate={create}
          onImport={() => setDialog('import')}
          onExample={() => setDialog('example')}
        />
        {dialogs}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1">
      <HomeNav
        collectionCount={collections.length}
        sharedCount={0}
        sharedSelected={filter === CollectionFilter.Shared}
        onSelectCollections={() => setFilter(CollectionFilter.All)}
        onSelectShared={() => setFilter(CollectionFilter.Shared)}
        onCustomVariables={onCustomVariables}
        onSettings={onSettings}
      />
      <main className="relative min-w-0 flex-1 overflow-y-auto">
        <BottomWash />
        <div className="relative flex max-w-295 flex-col gap-4.5 px-8 py-7">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-65 flex-1">
              <h1 className="mb-1 text-2xl font-semibold">
                <Greeting />
              </h1>
              <p className="text-fg-muted">{es.home.subtitle}</p>
            </div>
            <Button onClick={() => setDialog('import')}>{es.home.import}</Button>
            <Button variant="primary" onClick={create}>
              {es.home.newCollection}
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={query}
              aria-label={es.home.searchLabel}
              placeholder={es.home.searchPlaceholder}
              className="h-8.5 min-w-60 max-w-105 flex-1 rounded-md border border-border-strong bg-field px-2.5 focus:border-accent focus:outline-none"
              onChange={(event) => setQuery(event.target.value)}
            />
            <FilterGroup value={filter} onChange={setFilter} />
            <label className="ml-auto flex items-center gap-1.5 text-fg-muted">
              {es.home.sortLabel}
              <select
                value={sort}
                className="rounded border border-border-strong bg-field px-1.5 py-1 text-fg"
                onChange={(event) => setSort(event.target.value as CollectionSort)}
              >
                {SORTS.map((candidate) => (
                  <option key={candidate} value={candidate}>
                    {es.home.sorts[candidate]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {failed && (
            <p role="alert" className="text-method-delete">
              {es.home.loadFailed}
            </p>
          )}
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            {es.home.headings[sort]}
          </h2>
          <ListBody
            collections={visible}
            summaries={summaries}
            filter={filter}
            onOpen={(collectionId) => void workspace.getState().openCollection(collectionId)}
          />
        </div>
      </main>
      {dialogs}
    </div>
  );
}
