import { useState, type MouseEvent } from 'react';
import type { EndpointRecord, FolderRecord } from '../../data/local/records';
import { MethodBadge } from '../../ui/MethodBadge';
import type { TreeNode } from './sidebar-model';

export type TreeTarget =
  { kind: 'folder'; folder: FolderRecord } | { kind: 'endpoint'; endpoint: EndpointRecord };

interface EndpointTreeProps {
  nodes: TreeNode[];
  selectedId: string | null;
  /** While searching every folder is shown expanded so matches are visible. */
  expandAll: boolean;
  onOpenEndpoint: (endpointId: string) => void;
  onContextMenu: (event: MouseEvent, target: TreeTarget) => void;
}

const INDENT_PX = 12;

export function EndpointTree({
  nodes,
  selectedId,
  expandAll,
  onOpenEndpoint,
  onContextMenu,
}: EndpointTreeProps) {
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(new Set());

  const toggle = (folderId: string) =>
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (!next.delete(folderId)) next.add(folderId);
      return next;
    });

  const renderNodes = (level: TreeNode[], depth: number) =>
    level.map((node) => {
      const indent = { paddingLeft: depth * INDENT_PX + 4 };
      if (node.kind === 'endpoint') {
        const { endpoint } = node;
        return (
          <li key={endpoint.id}>
            <button
              type="button"
              style={indent}
              aria-current={endpoint.id === selectedId}
              className={`flex w-full items-center gap-2 rounded py-1 pr-2 text-left text-sm ${
                endpoint.id === selectedId ? 'bg-accent text-on-accent' : 'hover:bg-bar'
              }`}
              onClick={() => onOpenEndpoint(endpoint.id)}
              onContextMenu={(event) => onContextMenu(event, { kind: 'endpoint', endpoint })}
            >
              <MethodBadge method={endpoint.method} />
              <span className="truncate">{endpoint.name}</span>
            </button>
          </li>
        );
      }

      const expanded = expandAll || !collapsedIds.has(node.folder.id);
      return (
        <li key={node.folder.id}>
          <button
            type="button"
            style={indent}
            aria-expanded={expanded}
            className="flex w-full items-center gap-1 rounded py-1 pr-2 text-left text-sm hover:bg-bar"
            onClick={() => toggle(node.folder.id)}
            onContextMenu={(event) => onContextMenu(event, { kind: 'folder', folder: node.folder })}
          >
            <span aria-hidden="true" className="w-3 text-fg-muted">
              {expanded ? '▾' : '▸'}
            </span>
            <span className="truncate">{node.folder.name}</span>
          </button>
          {expanded && <ul>{renderNodes(node.children, depth + 1)}</ul>}
        </li>
      );
    });

  return <ul className="px-1">{renderNodes(nodes, 0)}</ul>;
}
