import { describe, expect, it } from 'vitest';
import type { DynamicProvider } from './dynamic';
import { extractVariableNames, interpolate, protectedMarker, resolveVariable } from './resolve';
import { context, customVariable, variable } from './test-fixtures';

const fixedDynamic: DynamicProvider = {
  uuid: () => 'fixed-uuid',
  now: () => new Date('2026-01-02T03:04:05.000Z'),
  randomInt: () => 42,
};

describe('resolveVariable', () => {
  it('should_prefer_environment_over_collection_when_both_define_key', () => {
    const ctx = context({
      collectionVariables: [variable('token', 'from-collection')],
      environmentVariables: [variable('token', 'from-environment')],
    });

    expect(resolveVariable('token', ctx)).toMatchObject({
      value: 'from-environment',
      source: 'environment',
    });
  });

  it('should_prefer_custom_over_environment_when_target_matches_collection', () => {
    const ctx = context({
      collectionVariables: [variable('token', 'from-collection')],
      environmentVariables: [variable('token', 'from-environment')],
      customVariables: [
        customVariable('token', 'custom', [{ kind: 'collection', collectionId: 'c1' }]),
      ],
    });

    expect(resolveVariable('token', ctx)).toMatchObject({ value: 'custom', source: 'custom' });
  });

  it('should_prefer_environment_target_over_collection_and_all_targets', () => {
    const ctx = context({
      customVariables: [
        customVariable('x', 'all', [{ kind: 'all' }]),
        customVariable('x', 'collection', [{ kind: 'collection', collectionId: 'c1' }]),
        customVariable('x', 'environment', [
          { kind: 'environment', collectionId: 'c1', environmentId: 'qa' },
        ]),
      ],
    });

    expect(resolveVariable('x', ctx)?.value).toBe('environment');
  });

  it('should_ignore_environment_target_when_another_environment_is_active', () => {
    const ctx = context({
      activeEnvironmentId: 'prod',
      customVariables: [
        customVariable('x', 'qa-only', [
          { kind: 'environment', collectionId: 'c1', environmentId: 'qa' },
        ]),
      ],
    });

    expect(resolveVariable('x', ctx)).toBeNull();
  });

  it('should_ignore_custom_when_target_belongs_to_other_collection', () => {
    const ctx = context({
      customVariables: [customVariable('x', 'other', [{ kind: 'collection', collectionId: 'c2' }])],
    });

    expect(resolveVariable('x', ctx)).toBeNull();
  });

  it('should_skip_disabled_variables', () => {
    const ctx = context({
      environmentVariables: [variable('x', 'off', { enabled: false })],
      collectionVariables: [variable('x', 'on')],
    });

    expect(resolveVariable('x', ctx)).toMatchObject({ value: 'on', source: 'collection' });
  });

  it('should_resolve_dynamic_variables_when_name_starts_with_dollar', () => {
    expect(resolveVariable('$uuid', context(), fixedDynamic)?.value).toBe('fixed-uuid');
    expect(resolveVariable('$timestamp', context(), fixedDynamic)?.value).toBe('1767323045');
    expect(resolveVariable('$isoTimestamp', context(), fixedDynamic)?.value).toBe(
      '2026-01-02T03:04:05.000Z',
    );
    expect(resolveVariable('$randomInt', context(), fixedDynamic)?.value).toBe('42');
  });

  it('should_return_null_when_dynamic_name_is_unknown', () => {
    expect(resolveVariable('$nope', context(), fixedDynamic)).toBeNull();
  });
});

describe('interpolate', () => {
  it('should_replace_known_variables_and_trim_spaces_inside_braces', () => {
    const ctx = context({ collectionVariables: [variable('host', 'api.test')] });

    expect(interpolate('https://{{ host }}/x', ctx).text).toBe('https://api.test/x');
  });

  it('should_keep_placeholder_and_report_it_when_variable_is_undefined', () => {
    const result = interpolate(
      '{{a}}-{{b}}-{{a}}',
      context({ collectionVariables: [variable('b', '1')] }),
    );

    expect(result.text).toBe('{{a}}-1-{{a}}');
    expect(result.unresolved).toEqual(['a']);
  });

  it('should_emit_opaque_marker_when_variable_is_protected', () => {
    const secret = variable('pass', 'hunter2', { id: 'v-1', isSecret: true, isProtected: true });

    const result = interpolate('{{pass}}', context({ collectionVariables: [secret] }));

    expect(result.text).toBe(protectedMarker('v-1'));
    expect(result.text).not.toContain('hunter2');
  });
});

describe('extractVariableNames', () => {
  it('should_return_unique_names_in_order_of_appearance', () => {
    expect(extractVariableNames('{{a}}/{{ b }}/{{a}}')).toEqual(['a', 'b']);
  });
});
