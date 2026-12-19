import { useMemo } from 'react';
import type { CollectionScope } from '../../core/variables/types';
import { useCollectionData } from '../../state/stores-context';
import { buildCollectionScope } from '../variables/variable-validation';
import type { TargetCollection } from './targets';

interface TargetData {
  /** False until every collection's content is loaded; targets would look inactive before that. */
  ready: boolean;
  targetCollections: TargetCollection[];
  scopes: CollectionScope[];
}

export function useTargetData(): TargetData {
  const collections = useCollectionData((state) => state.collections);
  const contents = useCollectionData((state) => state.contents);

  return useMemo(() => {
    const loaded = collections.flatMap((collection) => {
      const content = contents[collection.id];
      return content ? [{ collection, content }] : [];
    });
    return {
      ready: loaded.length === collections.length,
      targetCollections: loaded.map(({ collection, content }) => ({
        id: collection.id,
        name: collection.name,
        environments: content.environments.map(({ id, name }) => ({ id, name })),
      })),
      scopes: loaded.map(({ collection, content }) => buildCollectionScope(collection, content)),
    };
  }, [collections, contents]);
}
