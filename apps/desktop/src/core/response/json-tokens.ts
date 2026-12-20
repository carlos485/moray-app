export type JsonTokenKind = 'key' | 'string' | 'number' | 'literal' | 'plain';

export interface JsonToken {
  text: string;
  kind: JsonTokenKind;
}

const TOKEN_PATTERN =
  /("(?:\\.|[^"\\])*")(\s*:)?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|\btrue\b|\bfalse\b|\bnull\b/g;

/**
 * Splits JSON text into the pieces that get a color: keys, strings, numbers and the literals.
 * Everything else (braces, commas, spaces) is `plain`. Concatenating the tokens gives back the
 * exact input, so it is safe to use on text that is only almost JSON.
 */
export function tokenizeJson(text: string): JsonToken[] {
  const tokens: JsonToken[] = [];
  let cursor = 0;
  for (const match of text.matchAll(TOKEN_PATTERN)) {
    const start = match.index;
    if (start > cursor) tokens.push({ text: text.slice(cursor, start), kind: 'plain' });
    const [whole, quoted, colon] = match;
    if (quoted !== undefined && colon !== undefined) {
      tokens.push({ text: quoted, kind: 'key' });
      tokens.push({ text: colon, kind: 'plain' });
    } else if (quoted !== undefined) {
      tokens.push({ text: whole, kind: 'string' });
    } else {
      tokens.push({ text: whole, kind: /^-?\d/.test(whole) ? 'number' : 'literal' });
    }
    cursor = start + whole.length;
  }
  if (cursor < text.length) tokens.push({ text: text.slice(cursor), kind: 'plain' });
  return tokens;
}
