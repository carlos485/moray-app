import type { CustomTarget } from '../../core/variables/types';
import { es } from '../../i18n/es';

export interface TargetCollection {
  id: string;
  name: string;
  environments: { id: string; name: string }[];
}

export const ALL_COLLECTIONS: CustomTarget = { kind: 'all' };

export function sameTarget(a: CustomTarget, b: CustomTarget): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'all' || b.kind === 'all') return true;
  if (a.collectionId !== b.collectionId) return false;
  return (
    a.kind === 'collection' || (b.kind === 'environment' && a.environmentId === b.environmentId)
  );
}

export function hasTarget(targets: CustomTarget[], target: CustomTarget): boolean {
  return targets.some((candidate) => sameTarget(candidate, target));
}

export function toggleTarget(targets: CustomTarget[], target: CustomTarget): CustomTarget[] {
  return hasTarget(targets, target)
    ? targets.filter((candidate) => !sameTarget(candidate, target))
    : [...targets, target];
}

/** A target whose collection or environment no longer exists stays stored but inactive (SPEC §5.4). */
export function isTargetActive(target: CustomTarget, collections: TargetCollection[]): boolean {
  if (target.kind === 'all') return true;
  const collection = collections.find((candidate) => candidate.id === target.collectionId);
  if (!collection) return false;
  if (target.kind === 'collection') return true;
  return collection.environments.some((environment) => environment.id === target.environmentId);
}

export function targetLabel(target: CustomTarget, collections: TargetCollection[]): string {
  if (target.kind === 'all') return es.customVariables.targetAll;
  const collection = collections.find((candidate) => candidate.id === target.collectionId);
  const collectionName = collection?.name ?? es.customVariables.unknownCollection;
  if (target.kind === 'collection') return collectionName;
  const environmentName =
    collection?.environments.find((environment) => environment.id === target.environmentId)?.name ??
    es.customVariables.unknownEnvironment;
  return `${collectionName} / ${environmentName}`;
}
