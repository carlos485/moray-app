import { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { CollectionDataStore } from './collection-data-store';
import type { ResponseStore } from './response-store';
import type { Stores } from './stores';
import type { WorkspaceStore } from './workspace-store';

export const StoresContext = createContext<Stores | null>(null);

export function useStores(): Stores {
  const stores = useContext(StoresContext);
  if (!stores)
    throw new Error('StoresContext is missing: wrap the tree in <StoresContext.Provider>.');
  return stores;
}

/** `null` outside a workspace, for UI that also renders on its own (tests, sign-out dialog). */
export function useOptionalStores(): Stores | null {
  return useContext(StoresContext);
}

export function useWorkspace<Selected>(selector: (state: WorkspaceStore) => Selected): Selected {
  return useStore(useStores().workspace, selector);
}

export function useCollectionData<Selected>(
  selector: (state: CollectionDataStore) => Selected,
): Selected {
  return useStore(useStores().data, selector);
}

export function useResponses<Selected>(selector: (state: ResponseStore) => Selected): Selected {
  return useStore(useStores().response, selector);
}
