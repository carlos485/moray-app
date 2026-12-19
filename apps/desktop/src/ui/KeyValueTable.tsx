import type { KeyValue } from '../core/model';
import { es } from '../i18n/es';
import { CodeInput } from './code-input/CodeInput';
import type { VariableInfoProvider } from './code-input/variable-highlight';
import { Button } from './Button';

interface KeyValueTableProps {
  rows: KeyValue[];
  onChange: (rows: KeyValue[]) => void;
  variableInfo: VariableInfoProvider;
}

const EMPTY_ROW: KeyValue = { key: '', value: '', enabled: true };

export function KeyValueTable({ rows, onChange, variableInfo }: KeyValueTableProps) {
  const labels = es.editor.keyValue;
  const update = (index: number, patch: Partial<KeyValue>) =>
    onChange(rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  const remove = (index: number) => onChange(rows.filter((_, position) => position !== index));

  return (
    <div className="flex flex-col gap-1">
      {rows.length === 0 && <p className="text-xs text-fg-muted">{labels.empty}</p>}
      {rows.map((row, index) => (
        <div key={index} className="flex items-center gap-2">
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
