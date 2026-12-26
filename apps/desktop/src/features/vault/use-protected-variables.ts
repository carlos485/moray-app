import { useEffect, useState } from 'react';
import type { ProtectedVariable } from '../../data/local/repositories/protected-variables';
import { useCollectionData, useStores } from '../../state/stores-context';

/** Every protected variable of the account, reloaded when the local data changes. */
export function useProtectedVariables(): ProtectedVariable[] {
  const { data } = useStores();
  const contents = useCollectionData((state) => state.contents);
  const customVariables = useCollectionData((state) => state.customVariables);
  const [variables, setVariables] = useState<ProtectedVariable[]>([]);

  useEffect(() => {
    let cancelled = false;
    data
      .getState()
      .loadProtectedVariables()
      .then((loaded) => {
        if (!cancelled) setVariables(loaded);
      })
      .catch((error: unknown) => console.error('Could not list the protected variables', error));
    return () => {
      cancelled = true;
    };
  }, [data, contents, customVariables]);

  return variables;
}
