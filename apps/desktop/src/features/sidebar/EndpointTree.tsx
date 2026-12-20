import { useEffect, useMemo, useRef, useState, type MouseEvent, type RefObject } from 'react';
import { VIRTUALIZE_FROM, visibleRows } from '../../core/tree/virtual-window';
import type { EndpointRecord, FolderRecord } from '../../data/local/records';
import { MethodBadge } from '../../ui/MethodBadge';
import { flattenTree, type TreeRow } from './flatten-tree';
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
/** One row is `py-1` plus a `text-sm` line: 1.75rem, so it follows the font size setting. */
const ROW_HEIGHT_REM = 1.75;
const DEFAULT_ROOT_FONT_PX = 16;
/** Until the container reports its size, assume a tall window rather than draw nothing. */
const ASSUMED_VIEWPORT_PX = 800;
/** The scrolling ancestor the sidebar marks for the tree to follow. */
const SCROLL_ROOT_SELECTOR = '[data-tree-scroll]';

function rootFontSizePx(): number {
  const size = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(size) && size > 0 ? size : DEFAULT_ROOT_FONT_PX;
}

interface Viewport {
  scrollTop: number;
  height: number;
}

/** Follows the scroll position and size of the sidebar's scrolling container. */
function useScrollViewport(list: RefObject<HTMLElement | null>): Viewport {
  const [viewport, setViewport] = useState<Viewport>({
    scrollTop: 0,
    height: ASSUMED_VIEWPORT_PX,
  });

  useEffect(() => {
    const scroller = list.current?.closest<HTMLElement>(SCROLL_ROOT_SELECTOR);
    if (!scroller) return undefined;
    const update = () =>
      setViewport({
        scrollTop: Math.max(0, scroller.scrollTop - (list.current?.offsetTop ?? 0)),
        height: scroller.clientHeight || ASSUMED_VIEWPORT_PX,
      });
    scroller.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    observer?.observe(scroller);
    return () => {
      scroller.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [list]);

  return viewport;
}

interface RowProps {
  row: TreeRow;
  selectedId: string | null;
  expanded: boolean;
  onToggle: (folderId: string) => void;
  onOpenEndpoint: (endpointId: string) => void;
  onContextMenu: (event: MouseEvent, target: TreeTarget) => void;
}

function TreeRowItem({
  row,
  selectedId,
  expanded,
  onToggle,
  onOpenEndpoint,
  onContextMenu,
}: RowProps) {
  const { node, depth } = row;
  const indent = { paddingLeft: depth * INDENT_PX + 4 };
  const height = { height: `${ROW_HEIGHT_REM}rem` };

  if (node.kind === 'endpoint') {
    const { endpoint } = node;
    const selected = endpoint.id === selectedId;
    return (
      <li style={height}>
        <button
          type="button"
          style={indent}
          aria-current={selected}
          className={`flex h-full w-full items-center gap-2 rounded pr-2 text-left text-sm ${
            selected ? 'bg-accent text-on-accent' : 'hover:bg-bar'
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

  return (
    <li style={height}>
      <button
        type="button"
        style={indent}
        aria-expanded={expanded}
        className="flex h-full w-full items-center gap-1 rounded pr-2 text-left text-sm hover:bg-bar"
        onClick={() => onToggle(node.folder.id)}
        onContextMenu={(event) => onContextMenu(event, { kind: 'folder', folder: node.folder })}
      >
        <span aria-hidden="true" className="w-3 text-fg-muted">
          {expanded ? '▾' : '▸'}
        </span>
        <span className="truncate">{node.folder.name}</span>
      </button>
    </li>
  );
}

/**
 * The folder tree as one flat list of fixed-height rows. From `VIRTUALIZE_FROM` rows on, only the
 * rows near the viewport are in the DOM and padding stands in for the rest (SPEC §14).
 */
export function EndpointTree({
  nodes,
  selectedId,
  expandAll,
  onOpenEndpoint,
  onContextMenu,
}: EndpointTreeProps) {
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(new Set());
  const list = useRef<HTMLUListElement>(null);
  const viewport = useScrollViewport(list);

  const isExpanded = (folderId: string) => expandAll || !collapsedIds.has(folderId);
  const rows = useMemo(
    () => flattenTree(nodes, (folderId) => expandAll || !collapsedIds.has(folderId)),
    [nodes, expandAll, collapsedIds],
  );

  const toggle = (folderId: string) =>
    setCollapsedIds((current) => {
      const next = new Set(current);
      if (!next.delete(folderId)) next.add(folderId);
      return next;
    });

  const rowHeight = ROW_HEIGHT_REM * rootFontSizePx();
  const range = visibleRows({
    rowCount: rows.length,
    rowHeight,
    scrollTop: viewport.scrollTop,
    viewportHeight: viewport.height,
  });
  const virtualized = rows.length >= VIRTUALIZE_FROM;
  const padding = virtualized
    ? {
        paddingTop: range.start * rowHeight,
        paddingBottom: (rows.length - range.end) * rowHeight,
      }
    : undefined;

  return (
    <ul ref={list} className="px-1" style={padding}>
      {rows.slice(range.start, range.end).map((row) => (
        <TreeRowItem
          key={row.node.kind === 'endpoint' ? row.node.endpoint.id : row.node.folder.id}
          row={row}
          selectedId={selectedId}
          expanded={row.node.kind === 'folder' && isExpanded(row.node.folder.id)}
          onToggle={toggle}
          onOpenEndpoint={onOpenEndpoint}
          onContextMenu={onContextMenu}
        />
      ))}
    </ul>
  );
}
