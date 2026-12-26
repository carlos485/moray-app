import { useCallback } from 'react';
import type { ImportedCollection } from '../../core/importers/types';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';

/** Writes a whole collection, opens it, and optionally starts its first endpoint. */
export function useCreateCollection() {
  const { data, workspace } = useStores();
  return useCallback(
    async (collection: ImportedCollection, startFirstEndpoint: boolean): Promise<void> => {
      const collectionId = await data.getState().importCollection(collection);
      await workspace.getState().openCollection(collectionId);
      if (!startFirstEndpoint) return;
      const endpointId = await data
        .getState()
        .createEndpointDraft(collectionId, null, es.sidebar.untitled);
      await workspace.getState().openEndpoint(collectionId, endpointId);
    },
    [data, workspace],
  );
}
