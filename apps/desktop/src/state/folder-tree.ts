import type { EndpointRecord, FolderRecord } from '../data/local/records';

/** Ids of the folder and of every folder nested inside it. */
export function folderSubtreeIds(folders: FolderRecord[], folderId: string): string[] {
  const children = folders.filter((folder) => folder.parentId === folderId);
  return [folderId, ...children.flatMap((child) => folderSubtreeIds(folders, child.id))];
}

/** Endpoints that disappear when `folderId` is deleted: its own and those of nested folders. */
export function endpointIdsInFolder(
  folders: FolderRecord[],
  endpoints: EndpointRecord[],
  folderId: string,
): string[] {
  const subtree = new Set(folderSubtreeIds(folders, folderId));
  return endpoints
    .filter((endpoint) => endpoint.folderId !== null && subtree.has(endpoint.folderId))
    .map((endpoint) => endpoint.id);
}
