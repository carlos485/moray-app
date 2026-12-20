import { describe, expect, it } from 'vitest';
import { HttpMethod } from '../model';
import { tokenizeCommand } from './curl-tokenizer';
import { importCurl } from './curl';
import type { ImportedEndpoint } from './types';

function endpointOf(command: string, baseUrl: string | null = null): ImportedEndpoint {
  const result = importCurl(command, baseUrl);
  if (!result.ok) throw new Error(`import failed: ${result.reason}`);
  return result.value;
}

describe('tokenizeCommand', () => {
  it('should_split_words_and_keep_quoted_text_together', () => {
    expect(tokenizeCommand(`curl -H 'A: b c' "d e" f`)).toEqual([
      'curl',
      '-H',
      'A: b c',
      'd e',
      'f',
    ]);
  });

  it('should_join_bash_line_continuations', () => {
    expect(tokenizeCommand('curl \\\n  -X POST \\\n  url')).toEqual(['curl', '-X', 'POST', 'url']);
  });

  it('should_unescape_double_quotes_inside_double_quoted_words', () => {
    expect(tokenizeCommand('curl -d "{\\"a\\":1}"')).toEqual(['curl', '-d', '{"a":1}']);
  });

  it('should_read_ansi_c_quoted_words', () => {
    expect(tokenizeCommand("curl -d $'a\\nb'")).toEqual(['curl', '-d', 'a\nb']);
  });

  it('should_undo_windows_cmd_escapes', () => {
    const cmd =
      'curl "https://a.test/x" ^\r\n  -H "Accept: */*" ^\r\n  --data-raw "{^\\^"k^\\^":1}"';

    expect(tokenizeCommand(cmd)).toEqual([
      'curl',
      'https://a.test/x',
      '-H',
      'Accept: */*',
      '--data-raw',
      '{"k":1}',
    ]);
  });
});

describe('importCurl', () => {
  it('should_import_a_simple_get', () => {
    const endpoint = endpointOf('curl https://api.test/users?page=2');

    expect(endpoint).toMatchObject({
      name: 'GET /users',
      method: HttpMethod.Get,
      url: 'https://api.test/users?page=2',
      params: [{ key: 'page', value: '2', enabled: true }],
      body: { type: 'none' },
      auth: { type: 'inherit' },
    });
  });

  it('should_use_post_and_a_json_body_when_data_looks_like_json', () => {
    const endpoint = endpointOf(
      `curl https://api.test/users -H 'Content-Type: application/json' -d '{"name":"Ana"}'`,
    );

    expect(endpoint.method).toBe(HttpMethod.Post);
    expect(endpoint.body).toEqual({ type: 'json', content: '{"name":"Ana"}' });
    expect(endpoint.headers).toEqual([]);
  });

  it('should_keep_a_non_default_content_type_header', () => {
    const endpoint = endpointOf(
      `curl https://a.test -H 'Content-Type: application/vnd.api+json' -d '{"a":1}'`,
    );

    expect(endpoint.headers).toEqual([
      { key: 'Content-Type', value: 'application/vnd.api+json', enabled: true },
    ]);
  });

  it('should_split_urlencoded_data_into_fields', () => {
    const endpoint = endpointOf('curl https://a.test/login -d "user=ana&pass=a%26b"');

    expect(endpoint.body).toEqual({
      type: 'urlencoded',
      fields: [
        { key: 'user', value: 'ana', enabled: true },
        { key: 'pass', value: 'a&b', enabled: true },
      ],
    });
  });

  it('should_import_form_fields_and_files', () => {
    const endpoint = endpointOf('curl https://a.test/up -F name=ana -F file=@/tmp/a.png');

    expect(endpoint.method).toBe(HttpMethod.Post);
    expect(endpoint.body).toEqual({
      type: 'form',
      fields: [
        { key: 'name', value: 'ana', enabled: true, kind: 'text' },
        { key: 'file', value: '', enabled: true, kind: 'file', filePath: '/tmp/a.png' },
      ],
    });
  });

  it('should_honor_an_explicit_method_attached_to_the_flag', () => {
    expect(endpointOf('curl -XDELETE https://a.test/users/1').method).toBe(HttpMethod.Delete);
  });

  it('should_turn_user_into_basic_auth', () => {
    expect(endpointOf('curl -u ana:s3cret https://a.test').auth).toEqual({
      type: 'basic',
      username: 'ana',
      password: 's3cret',
    });
  });

  it('should_keep_headers_and_map_cookie_and_agent', () => {
    const endpoint = endpointOf(
      `curl https://a.test -H 'Authorization: Bearer abc' -b 'sid=1' -A 'Moray'`,
    );

    expect(endpoint.headers.map((header) => header.key)).toEqual([
      'Authorization',
      'Cookie',
      'User-Agent',
    ]);
  });

  it('should_ignore_flags_that_do_not_change_the_request', () => {
    const result = importCurl('curl -sSL --compressed -k https://a.test -o /dev/null');

    expect(result.ok && result.warnings).toEqual([]);
  });

  it('should_warn_about_unknown_options', () => {
    const result = importCurl('curl --weird https://a.test');

    expect(result.ok && result.warnings).toEqual([{ kind: 'unknown-option', option: '--weird' }]);
  });

  it('should_assume_http_when_the_url_has_no_scheme', () => {
    expect(endpointOf('curl localhost:3000/ping').url).toBe('http://localhost:3000/ping');
  });

  it('should_store_a_path_when_the_url_starts_with_the_base_url', () => {
    const endpoint = endpointOf('curl https://qa.api.test/v1/users/1', 'https://qa.api.test/v1');

    expect(endpoint.url).toBe('/users/1');
    expect(endpoint.name).toBe('GET /users/1');
  });

  it('should_use_head_when_asked_for_headers_only', () => {
    expect(endpointOf('curl -I https://a.test').method).toBe(HttpMethod.Head);
  });

  it('should_move_data_to_the_query_when_using_get_mode', () => {
    const endpoint = endpointOf('curl -G https://a.test/s -d q=1 -d lang=es');

    expect(endpoint.method).toBe(HttpMethod.Get);
    expect(endpoint.url).toBe('https://a.test/s?q=1&lang=es');
    expect(endpoint.body).toEqual({ type: 'none' });
  });

  it('should_fail_when_the_text_is_not_a_curl_command', () => {
    expect(importCurl('wget https://a.test')).toEqual({ ok: false, reason: 'invalid-document' });
    expect(importCurl('   ')).toEqual({ ok: false, reason: 'empty' });
    expect(importCurl('curl -X POST')).toEqual({ ok: false, reason: 'no-url' });
  });
});
