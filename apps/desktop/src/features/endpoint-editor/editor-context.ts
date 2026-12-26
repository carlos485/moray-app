import { describeVariable, type OverriddenSource } from '../../core/variables/describe';
import { definedVariableNames } from '../../core/variables/missing';
import { interpolate } from '../../core/variables/resolve';
import type { CustomVariable, VariableContext } from '../../core/variables/types';
import type { CollectionRecord, EnvironmentRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import type { VariableInfoProvider } from '../../ui/code-input/variable-highlight';

export interface EditorContext {
  collection: CollectionRecord | null;
  environment: EnvironmentRecord | null;
  variables: VariableContext;
  /** Base URL of the active environment as written, variables included. */
  baseUrl: string | null;
  /** Base URL with variables interpolated, the form users paste into the URL bar. */
  resolvedBaseUrl: string | null;
}

interface EditorContextInput {
  collectionId: string;
  collection: CollectionRecord | null;
  content: CollectionContent;
  customVariables: CustomVariable[];
  activeEnvironmentId: string | null;
}

export function buildEditorContext(input: EditorContextInput): EditorContext {
  const { collectionId, content } = input;
  const environment =
    content.environments.find((candidate) => candidate.id === input.activeEnvironmentId) ?? null;
  const variables: VariableContext = {
    collectionId,
    activeEnvironmentId: environment?.id ?? null,
    collectionVariables: content.variables.filter((variable) => variable.environmentId === null),
    environmentVariables: content.variables.filter(
      (variable) => environment !== null && variable.environmentId === environment.id,
    ),
    customVariables: input.customVariables,
  };
  const baseUrl = environment?.baseUrl?.trim() ? environment.baseUrl : null;
  return {
    collection: input.collection,
    environment,
    variables,
    baseUrl,
    resolvedBaseUrl: baseUrl === null ? null : interpolate(baseUrl, variables).text,
  };
}

function overrideWarning(
  overrides: OverriddenSource | null,
  context: EditorContext,
): string | null {
  const messages = es.editor.variable;
  if (overrides === 'environment') {
    return messages.overridesEnvironment(context.environment?.name ?? '');
  }
  return overrides === 'collection' ? messages.overridesCollection : null;
}

/** Explains each `{{variable}}` on hover: resolved value and origin, or that it is undefined. */
export function createVariableInfoProvider(
  context: EditorContext,
  onCreate?: (name: string) => void,
): VariableInfoProvider {
  const messages = es.editor.variable;
  return (name) => {
    const description = describeVariable(name, context.variables);
    if (description.status === 'missing') {
      const missing = onCreate && {
        name,
        environmentName: context.environment?.name ?? null,
        alternatives: definedVariableNames(context.variables),
        create: () => onCreate(name),
      };
      return { found: false, text: messages.missing(name), missing };
    }

    const source =
      description.source === 'environment' && context.environment
        ? `${messages.sources.environment} «${context.environment.name}»`
        : messages.sources[description.source];
    const scope =
      description.source === 'dynamic'
        ? ''
        : [
            context.collection?.name,
            description.source === 'collection' ? null : context.environment?.name,
          ]
            .filter(Boolean)
            .join(' / ');
    const value = description.isProtected
      ? messages.protectedMask
      : (description.value ?? messages.hidden);
    const text = description.isProtected
      ? messages.protectedValue(source)
      : messages.resolved(value, source);
    return {
      found: true,
      text,
      detail: {
        value,
        kind: messages.kinds[description.source],
        scope,
        warning: overrideWarning(description.overrides, context),
      },
    };
  };
}
