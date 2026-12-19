import type {
  CollectionScope,
  CustomTarget,
  CustomVariable,
  Variable,
} from './types';

const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_.-]*$/;

export type VariableWarning =
  | { kind: 'overridden-by-environments'; environmentNames: string[] }
  | { kind: 'overrides-collection-variable'; environmentName: string }
  | { kind: 'overridden-by-custom' }
  | { kind: 'overrides-existing'; affected: AffectedVariable[] };

export interface AffectedVariable {
  collectionName: string;
  environmentName: string | null;
  replacedValue: string;
  isSecret: boolean;
}

export interface CustomConflict {
  existingId: string;
  target: CustomTarget;
}

export interface CustomCandidate {
  id?: string;
  key: string;
  targets: CustomTarget[];
}

export function isValidVariableName(name: string): boolean {
  return VARIABLE_NAME_PATTERN.test(name);
}

export function hasDuplicateKey(variables: Variable[], key: string, excludeId?: string): boolean {
  return variables.some((variable) => variable.key === key && variable.id !== excludeId);
}

function hasKey(variables: Variable[], key: string): Variable | undefined {
  return variables.find((variable) => variable.key === key);
}

function customCoversCollection(custom: CustomVariable, collectionId: string): boolean {
  return custom.targets.some(
    (target) =>
      target.kind === 'all' || ('collectionId' in target && target.collectionId === collectionId),
  );
}

function customCoversEnvironment(
  custom: CustomVariable,
  collectionId: string,
  environmentId: string,
): boolean {
  return custom.targets.some(
    (target) =>
      target.kind === 'all' ||
      (target.kind === 'collection' && target.collectionId === collectionId) ||
      (target.kind === 'environment' &&
        target.collectionId === collectionId &&
        target.environmentId === environmentId),
  );
}

function customWithKey(customs: CustomVariable[], key: string): CustomVariable[] {
  return customs.filter((custom) => custom.key === key);
}

export function warningsForCollectionVariable(
  key: string,
  collection: CollectionScope,
  customs: CustomVariable[],
): VariableWarning[] {
  const warnings: VariableWarning[] = [];
  const shadowing = collection.environments.filter((env) => hasKey(env.variables, key));
  if (shadowing.length > 0) {
    warnings.push({
      kind: 'overridden-by-environments',
      environmentNames: shadowing.map((env) => env.name),
    });
  }
  if (customWithKey(customs, key).some((custom) => customCoversCollection(custom, collection.id))) {
    warnings.push({ kind: 'overridden-by-custom' });
  }
  return warnings;
}

export function warningsForEnvironmentVariable(
  key: string,
  collection: CollectionScope,
  environmentId: string,
  customs: CustomVariable[],
): VariableWarning[] {
  const warnings: VariableWarning[] = [];
  const environment = collection.environments.find((env) => env.id === environmentId);
  if (environment && hasKey(collection.variables, key)) {
    warnings.push({ kind: 'overrides-collection-variable', environmentName: environment.name });
  }
  const covered = customWithKey(customs, key).some((custom) =>
    customCoversEnvironment(custom, collection.id, environmentId),
  );
  if (covered) warnings.push({ kind: 'overridden-by-custom' });
  return warnings;
}

function affectedBy(
  key: string,
  collection: CollectionScope,
  target: CustomTarget,
): AffectedVariable[] {
  const affected: AffectedVariable[] = [];
  const describe = (variable: Variable, environmentName: string | null): AffectedVariable => ({
    collectionName: collection.name,
    environmentName,
    replacedValue: variable.value,
    isSecret: variable.isSecret,
  });

  const inCollection = hasKey(collection.variables, key);
  const wholeCollection = target.kind !== 'environment';
  if (inCollection && wholeCollection) affected.push(describe(inCollection, null));

  for (const environment of collection.environments) {
    const inEnvironment = hasKey(environment.variables, key);
    const covered = wholeCollection || ('environmentId' in target && target.environmentId === environment.id);
    if (inEnvironment && covered) affected.push(describe(inEnvironment, environment.name));
  }
  return affected;
}

function targetAppliesTo(target: CustomTarget, collection: CollectionScope): boolean {
  return target.kind === 'all' || target.collectionId === collection.id;
}

export function warningsForCustomVariable(
  key: string,
  targets: CustomTarget[],
  collections: CollectionScope[],
): VariableWarning[] {
  const affected = targets.flatMap((target) =>
    collections
      .filter((collection) => targetAppliesTo(target, collection))
      .flatMap((collection) => affectedBy(key, collection, target)),
  );
  return affected.length > 0 ? [{ kind: 'overrides-existing', affected }] : [];
}

function sameSpecificityOverlap(a: CustomTarget, b: CustomTarget): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'all') return true;
  if (a.kind === 'collection' && b.kind === 'collection') return a.collectionId === b.collectionId;
  return (
    a.kind === 'environment' &&
    b.kind === 'environment' &&
    a.collectionId === b.collectionId &&
    a.environmentId === b.environmentId
  );
}

export function findCustomConflict(
  candidate: CustomCandidate,
  existing: CustomVariable[],
): CustomConflict | null {
  for (const other of existing) {
    if (other.id === candidate.id || other.key !== candidate.key) continue;
    for (const target of candidate.targets) {
      if (other.targets.some((otherTarget) => sameSpecificityOverlap(target, otherTarget))) {
        return { existingId: other.id, target };
      }
    }
  }
  return null;
}
