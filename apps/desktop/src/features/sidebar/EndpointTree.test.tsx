import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HttpMethod } from '../../core/model';
import type { EndpointRecord, FolderRecord } from '../../data/local/records';
import { EndpointTree } from './EndpointTree';
import { flattenTree } from './flatten-tree';
import type { TreeNode } from './sidebar-model';

const endpoint = (id: string): EndpointRecord => ({
  id,
  collectionId: 'c1',
  folderId: null,
  name: `endpoint ${id}`,
  method: HttpMethod.Get,
  url: `/${id}`,
  params: [],
  headers: [],
  body: { type: 'none' },
  auth: { type: 'none' },
  preScript: '',
  postScript: '',
  sortOrder: 0,
  rev: 0,
});

const folder = (id: string): FolderRecord => ({
  id,
  collectionId: 'c1',
  parentId: null,
  name: `folder ${id}`,
  sortOrder: 0,
});

const endpointNode = (id: string): TreeNode => ({ kind: 'endpoint', endpoint: endpoint(id) });

function manyEndpoints(count: number): TreeNode[] {
  return Array.from({ length: count }, (_, index) => endpointNode(String(index)));
}

const nested: TreeNode[] = [
  {
    kind: 'folder',
    folder: folder('f1'),
    children: [
      endpointNode('a'),
      { kind: 'folder', folder: folder('f2'), children: [endpointNode('b')] },
    ],
  },
  endpointNode('c'),
];

describe('flattenTree', () => {
  const names = (rows: ReturnType<typeof flattenTree>) =>
    rows.map((row) => (row.node.kind === 'endpoint' ? row.node.endpoint.id : row.node.folder.id));

  it('should_list_rows_in_screen_order_with_their_depth', () => {
    const rows = flattenTree(nested, () => true);

    expect(names(rows)).toEqual(['f1', 'a', 'f2', 'b', 'c']);
    expect(rows.map((row) => row.depth)).toEqual([0, 1, 1, 2, 0]);
  });

  it('should_hide_the_children_of_a_collapsed_folder', () => {
    expect(names(flattenTree(nested, (id) => id !== 'f1'))).toEqual(['f1', 'c']);
    expect(names(flattenTree(nested, (id) => id !== 'f2'))).toEqual(['f1', 'a', 'f2', 'c']);
  });
});

function renderTree(nodes: TreeNode[], onOpenEndpoint = vi.fn()) {
  return render(
    <div data-tree-scroll style={{ position: 'relative' }}>
      <EndpointTree
        nodes={nodes}
        selectedId={null}
        expandAll={false}
        onOpenEndpoint={onOpenEndpoint}
        onContextMenu={vi.fn()}
      />
    </div>,
  );
}

function scrollTo(container: HTMLElement, scrollTop: number, clientHeight = 400) {
  Object.defineProperty(container, 'clientHeight', { configurable: true, value: clientHeight });
  container.scrollTop = scrollTop;
  act(() => {
    fireEvent.scroll(container);
  });
}

describe('EndpointTree', () => {
  it('should_draw_every_row_when_the_tree_is_small', () => {
    renderTree(manyEndpoints(499));

    expect(screen.getAllByRole('button')).toHaveLength(499);
  });

  it('should_draw_only_the_rows_near_the_viewport_when_the_tree_is_large', () => {
    renderTree(manyEndpoints(5000));

    const drawn = screen.getAllByRole('button').length;
    expect(drawn).toBeGreaterThan(0);
    expect(drawn).toBeLessThan(120);
  });

  it('should_draw_the_rows_at_the_scroll_position_and_not_the_first_ones', () => {
    const { container } = renderTree(manyEndpoints(5000));
    const scroller = container.querySelector<HTMLElement>('[data-tree-scroll]') as HTMLElement;

    scrollTo(scroller, 28 * 2500);

    expect(screen.queryByText('endpoint 0')).not.toBeInTheDocument();
    expect(screen.getByText('endpoint 2500')).toBeInTheDocument();
    expect(screen.getAllByRole('button').length).toBeLessThan(120);
  });

  it('should_keep_the_scroll_height_of_the_whole_list_with_padding', () => {
    const { container } = renderTree(manyEndpoints(5000));
    const scroller = container.querySelector<HTMLElement>('[data-tree-scroll]') as HTMLElement;
    scrollTo(scroller, 28 * 2500);

    const list = container.querySelector('ul') as HTMLElement;
    const rowPx = 28;
    const padded = parseFloat(list.style.paddingTop) + parseFloat(list.style.paddingBottom);
    const drawn = screen.getAllByRole('button').length;

    expect(padded + drawn * rowPx).toBeCloseTo(5000 * rowPx, -1);
  });

  it('should_open_an_endpoint_when_its_row_is_clicked', () => {
    const open = vi.fn();
    renderTree(nested, open);

    fireEvent.click(screen.getByText('endpoint c'));

    expect(open).toHaveBeenCalledWith('c');
  });

  it('should_collapse_and_expand_a_folder', () => {
    renderTree(nested);
    expect(screen.getByText('endpoint a')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /folder f1/ }));
    expect(screen.queryByText('endpoint a')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /folder f1/ }));
    expect(screen.getByText('endpoint a')).toBeInTheDocument();
  });
});
