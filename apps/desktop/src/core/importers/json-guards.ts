import { importFailed, type ImportOutcome } from './types';

export type JsonRecord = Record<string, unknown>;

export function asRecord(value: unknown): JsonRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/** Postman and OpenAPI descriptions are either text or `{ content }`. */
export function asDescription(value: unknown): string {
  return typeof value === 'string' ? value : asString(asRecord(value)?.content);
}

export function parseJson(text: string): ImportOutcome<unknown> {
  if (text.trim() === '') return importFailed('empty');
  try {
    return { ok: true, value: JSON.parse(text) as unknown, warnings: [] };
  } catch {
    return importFailed('invalid-json');
  }
}
