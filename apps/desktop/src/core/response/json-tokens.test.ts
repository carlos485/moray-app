import { describe, expect, it } from 'vitest';
import { tokenizeJson } from './json-tokens';

describe('tokenizeJson', () => {
  it('should_color_keys_strings_numbers_and_literals_apart', () => {
    const tokens = tokenizeJson('{ "id": "pay_1", "amount": 1250.50, "ok": true, "x": null }');

    expect(tokens.filter((token) => token.kind !== 'plain')).toEqual([
      { text: '"id"', kind: 'key' },
      { text: '"pay_1"', kind: 'string' },
      { text: '"amount"', kind: 'key' },
      { text: '1250.50', kind: 'number' },
      { text: '"ok"', kind: 'key' },
      { text: 'true', kind: 'literal' },
      { text: '"x"', kind: 'key' },
      { text: 'null', kind: 'literal' },
    ]);
  });

  it('should_give_back_the_exact_input_when_joined', () => {
    const text = '{\n  "a": [1, -2.5e3, "x\\"y"],\n  "b": {"c": false}\n}';

    expect(
      tokenizeJson(text)
        .map((token) => token.text)
        .join(''),
    ).toBe(text);
  });

  it('should_treat_a_string_with_a_colon_inside_as_a_string_not_a_key', () => {
    expect(tokenizeJson('"a:b"')).toEqual([{ text: '"a:b"', kind: 'string' }]);
  });

  it('should_read_escaped_quotes_inside_a_string', () => {
    expect(tokenizeJson('"say \\"hi\\""')).toEqual([{ text: '"say \\"hi\\""', kind: 'string' }]);
  });

  it('should_not_color_words_that_only_contain_a_literal', () => {
    const tokens = tokenizeJson('nullable truer');

    expect(tokens.every((token) => token.kind === 'plain')).toBe(true);
  });

  it('should_keep_text_that_is_not_json_as_plain', () => {
    expect(tokenizeJson('<html>')).toEqual([{ text: '<html>', kind: 'plain' }]);
  });

  it('should_return_nothing_for_empty_text', () => {
    expect(tokenizeJson('')).toEqual([]);
  });
});
