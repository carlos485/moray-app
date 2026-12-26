import { useCallback } from 'react';
import { es } from '../../i18n/es';
import { useStores } from '../../state/stores-context';

/** Creates an unsaved endpoint in the collection (or one of its folders) and opens it. */
export function useCreateEndpoint(collectionId: string) {
  const { workspace, data } = useStores();
  return useCallback(
    async (folderId: string | null = null) => {
      const endpointId = await data
        .getState()
        .createEndpointDraft(collectionId, folderId, es.sidebar.untitled);
      await workspace.getState().openEndpoint(collectionId, endpointId);
    },
    [collectionId, data, workspace],
  );
}
