import { describe, expect, it } from 'vitest';
import {
  contentTypeOf,
  countMatches,
  detectBodyKind,
  formatDuration,
  formatSize,
  prettyJson,
  splitByQuery,
  statusClass,
} from './format';

const JSON_HEADERS = [{ name: 'Content-Type', value: 'application/json; charset=utf-8' }];

describe('formatSize', () => {
  it.each([
    [0, '0 B'],
    [512, '512 B'],
    [1536, '1.5 KB'],
    [5 * 1024 * 1024, '5.0 MB'],
  ])('should_format_%i_bytes_as_%s', (bytes, expected) => {
    expect(formatSize(bytes)).toBe(expected);
  });
});

describe('formatDuration', () => {
  it('should_use_milliseconds_below_one_second', () => {
    expect(formatDuration(120.4)).toBe('120 ms');
  });

  it('should_use_seconds_from_one_second_up', () => {
    expect(formatDuration(1250)).toBe('1.25 s');
  });
});

describe('statusClass', () => {
  it.each([
    [101, 'informational'],
    [204, 'success'],
    [302, 'redirect'],
    [404, 'client-error'],
    [503, 'server-error'],
  ])('should_classify_%i_as_%s', (status, expected) => {
    expect(statusClass(status)).toBe(expected);
  });
});

describe('detectBodyKind', () => {
  it('should_detect_json_when_content_type_is_json_and_body_parses', () => {
    expect(detectBodyKind(JSON_HEADERS, '{"a":1}')).toBe('json');
  });

  it('should_fall_back_to_text_when_json_content_type_has_invalid_body', () => {
    expect(detectBodyKind(JSON_HEADERS, '{oops')).toBe('text');
  });

  it('should_detect_vendor_json_types', () => {
    const headers = [{ name: 'content-type', value: 'application/problem+json' }];

    expect(detectBodyKind(headers, '{}')).toBe('json');
  });

  it('should_report_binary_when_body_could_not_be_decoded', () => {
    expect(detectBodyKind([], null)).toBe('binary');
  });

  it('should_report_empty_when_body_is_blank', () => {
    expect(detectBodyKind([], '')).toBe('empty');
  });
});

describe('prettyJson', () => {
  it('should_indent_valid_json', () => {
    expect(prettyJson('{"a":[1,2]}')).toBe('{\n  "a": [\n    1,\n    2\n  ]\n}');
  });

  it('should_return_null_when_text_is_not_json', () => {
    expect(prettyJson('nope')).toBeNull();
  });
});

describe('contentTypeOf', () => {
  it('should_drop_parameters_and_lowercase_the_type', () => {
    expect(contentTypeOf(JSON_HEADERS)).toBe('application/json');
  });

  it('should_return_null_when_header_is_missing', () => {
    expect(contentTypeOf([])).toBeNull();
  });
});

describe('splitByQuery', () => {
  it('should_mark_every_case_insensitive_match', () => {
    expect(splitByQuery('Ana y ana', 'ana')).toEqual([
      { text: 'Ana', isMatch: true },
      { text: ' y ', isMatch: false },
      { text: 'ana', isMatch: true },
    ]);
  });

  it('should_treat_the_query_literally_when_it_has_regex_characters', () => {
    expect(countMatches('a.b a+b', 'a.b')).toBe(1);
  });

  it('should_return_whole_text_when_query_is_empty', () => {
    expect(splitByQuery('abc', '')).toEqual([{ text: 'abc', isMatch: false }]);
  });
});
