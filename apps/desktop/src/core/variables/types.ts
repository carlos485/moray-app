import type { SealedValue } from '../vault/types';

export interface Variable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
  isSecret: boolean;
  isProtected: boolean;
  /** The encrypted value of a protected variable; its `value` is empty. */
  sealed?: SealedValue | null;
}

export type CustomTarget =
  | { kind: 'all' }
  | { kind: 'collection'; collectionId: string }
  | { kind: 'environment'; collectionId: string; environmentId: string };

export interface CustomVariable extends Variable {
  targets: CustomTarget[];
}

export interface EnvironmentScope {
  id: string;
  name: string;
  variables: Variable[];
}

export interface CollectionScope {
  id: string;
  name: string;
  variables: Variable[];
  environments: EnvironmentScope[];
}

export interface VariableContext {
  collectionId: string;
  activeEnvironmentId: string | null;
  collectionVariables: Variable[];
  environmentVariables: Variable[];
  customVariables: CustomVariable[];
}

export type VariableSource = 'custom' | 'environment' | 'collection' | 'dynamic';

export interface ResolvedVariable {
  key: string;
  value: string;
  source: VariableSource;
  variableId: string | null;
  isProtected: boolean;
}
