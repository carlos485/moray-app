import type { TreeNode } from './sidebar-model';

export interface TreeRow {
  node: TreeNode;
  depth: number;
}

/** The tree as the list of rows on screen, in order: a collapsed folder hides its children. */
export function flattenTree(
  nodes: TreeNode[],
  isExpanded: (folderId: string) => boolean,
  depth = 0,
): TreeRow[] {
  return nodes.flatMap((node) => {
    const row: TreeRow = { node, depth };
    if (node.kind === 'endpoint' || !isExpanded(node.folder.id)) return [row];
    return [row, ...flattenTree(node.children, isExpanded, depth + 1)];
  });
}
