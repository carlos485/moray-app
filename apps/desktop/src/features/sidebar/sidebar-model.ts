import type { CollectionContent } from '../../state/collection-data-store';
import type { EndpointRecord, FolderRecord } from '../../data/local/records';

export interface FolderNode {
  kind: 'folder';
  folder: FolderRecord;
  children: TreeNode[];
}

export interface EndpointNode {
  kind: 'endpoint';
  endpoint: EndpointRecord;
}

export type TreeNode = FolderNode | EndpointNode;

export interface OpenEndpointRow {
  endpoint: EndpointRecord;
  hasDraft: boolean;
}

function matchesQuery(endpoint: EndpointRecord, query: string): boolean {
  return endpoint.name.toLowerCase().includes(query) || endpoint.url.toLowerCase().includes(query);
}

function buildLevel(
  parentId: string | null,
  folders: FolderRecord[],
  endpoints: EndpointRecord[],
  query: string,
): TreeNode[] {
  const folderNodes = folders
    .filter((folder) => folder.parentId === parentId)
    .map((folder): FolderNode => ({
      kind: 'folder',
      folder,
      children: buildLevel(folder.id, folders, endpoints, query),
    }))
    // While searching, folders without matches are hidden; otherwise empty folders stay visible.
    .filter((node) => query === '' || node.children.length > 0);
  const endpointNodes = endpoints
    .filter((endpoint) => endpoint.folderId === parentId && matchesQuery(endpoint, query))
    .map((endpoint): TreeNode => ({ kind: 'endpoint', endpoint }));
  return [...folderNodes, ...endpointNodes];
}

/** Folder tree with endpoints; a non-empty `query` keeps only endpoints matching by name or URL. */
export function buildTree(content: CollectionContent, query: string): TreeNode[] {
  return buildLevel(null, content.folders, content.endpoints, query.trim().toLowerCase());
}

/** The draft, when there is one, is what the user sees; new unsaved endpoints exist only as drafts. */
export function resolveOpenEndpoints(
  content: CollectionContent,
  openIds: string[],
): OpenEndpointRow[] {
  return openIds.flatMap((id) => {
    const draft = content.drafts.find((candidate) => candidate.endpointId === id);
    const endpoint = draft?.endpoint ?? content.endpoints.find((candidate) => candidate.id === id);
    return endpoint ? [{ endpoint, hasDraft: draft !== undefined }] : [];
  });
}

export function knownEndpointIds(content: CollectionContent): Set<string> {
  return new Set([
    ...content.endpoints.map((endpoint) => endpoint.id),
    ...content.drafts.map((draft) => draft.endpointId),
  ]);
}
