import { useMemo } from 'react';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import type { CollectionContent } from '../../state/collection-data-store';
import { useCollectionData, useWorkspace } from '../../state/stores-context';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';
import {
  buildEditorContext,
  createVariableInfoProvider,
  type EditorContext,
} from './editor-context';

export function useEditorContext(
  collectionId: string,
  content: CollectionContent,
  onCreateVariable?: (name: string) => void,
): { context: EditorContext; variableInfo: VariableInfoProvider } {
  const collection = useCollectionData(
    (state) => state.collections.find((candidate) => candidate.id === collectionId) ?? null,
  );
  const customVariables = useCollectionData((state) => state.customVariables);
  const activeEnvironmentId = useWorkspace((state) =>
    getActiveEnvironmentId(state.workspace, collectionId),
  );

  const context = useMemo(
    () =>
      buildEditorContext({
        collectionId,
        collection,
        content,
        customVariables,
        activeEnvironmentId,
      }),
    [collectionId, collection, content, customVariables, activeEnvironmentId],
  );
  const variableInfo = useMemo(
    () => createVariableInfoProvider(context, onCreateVariable),
    [context, onCreateVariable],
  );
  return { context, variableInfo };
}
