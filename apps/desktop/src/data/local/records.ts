import type { CollectionColor } from '../../core/collections/collection-color';
import type { Auth, Endpoint } from '../../core/model';
import type { Variable } from '../../core/variables/types';

export interface CollectionRecord {
  id: string;
  name: string;
  description: string;
  color: CollectionColor;
  auth: Auth;
  rev: number;
}

export interface FolderRecord {
  id: string;
  collectionId: string;
  parentId: string | null;
  name: string;
  sortOrder: number;
}

export interface EndpointRecord extends Endpoint {
  id: string;
  collectionId: string;
  folderId: string | null;
  name: string;
  preScript: string;
  postScript: string;
  sortOrder: number;
  rev: number;
}

export interface EnvironmentRecord {
  id: string;
  collectionId: string;
  name: string;
  baseUrl: string | null;
  color: CollectionColor;
  /** `null` means the environment inherits the collection auth. */
  auth: Auth | null;
  sortOrder: number;
}

export interface VariableRecord extends Variable {
  collectionId: string;
  environmentId: string | null;
}

export interface DraftRecord {
  endpointId: string;
  collectionId: string;
  endpoint: EndpointRecord;
  baseRev: number;
  updatedAt: string;
}
