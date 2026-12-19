import type { Stores } from '../../state/stores';
import { knownEndpointIds } from '../sidebar/sidebar-model';

/**
 * Reloads what the screens show after the sync engine rewrote local rows: collections, the content
 * of every loaded collection, and closes tabs and endpoints that no longer exist. Unsaved drafts
 * survive because `loadContent` overlays them.
 */
export async function refreshFromDisk({ data, workspace }: Stores): Promise<void> {
  await data.getState().loadCollections();
  const existing = new Set(data.getState().collections.map((collection) => collection.id));
  const loaded = Object.keys(data.getState().contents);

  for (const collectionId of loaded.filter((id) => !existing.has(id))) {
    data.setState((state) => {
      const contents = { ...state.contents };
      delete contents[collectionId];
      return { contents };
    });
  }
  for (const collectionId of workspace.getState().workspace.openCollectionIds) {
    if (!existing.has(collectionId)) await workspace.getState().closeCollection(collectionId);
  }
  for (const collectionId of loaded.filter((id) => existing.has(id))) {
    const content = await data.getState().loadContent(collectionId);
    await workspace.getState().pruneEndpoints(collectionId, knownEndpointIds(content));
  }
}
