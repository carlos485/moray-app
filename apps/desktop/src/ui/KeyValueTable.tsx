import { useState } from 'react';
import type { KeyValue } from '../core/model';
import { es } from '../i18n/es';
import { CodeInput } from './code-input/CodeInput';
import type { VariableInfoProvider } from './code-input/variable-highlight';
import { Button } from './Button';

interface KeyValueTableProps {
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
  variableInfo: VariableInfoProvider;
  /** Adds a free-text note to each row. */
  withDescription?: boolean;
}

const EMPTY_ROW: KeyValue = { key: '', value: '', enabled: true };

function createRowIds(count: number): string[] {
  return Array.from({ length: count }, () => crypto.randomUUID());
}

/**
 * Rows have no identity in the model, but their editors keep state (cursor, undo history):
 * a stable id per row stops a removed row's editor from being reused by the next one.
 */
function useRowIds(count: number) {
  const [ids, setIds] = useState(() => createRowIds(count));
  if (ids.length === count) return { rowIds: ids, setIds };

  const resized =
    ids.length > count ? ids.slice(0, count) : [...ids, ...createRowIds(count - ids.length)];
  setIds(resized);
  return { rowIds: resized, setIds };
}

export function KeyValueTable({
  rows,
  onChange,
  variableInfo,
  withDescription = false,
}: KeyValueTableProps) {
  const labels = es.editor.keyValue;
  const { rowIds, setIds } = useRowIds(rows.length);
  const update = (index: number, patch: Partial<KeyValue>) =>
    onChange(rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  const remove = (index: number) => {
    setIds(rowIds.filter((_, position) => position !== index));
    onChange(rows.filter((_, position) => position !== index));
  };

  return (
    <div className="flex flex-col gap-1">
      {rows.length === 0 && <p className="text-xs text-fg-muted">{labels.empty}</p>}
      {rows.map((row, index) => (
        <div key={rowIds[index]} className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={row.enabled}
            aria-label={`${labels.enabled} ${index + 1}`}
            onChange={(event) => update(index, { enabled: event.target.checked })}
          />
          <CodeInput
            className="flex-1"
            value={row.key}
            ariaLabel={`${labels.key} ${index + 1}`}
            placeholder={labels.key}
            variableInfo={variableInfo}
            onChange={(key) => update(index, { key })}
          />
          <CodeInput
            className="flex-[2]"
            value={row.value}
            ariaLabel={`${labels.value} ${index + 1}`}
            placeholder={labels.value}
            variableInfo={variableInfo}
            onChange={(value) => update(index, { value })}
          />
          {withDescription && (
            <input
              aria-label={`${labels.description} ${index + 1}`}
              placeholder={labels.description}
              value={row.description ?? ''}
              className="min-w-0 flex-[2] rounded border border-border-strong bg-field px-2 py-1 text-fg-muted focus:border-accent focus:outline-none"
              onChange={(event) => update(index, { description: event.target.value })}
            />
          )}
          <button
            type="button"
            aria-label={`${labels.remove} ${index + 1}`}
            title={labels.remove}
            className="rounded px-1.5 text-fg-muted hover:bg-bar hover:text-fg"
            onClick={() => remove(index)}
          >
            ×
          </button>
        </div>
      ))}
      <div>
        <Button onClick={() => onChange([...rows, EMPTY_ROW])}>{labels.add}</Button>
      </div>
    </div>
  );
}
