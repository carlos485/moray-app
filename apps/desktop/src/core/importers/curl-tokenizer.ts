const CMD_ESCAPE = '^';
const LINE_CONTINUATION = /\\\r?\n/g;
const CMD_CONTINUATION = /\^\r?\n/g;
const HEX_RADIX = 16;
const BASH_DOUBLE_QUOTE_ESCAPABLE = new Set(['"', '\\', '$', '`']);
const ANSI_SIMPLE_ESCAPES: Record<string, string> = {
  n: '\n',
  r: '\r',
  t: '\t',
  '\\': '\\',
  "'": "'",
  '"': '"',
};

/** Windows "Copy as cURL (cmd)" escapes with `^`; undo that so the rest reads like bash. */
function undoCmdEscapes(text: string): string {
  let result = '';
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === CMD_ESCAPE && index + 1 < text.length) {
      index += 1;
    }
    result += text[index];
  }
  return result;
}

function isCmdStyle(text: string): boolean {
  return /\^\r?\n/.test(text) || text.includes(`${CMD_ESCAPE}"`);
}

function readAnsiC(text: string, start: number): { value: string; next: number } {
  let value = '';
  let index = start;
  while (index < text.length && text[index] !== "'") {
    const character = text[index];
    const escaped = text[index + 1];
    if (character !== '\\' || escaped === undefined) {
      value += character;
      index += 1;
    } else if (escaped === 'x' || escaped === 'u') {
      const length = escaped === 'x' ? 2 : 4;
      const code = parseInt(text.slice(index + 2, index + 2 + length), HEX_RADIX);
      value += Number.isNaN(code) ? escaped : String.fromCharCode(code);
      index += 2 + length;
    } else {
      value += ANSI_SIMPLE_ESCAPES[escaped] ?? escaped;
      index += 2;
    }
  }
  return { value, next: index + 1 };
}

function readDoubleQuoted(text: string, start: number): { value: string; next: number } {
  let value = '';
  let index = start;
  while (index < text.length && text[index] !== '"') {
    const escaped = text[index + 1];
    if (text[index] === '\\' && escaped !== undefined && BASH_DOUBLE_QUOTE_ESCAPABLE.has(escaped)) {
      value += escaped;
      index += 2;
    } else {
      value += text[index];
      index += 1;
    }
  }
  return { value, next: index + 1 };
}

function readSingleQuoted(text: string, start: number): { value: string; next: number } {
  const end = text.indexOf("'", start);
  const stop = end === -1 ? text.length : end;
  return { value: text.slice(start, stop), next: stop + 1 };
}

/** Splits a shell command line (bash or Windows cmd, as copied from browsers) into words. */
export function tokenizeCommand(input: string): string[] {
  const prepared = isCmdStyle(input)
    ? undoCmdEscapes(input.replace(CMD_CONTINUATION, ' '))
    : input.replace(LINE_CONTINUATION, ' ');
  const tokens: string[] = [];
  let current: string | null = null;
  let index = 0;

  const append = (piece: string) => {
    current = (current ?? '') + piece;
  };

  while (index < prepared.length) {
    const character = prepared[index];
    if (/\s/.test(character)) {
      if (current !== null) tokens.push(current);
      current = null;
      index += 1;
    } else if (character === "'") {
      const quoted = readSingleQuoted(prepared, index + 1);
      append(quoted.value);
      index = quoted.next;
    } else if (character === '"') {
      const quoted = readDoubleQuoted(prepared, index + 1);
      append(quoted.value);
      index = quoted.next;
    } else if (character === '$' && prepared[index + 1] === "'") {
      const quoted = readAnsiC(prepared, index + 2);
      append(quoted.value);
      index = quoted.next;
    } else if (character === '\\' && index + 1 < prepared.length) {
      append(prepared[index + 1]);
      index += 2;
    } else {
      append(character);
      index += 1;
    }
  }
  if (current !== null) tokens.push(current);
  return tokens;
}
