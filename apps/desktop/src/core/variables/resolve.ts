import {
  isDynamicName,
  resolveDynamic,
  systemDynamicProvider,
  type DynamicProvider,
} from './dynamic';
import type {
  CustomTarget,
  CustomVariable,
  ResolvedVariable,
  Variable,
  VariableContext,
} from './types';

const PLACEHOLDER_PATTERN = /\{\{\s*([^{}]+?)\s*\}\}/g;

export interface Interpolation {
  text: string;
  unresolved: string[];
}

export function protectedMarker(variableId: string): string {
  return `⟦protected:${variableId}⟧`;
}

export function extractVariableNames(template: string): string[] {
  const names = new Set<string>();
  for (const match of template.matchAll(PLACEHOLDER_PATTERN)) {
    names.add(match[1]);
  }
  return [...names];
}

function targetSpecificity(target: CustomTarget, context: VariableContext): number {
  switch (target.kind) {
    case 'environment':
      return target.collectionId === context.collectionId &&
        target.environmentId === context.activeEnvironmentId
        ? 3
        : 0;
    case 'collection':
      return target.collectionId === context.collectionId ? 2 : 0;
    case 'all':
      return 1;
  }
}

function customSpecificity(variable: CustomVariable, context: VariableContext): number {
  return Math.max(0, ...variable.targets.map((target) => targetSpecificity(target, context)));
}

function findCustom(key: string, context: VariableContext): CustomVariable | null {
  let best: CustomVariable | null = null;
  let bestSpecificity = 0;
  for (const variable of context.customVariables) {
    if (!variable.enabled || variable.key !== key) continue;
    const specificity = customSpecificity(variable, context);
    if (specificity > bestSpecificity) {
      best = variable;
      bestSpecificity = specificity;
    }
  }
  return best;
}

function findEnabled(variables: Variable[], key: string): Variable | null {
  return variables.find((variable) => variable.enabled && variable.key === key) ?? null;
}

function toResolved(variable: Variable, source: ResolvedVariable['source']): ResolvedVariable {
  return {
    key: variable.key,
    value: variable.value,
    source,
    variableId: variable.id,
    isProtected: variable.isProtected,
  };
}

export function resolveVariable(
  key: string,
  context: VariableContext,
  dynamic: DynamicProvider = systemDynamicProvider,
): ResolvedVariable | null {
  if (isDynamicName(key)) {
    const value = resolveDynamic(key, dynamic);
    return value === null
      ? null
      : { key, value, source: 'dynamic', variableId: null, isProtected: false };
  }

  const custom = findCustom(key, context);
  if (custom) return toResolved(custom, 'custom');

  const fromEnvironment = findEnabled(context.environmentVariables, key);
  if (fromEnvironment) return toResolved(fromEnvironment, 'environment');

  const fromCollection = findEnabled(context.collectionVariables, key);
  return fromCollection ? toResolved(fromCollection, 'collection') : null;
}

export function interpolate(
  template: string,
  context: VariableContext,
  dynamic: DynamicProvider = systemDynamicProvider,
): Interpolation {
  const unresolved = new Set<string>();
  const text = template.replace(PLACEHOLDER_PATTERN, (placeholder, name: string) => {
    const resolved = resolveVariable(name, context, dynamic);
    if (!resolved) {
      unresolved.add(name);
      return placeholder;
    }
    return resolved.isProtected && resolved.variableId
      ? protectedMarker(resolved.variableId)
      : resolved.value;
  });
  return { text, unresolved: [...unresolved] };
}
