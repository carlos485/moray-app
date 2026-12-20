import { describe, expect, it } from 'vitest';
import type { HttpRequestSpec } from '../request/types';
import {
  PROTECTED_MASK,
  base64OfTemplate,
  encodeFormComponent,
  maskRequest,
  maskUrl,
  protectedIdsIn,
  protectedIdsInRequest,
  protectedMarker,
  revealRequest,
} from './markers';

const SECRET = protectedMarker('v1');

describe('protected markers', () => {
  it('should_find_ids_in_plain_and_base64_markers', () => {
    const wrapped = base64OfTemplate(`user:${protectedMarker('v2')}`);

    expect(protectedIdsIn(`a ${SECRET} b ${wrapped}`).sort()).toEqual(['v1', 'v2']);
  });

  it('should_ignore_unknown_bracketed_text', () => {
    expect(protectedIdsIn('⟦other:thing⟧')).toEqual([]);
  });

  it('should_keep_markers_and_tag_them_when_form_encoding', () => {
    expect(encodeFormComponent(`a b ${SECRET}&`)).toBe('a%20b%20⟦protected:v1#url⟧%26');
  });

  it('should_find_the_id_of_a_form_encoded_marker', () => {
    expect(protectedIdsIn(encodeFormComponent(SECRET))).toEqual(['v1']);
  });

  it('should_encode_credentials_normally_when_they_hold_no_marker', () => {
    expect(base64OfTemplate('alice:pw')).toBe(btoa('alice:pw'));
  });

  it('should_defer_credentials_to_rust_when_they_hold_a_marker', () => {
    expect(base64OfTemplate(`alice:${SECRET}`)).toMatch(/^⟦base64:[A-Za-z0-9+/=]+⟧$/);
  });
});

describe('masking', () => {
  const request: HttpRequestSpec = {
    method: 'POST',
    url: `https://a.test/${SECRET}/x?key=${SECRET}&page=2`,
    headers: [
      { name: 'Authorization', value: `Bearer ${SECRET}` },
      { name: 'Accept', value: 'application/json' },
    ],
    body: { type: 'raw', content: `{"token":"${SECRET}"}` },
  };

  it('should_hide_the_whole_header_when_its_template_uses_a_protected_variable', () => {
    expect(maskRequest(request).headers).toEqual([
      { name: 'Authorization', value: PROTECTED_MASK },
      { name: 'Accept', value: 'application/json' },
    ]);
  });

  it('should_hide_the_whole_param_value_but_keep_other_params_in_the_url', () => {
    expect(maskUrl(request.url)).toBe(
      `https://a.test/${PROTECTED_MASK}/x?key=${PROTECTED_MASK}&page=2`,
    );
  });

  it('should_hide_only_the_marker_in_a_raw_body', () => {
    expect(maskRequest(request).body).toEqual({
      type: 'raw',
      content: `{"token":"${PROTECTED_MASK}"}`,
    });
  });

  it('should_hide_whole_form_fields', () => {
    const masked = maskRequest({
      ...request,
      body: { type: 'form', fields: [{ name: 'pw', kind: 'text', value: `x${SECRET}` }] },
    });

    expect(masked.body).toEqual({
      type: 'form',
      fields: [{ name: 'pw', kind: 'text', value: PROTECTED_MASK }],
    });
  });

  it('should_leave_no_trace_of_a_marker_after_masking', () => {
    expect(JSON.stringify(maskRequest(request))).not.toContain('⟦');
  });

  it('should_list_every_protected_id_the_request_uses', () => {
    expect(protectedIdsInRequest(request)).toEqual(['v1']);
  });
});

describe('revealing', () => {
  it('should_substitute_values_including_inside_base64_credentials', () => {
    const request: HttpRequestSpec = {
      method: 'GET',
      url: `https://a.test/?k=${SECRET}`,
      headers: [{ name: 'Authorization', value: `Basic ${base64OfTemplate(`u:${SECRET}`)}` }],
      body: { type: 'none' },
    };

    const revealed = revealRequest(request, new Map([['v1', 'p w']]));

    expect(revealed.url).toBe('https://a.test/?k=p w');
    expect(revealed.headers[0].value).toBe(`Basic ${btoa('u:p w')}`);
  });

  it('should_keep_a_marker_when_its_value_is_unknown', () => {
    const revealed = revealRequest(
      { method: 'GET', url: SECRET, headers: [], body: { type: 'none' } },
      new Map(),
    );

    expect(revealed.url).toBe(SECRET);
  });
});
