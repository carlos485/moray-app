import { useEffect, useState } from 'react';
import type { CollectionSummary } from '../../data/local/repositories/collections';
import { useCollectionData, useStores } from '../../state/stores-context';

export interface CollectionSummaries {
  byId: Record<string, CollectionSummary>;
  failed: boolean;
}

/** What each collection holds (counts, environments, last edit), reloaded when the list changes. */
export function useCollectionSummaries(): CollectionSummaries {
  const { data } = useStores();
  const collections = useCollectionData((state) => state.collections);
  const [summaries, setSummaries] = useState<CollectionSummaries>({ byId: {}, failed: false });

  useEffect(() => {
    let cancelled = false;
    data
      .getState()
      .loadSummaries()
      .then((loaded) => {
        if (cancelled) return;
        setSummaries({
          byId: Object.fromEntries(loaded.map((summary) => [summary.id, summary])),
          failed: false,
        });
      })
      .catch((error: unknown) => {
        console.error('Could not load the collection summaries', error);
        if (!cancelled) setSummaries({ byId: {}, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [data, collections]);

  return summaries;
}
