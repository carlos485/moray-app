import type { HttpBody, HttpFormField, HttpRequestSpec } from './types';

const DEFAULT_METHOD = 'GET';

function quote(text: string): string {
  return `'${text.replace(/'/g, "'\\''")}'`;
}

function formArgument(field: HttpFormField): string {
  const content = field.kind === 'file' ? `@${field.filePath ?? ''}` : field.value;
  return `-F ${quote(`${field.name}=${content}`)}`;
}

function bodyArguments(body: HttpBody): string[] {
  switch (body.type) {
    case 'none':
      return [];
    case 'raw':
      return [`--data-raw ${quote(body.content)}`];
    case 'form':
      return body.fields.map(formArgument);
  }
}

export function toCurl(request: HttpRequestSpec): string {
  const parts = ['curl'];
  if (request.method !== DEFAULT_METHOD) parts.push(`-X ${request.method}`);
  parts.push(quote(request.url));
  request.headers.forEach((header) => parts.push(`-H ${quote(`${header.name}: ${header.value}`)}`));
  parts.push(...bodyArguments(request.body));
  return parts.join(' ');
}
