export enum CollectionFilter {
  All = 'all',
  Mine = 'mine',
  Shared = 'shared',
}

export enum CollectionSort {
  Recent = 'recent',
  Name = 'name',
}

export interface CollectionListOptions {
  query: string;
  filter: CollectionFilter;
  sort: CollectionSort;
}

/** What the list needs to know about a collection; richer records pass through untouched. */
export interface ListedCollection {
  id: string;
  name: string;
  description: string;
}

/** The latest edit of each collection by id; collections without one sort last. */
export type UpdatedAtById = Readonly<Record<string, string | undefined>>;

function matchesQuery(collection: ListedCollection, needle: string): boolean {
  return (
    collection.name.toLowerCase().includes(needle) ||
    collection.description.toLowerCase().includes(needle)
  );
}

function byRecent(updatedAt: UpdatedAtById) {
  return (a: ListedCollection, b: ListedCollection) =>
    (updatedAt[b.id] ?? '').localeCompare(updatedAt[a.id] ?? '') ||
    a.name.localeCompare(b.name, 'es');
}

function byName(a: ListedCollection, b: ListedCollection) {
  return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
}

/** Search, filter and order for the home screen. */
export function listForHome<Collection extends ListedCollection>(
  collections: readonly Collection[],
  updatedAt: UpdatedAtById,
  options: CollectionListOptions,
): Collection[] {
  // Sharing arrives with Phase 4b: until then every collection is the user's own.
  if (options.filter === CollectionFilter.Shared) return [];
  const needle = options.query.trim().toLowerCase();
  const matching = collections.filter((collection) => matchesQuery(collection, needle));
  return matching.sort(options.sort === CollectionSort.Name ? byName : byRecent(updatedAt));
}
