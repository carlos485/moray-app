import type { Endpoint } from '../model';
import { extractVariableNames, interpolate, resolveVariable } from './resolve';
import type { Variable, VariableContext } from './types';

export type PlaceholderPlace = 'url' | 'params' | 'headers' | 'body' | 'auth';

const PLACES: readonly PlaceholderPlace[] = ['url', 'params', 'headers', 'body', 'auth'];
const MASK = '••••';

/** The first part of the endpoint that refers to `{{name}}`. */
export function placeholderPlace(endpoint: Endpoint, name: string): PlaceholderPlace | null {
  return (
    PLACES.find((place) => extractVariableNames(JSON.stringify(endpoint[place])).includes(name)) ??
    null
  );
}

export function definedVariableNames(context: VariableContext): string[] {
  const names = [
    ...context.collectionVariables,
    ...context.environmentVariables,
    ...context.customVariables,
  ]
    .filter((variable) => variable.enabled)
    .map((variable) => variable.key);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

function masked<Item extends Variable>(variables: Item[]): Item[] {
  return variables.map((variable) =>
    variable.isSecret || variable.isProtected
      ? { ...variable, value: MASK, isProtected: false }
      : variable,
  );
}

/**
 * How a template will read once `name` has `value`. Secret and protected values, the new one
 * included, stay masked.
 */
export function previewWith(
  template: string,
  name: string,
  value: string,
  hidden: boolean,
  context: VariableContext,
): string {
  const replacement = hidden ? MASK : value;
  const filled = template.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (placeholder, found: string) =>
    found === name ? replacement : placeholder,
  );
  return interpolate(filled, maskedContext(context)).text;
}

function maskedContext(context: VariableContext): VariableContext {
  return {
    ...context,
    collectionVariables: masked(context.collectionVariables),
    environmentVariables: masked(context.environmentVariables),
    customVariables: masked(context.customVariables),
  };
}

/** What a templated value resolves to, or `null` when there is nothing to show. */
export function maskedPreview(template: string, context: VariableContext): string | null {
  if (extractVariableNames(template).length === 0) return null;
  const { text, unresolved } = interpolate(template, maskedContext(context));
  return unresolved.length > 0 ? null : text;
}

/** Such a URL is not a path: the variable is meant to provide its beginning. */
export function startsWithUndefined(template: string, context: VariableContext): boolean {
  const name = /^\s*\{\{\s*([^{}]+?)\s*\}\}/.exec(template)?.[1];
  return name !== undefined && resolveVariable(name, context) === null;
}
