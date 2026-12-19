import { describe, expect, it } from 'vitest';
import type { Body } from '../model';
import { changeAuthType, changeBodyType } from './body-auth-edit';

describe('changeBodyType', () => {
  it('should_keep_content_when_switching_between_json_and_text', () => {
    const body: Body = { type: 'json', content: '{"a":1}' };

    expect(changeBodyType(body, 'text')).toEqual({ type: 'text', content: '{"a":1}' });
  });

  it('should_start_empty_when_switching_from_none_to_json', () => {
    expect(changeBodyType({ type: 'none' }, 'json')).toEqual({ type: 'json', content: '' });
  });

  it('should_keep_rows_as_text_fields_when_switching_from_urlencoded_to_form', () => {
    const body: Body = {
      type: 'urlencoded',
      fields: [{ key: 'a', value: '1', enabled: true }],
    };

    expect(changeBodyType(body, 'form')).toEqual({
      type: 'form',
      fields: [{ kind: 'text', key: 'a', value: '1', enabled: true }],
    });
  });

  it('should_drop_field_kind_when_switching_from_form_to_urlencoded', () => {
    const body: Body = {
      type: 'form',
      fields: [{ kind: 'text', key: 'a', value: '1', enabled: false }],
    };

    const next = changeBodyType(body, 'urlencoded');

    expect(next.type === 'urlencoded' && 'kind' in next.fields[0]).toBe(false);
  });

  it('should_return_same_body_when_type_does_not_change', () => {
    const body: Body = { type: 'text', content: 'x' };

    expect(changeBodyType(body, 'text')).toBe(body);
  });
});

describe('changeAuthType', () => {
  it('should_create_empty_credentials_when_switching_to_bearer', () => {
    expect(changeAuthType({ type: 'inherit' }, 'bearer')).toEqual({ type: 'bearer', token: '' });
  });

  it('should_keep_credentials_when_type_does_not_change', () => {
    const auth = { type: 'bearer', token: 'abc' } as const;

    expect(changeAuthType(auth, 'bearer')).toBe(auth);
  });
});
