import { looksLikeSecretName } from '../variables/secret-name';
import { resolveVariable } from '../variables/resolve';
import type { Variable, VariableContext } from '../variables/types';
import type { EnvChange } from './types';

/** What `moray.env.set` means for the stored variables (SPEC §8.2). */
export type EnvPlan =
  | { kind: 'update-custom'; id: string; value: string }
  | { kind: 'update-variable'; id: string; value: string }
  | {
      kind: 'create-variable';
      id: string;
      /** `null` creates it in the collection. */
      environmentId: string | null;
      key: string;
      value: string;
      isSecret: boolean;
    };

function findById(context: VariableContext, id: string): Variable | undefined {
  return [
    ...context.customVariables,
    ...context.environmentVariables,
    ...context.collectionVariables,
  ].find((variable) => variable.id === id);
}

/** The scope a new or non-secret value is written to: the active environment, else the collection. */
function targetScope(context: VariableContext): Variable[] {
  return context.activeEnvironmentId === null
    ? context.collectionVariables
    : context.environmentVariables;
}

/**
 * 1. A custom variable or a secret one keeps the value as the user's own.
 * 2. Otherwise it goes to the active environment (or the collection without one): updated if
 *    it is already there, created if not, secret when the name looks like a credential.
 * Protected variables are refused before this point.
 */
export function planEnvChange(
  change: EnvChange,
  context: VariableContext,
  newId: () => string,
): EnvPlan | null {
  const resolved = resolveVariable(change.name, context);
  if (resolved?.isProtected) return null;

  const current = resolved?.variableId ? findById(context, resolved.variableId) : undefined;
  if (current && resolved?.source === 'custom') {
    return { kind: 'update-custom', id: current.id, value: change.value };
  }
  if (current?.isSecret) return { kind: 'update-variable', id: current.id, value: change.value };

  const inTarget = targetScope(context).find(
    (variable) => variable.enabled && variable.key === change.name,
  );
  if (inTarget) return { kind: 'update-variable', id: inTarget.id, value: change.value };
  return {
    kind: 'create-variable',
    id: newId(),
    environmentId: context.activeEnvironmentId,
    key: change.name,
    value: change.value,
    isSecret: looksLikeSecretName(change.name),
  };
}

function withValue(variables: Variable[], id: string, value: string): Variable[] {
  return variables.map((variable) => (variable.id === id ? { ...variable, value } : variable));
}

/** The same context after the plans, so the rest of the send already sees the new values. */
export function applyPlansToContext(context: VariableContext, plans: EnvPlan[]): VariableContext {
  return plans.reduce<VariableContext>((current, plan) => {
    if (plan.kind === 'update-custom') {
      return {
        ...current,
        customVariables: current.customVariables.map((variable) =>
          variable.id === plan.id ? { ...variable, value: plan.value } : variable,
        ),
      };
    }
    if (plan.kind === 'update-variable') {
      return {
        ...current,
        collectionVariables: withValue(current.collectionVariables, plan.id, plan.value),
        environmentVariables: withValue(current.environmentVariables, plan.id, plan.value),
      };
    }
    const created: Variable = {
      id: plan.id,
      key: plan.key,
      value: plan.value,
      enabled: true,
      isSecret: plan.isSecret,
      isProtected: false,
    };
    return plan.environmentId === null
      ? { ...current, collectionVariables: [...current.collectionVariables, created] }
      : { ...current, environmentVariables: [...current.environmentVariables, created] };
  }, context);
}
