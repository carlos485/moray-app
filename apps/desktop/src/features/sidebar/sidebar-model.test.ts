import { describe, expect, it } from 'vitest';
import { HttpMethod } from '../../core/model';
import type { DraftRecord, EndpointRecord, FolderRecord } from '../../data/local/records';
import type { CollectionContent } from '../../state/collection-data-store';
import { buildTree, knownEndpointIds, resolveOpenEndpoints } from './sidebar-model';

const COLLECTION = 'c1';

function endpoint(
  id: string,
  name: string,
  folderId: string | null = null,
  url = '',
): EndpointRecord {
  return {
    id,
    collectionId: COLLECTION,
    folderId,
    name,
    method: HttpMethod.Get,
    url,
    params: [],
    headers: [],
    body: { type: 'none' },
    auth: { type: 'inherit' },
    preScript: '',
    postScript: '',
    sortOrder: 0,
    rev: 1,
  };
}

function folder(id: string, name: string, parentId: string | null = null): FolderRecord {
  return { id, collectionId: COLLECTION, parentId, name, sortOrder: 0 };
}

function draftOf(record: EndpointRecord): DraftRecord {
  return {
    endpointId: record.id,
    collectionId: COLLECTION,
    endpoint: record,
    baseRev: 1,
    updatedAt: '',
  };
}

const content: CollectionContent = {
  folders: [folder('f1', 'Usuarios'), folder('f2', 'Admin', 'f1'), folder('f3', 'Pedidos')],
  endpoints: [
    endpoint('e1', 'Listar', 'f1', '/users'),
    endpoint('e2', 'Crear admin', 'f2', '/admin'),
    endpoint('e3', 'Salud', null, '/health'),
  ],
  drafts: [],
  environments: [],
  variables: [],
};

describe('buildTree', () => {
  it('should_nest_folders_before_root_endpoints_when_query_is_empty', () => {
    const tree = buildTree(content, '');

    expect(tree.map((node) => node.kind)).toEqual(['folder', 'folder', 'endpoint']);
    const users = tree[0];
    expect(users.kind === 'folder' && users.children.map((child) => child.kind)).toEqual([
      'folder',
      'endpoint',
    ]);
  });

  it('should_keep_only_matching_branches_when_searching_by_url', () => {
    const tree = buildTree(content, '/ADMIN');

    expect(tree).toHaveLength(1);
    const users = tree[0];
    expect(users.kind === 'folder' && users.folder.name).toBe('Usuarios');
  });

  it('should_return_nothing_when_no_endpoint_matches', () => {
    expect(buildTree(content, 'zzz')).toEqual([]);
  });
});

describe('resolveOpenEndpoints', () => {
  it('should_prefer_draft_and_flag_it_when_endpoint_has_changes', () => {
    const edited = { ...endpoint('e1', 'Listar editado') };

    const rows = resolveOpenEndpoints({ ...content, drafts: [draftOf(edited)] }, ['e1']);

    expect(rows).toEqual([{ endpoint: edited, hasDraft: true }]);
  });

  it('should_include_unsaved_endpoint_when_only_a_draft_exists', () => {
    const unsaved = endpoint('new', 'Sin título');

    const rows = resolveOpenEndpoints({ ...content, drafts: [draftOf(unsaved)] }, ['new']);

    expect(rows).toEqual([{ endpoint: unsaved, hasDraft: true }]);
  });

  it('should_skip_ids_that_do_not_exist_anymore', () => {
    expect(resolveOpenEndpoints(content, ['gone'])).toEqual([]);
  });
});

describe('knownEndpointIds', () => {
  it('should_include_saved_endpoints_and_drafts', () => {
    const ids = knownEndpointIds({ ...content, drafts: [draftOf(endpoint('new', 'Sin título'))] });

    expect([...ids].sort()).toEqual(['e1', 'e2', 'e3', 'new']);
  });
});
