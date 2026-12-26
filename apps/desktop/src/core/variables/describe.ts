import { systemDynamicProvider, type DynamicProvider } from './dynamic';
import { resolveVariable } from './resolve';
import type { Variable, VariableContext, VariableSource } from './types';

export type VariableDescription =
  | { status: 'missing'; name: string }
  | {
      status: 'resolved';
      name: string;
      source: VariableSource;
      /** `null` when the value must not be shown: secret and protected values (SPEC §5.5, §5.6). */
      value: string | null;
      isProtected: boolean;
      /** The lower-precedence level that also defines this name and is hidden by this one. */
      overrides: OverriddenSource | null;
    };

export type OverriddenSource = 'environment' | 'collection';

function overriddenBy(
  source: VariableSource,
  key: string,
  context: VariableContext,
): OverriddenSource | null {
  const defines = (variables: Variable[]) =>
    variables.some((variable) => variable.enabled && variable.key === key);
  if (source === 'custom' && defines(context.environmentVariables)) return 'environment';
  const aboveCollection = source === 'custom' || source === 'environment';
  return aboveCollection && defines(context.collectionVariables) ? 'collection' : null;
}

export function describeVariable(
  name: string,
  context: VariableContext,
  dynamic: DynamicProvider = systemDynamicProvider,
): VariableDescription {
  const resolved = resolveVariable(name, context, dynamic);
  if (!resolved) return { status: 'missing', name };

  const variables = [
    ...context.collectionVariables,
    ...context.environmentVariables,
    ...context.customVariables,
  ];
  const isSecret = variables.some(
    (variable) => variable.id === resolved.variableId && variable.isSecret,
  );
  return {
    status: 'resolved',
    name,
    source: resolved.source,
    value: resolved.isProtected || isSecret ? null : resolved.value,
    isProtected: resolved.isProtected,
    overrides: overriddenBy(resolved.source, name, context),
  };
}
