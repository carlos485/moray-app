import type { Endpoint } from '../model';
import { isDynamicName, systemDynamicProvider, type DynamicProvider } from './dynamic';
import { extractVariableNames, resolveVariable } from './resolve';
import type { Variable, VariableContext, VariableSource } from './types';

export interface LevelValue {
  /** `null` when the value must not be shown: secret and protected values (SPEC §5.5, §5.6). */
  value: string | null;
}

export type SummaryStatus = 'ok' | 'shadowed' | 'undefined' | 'disabled';

export interface SummaryRow {
  name: string;
  collection: LevelValue | null;
  environment: LevelValue | null;
  custom: LevelValue | null;
  effective: (LevelValue & { source: VariableSource }) | null;
  /** `shadowed`: another level overrides it; `undefined`: used by an endpoint but not defined. */
  status: SummaryStatus;
}

function toLevel(variable: Variable | undefined): LevelValue | null {
  if (!variable) return null;
  return { value: variable.isSecret || variable.isProtected ? null : variable.value };
}

function firstEnabled(variables: Variable[], name: string): Variable | undefined {
  return variables.find((variable) => variable.enabled && variable.key === name);
}

function definedNames(context: VariableContext): string[] {
  return [
    ...context.collectionVariables,
    ...context.environmentVariables,
    ...context.customVariables,
  ].map((variable) => variable.key);
}

function statusOf(row: Omit<SummaryRow, 'status'>, isUsed: boolean): SummaryStatus {
  if (row.effective === null) return isUsed ? 'undefined' : 'disabled';
  const levelsWithValue = [row.collection, row.environment, row.custom].filter(Boolean).length;
  return levelsWithValue > 1 ? 'shadowed' : 'ok';
}

/** Variables the endpoints refer to, as `{{name}}`; dynamic ones (`$uuid`) need no definition. */
export function collectUsedNames(endpoints: Endpoint[], extraTemplates: string[] = []): string[] {
  const templates = endpoints.map((endpoint) =>
    JSON.stringify([endpoint.url, endpoint.params, endpoint.headers, endpoint.body, endpoint.auth]),
  );
  const names = [...templates, ...extraTemplates].flatMap(extractVariableNames);
  return [...new Set(names)].filter((name) => !isDynamicName(name));
}

export function summarizeVariables(
  context: VariableContext,
  usedNames: string[],
  dynamic: DynamicProvider = systemDynamicProvider,
): SummaryRow[] {
  const used = new Set(usedNames);
  const customOnly: VariableContext = {
    ...context,
    collectionVariables: [],
    environmentVariables: [],
  };
  const names = [...new Set([...definedNames(context), ...usedNames])];

  return names
    .map((name): SummaryRow => {
      const resolved = resolveVariable(name, context, dynamic);
      const winningCustom = resolveVariable(name, customOnly, dynamic);
      const customVariable = winningCustom
        ? context.customVariables.find((variable) => variable.id === winningCustom.variableId)
        : undefined;
      const row = {
        name,
        collection: toLevel(firstEnabled(context.collectionVariables, name)),
        environment: toLevel(firstEnabled(context.environmentVariables, name)),
        custom: toLevel(customVariable),
        effective: resolved
          ? {
              value:
                resolved.isProtected || isSecret(context, resolved.variableId)
                  ? null
                  : resolved.value,
              source: resolved.source,
            }
          : null,
      };
      return { ...row, status: statusOf(row, used.has(name)) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function isSecret(context: VariableContext, variableId: string | null): boolean {
  return [
    ...context.collectionVariables,
    ...context.environmentVariables,
    ...context.customVariables,
  ].some((variable) => variable.id === variableId && variable.isSecret);
}
