import { DEFAULT_ENVIRONMENT_COLOR } from '../../core/collections/collection-color';
import { describe, expect, it } from 'vitest';
import { variable } from '../../core/variables/test-fixtures';
import type { EnvironmentRecord, VariableRecord } from '../../data/local/records';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { buildEditorContext, createVariableInfoProvider } from './editor-context';

const COLLECTION_ID = 'c1';

function environment(id: string, baseUrl: string | null): EnvironmentRecord {
  return {
    id,
    collectionId: COLLECTION_ID,
    name: id,
    baseUrl,
    color: DEFAULT_ENVIRONMENT_COLOR,
    auth: null,
    sortOrder: 0,
  };
}

function record(key: string, value: string, environmentId: string | null): VariableRecord {
  return { ...variable(key, value), collectionId: COLLECTION_ID, environmentId };
}

function contentWith(overrides: Partial<CollectionContent>): CollectionContent {
  return {
    folders: [],
    endpoints: [],
    drafts: [],
    environments: [],
    variables: [],
    ...overrides,
  };
}

function build(content: CollectionContent, activeEnvironmentId: string | null) {
  return buildEditorContext({
    collectionId: COLLECTION_ID,
    collection: null,
    content,
    customVariables: [],
    activeEnvironmentId,
  });
}

describe('buildEditorContext', () => {
  it('should_expose_base_url_when_active_environment_has_one', () => {
    const content = contentWith({ environments: [environment('qa', 'https://qa.api.com/v1')] });

    expect(build(content, 'qa').baseUrl).toBe('https://qa.api.com/v1');
  });

  it('should_have_no_base_url_when_there_is_no_active_environment', () => {
    const content = contentWith({ environments: [environment('qa', 'https://qa.api.com/v1')] });

    expect(build(content, null).baseUrl).toBeNull();
  });

  it('should_have_no_base_url_when_it_is_blank', () => {
    const content = contentWith({ environments: [environment('qa', '  ')] });

    expect(build(content, 'qa').baseUrl).toBeNull();
  });

  it('should_ignore_unknown_environment_id_when_it_was_deleted', () => {
    expect(build(contentWith({}), 'gone').environment).toBeNull();
  });

  it('should_interpolate_variables_when_resolving_base_url', () => {
    const content = contentWith({
      environments: [environment('qa', '{{host}}/v1')],
      variables: [record('host', 'https://qa.api.com', 'qa')],
    });

    expect(build(content, 'qa').resolvedBaseUrl).toBe('https://qa.api.com/v1');
  });

  it('should_separate_collection_and_environment_variables', () => {
    const content = contentWith({
      environments: [environment('qa', null), environment('prod', null)],
      variables: [record('a', '1', null), record('b', '2', 'qa'), record('c', '3', 'prod')],
    });

    const { variables } = build(content, 'qa');

    expect(variables.collectionVariables.map((item) => item.key)).toEqual(['a']);
    expect(variables.environmentVariables.map((item) => item.key)).toEqual(['b']);
  });
});

describe('createVariableInfoProvider', () => {
  const content = contentWith({
    environments: [environment('qa', null)],
    variables: [record('host', 'https://qa', 'qa')],
  });

  it('should_show_value_and_environment_name_when_variable_comes_from_environment', () => {
    const info = createVariableInfoProvider(build(content, 'qa'))('host');

    expect(info).toMatchObject({
      found: true,
      text: `https://qa — ${es.editor.variable.sources.environment} «qa»`,
    });
  });

  it('should_list_value_kind_and_scope_for_the_hover_card', () => {
    const info = createVariableInfoProvider(build(content, 'qa'))('host');

    expect(info.detail).toEqual({
      value: 'https://qa',
      kind: es.editor.variable.kinds.environment,
      scope: 'qa',
      warning: null,
    });
  });

  it('should_warn_when_an_environment_variable_hides_a_collection_one', () => {
    const shadowing = contentWith({
      environments: [environment('qa', null)],
      variables: [record('host', 'https://qa', 'qa'), record('host', 'https://dev', null)],
    });

    const info = createVariableInfoProvider(build(shadowing, 'qa'))('host');

    expect(info.detail?.warning).toBe(es.editor.variable.overridesCollection);
  });

  it('should_flag_variable_as_missing_when_it_is_not_defined', () => {
    const info = createVariableInfoProvider(build(content, 'qa'))('nope');

    expect(info).toEqual({ found: false, text: es.editor.variable.missing('nope') });
    expect(info.detail).toBeUndefined();
  });
});
