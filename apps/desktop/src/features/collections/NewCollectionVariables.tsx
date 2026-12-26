import { createVariableDraft, type VariableDraft } from '../../core/collections/new-collection';
import { VariableKind } from '../../core/variables/kind';
import { newId } from '../../data/local/sql';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';

const KINDS: readonly VariableKind[] = [
  VariableKind.Normal,
  VariableKind.Secret,
  VariableKind.Protected,
];
const FIELD_CLASS =
  'rounded-md border border-border-strong bg-field px-2.25 py-1.5 font-mono text-[12.5px] text-fg focus:border-accent focus:outline-none';

interface NewCollectionVariablesProps {
  variables: VariableDraft[];
  onChange: (variables: VariableDraft[]) => void;
}

function VariableRow({
  variable,
  onChange,
  onRemove,
}: {
  variable: VariableDraft;
  onChange: (next: VariableDraft) => void;
  onRemove: () => void;
}) {
  const copy = es.newCollection;
  const name = variable.key.trim();
  return (
    <>
      <input
        value={variable.key}
        aria-label={copy.variableName}
        spellCheck={false}
        className={FIELD_CLASS}
        onChange={(event) => onChange({ ...variable, key: event.target.value })}
      />
      <input
        type={variable.kind === VariableKind.Normal ? 'text' : 'password'}
        value={variable.value}
        aria-label={copy.variableValue(name)}
        autoComplete="off"
        spellCheck={false}
        className={FIELD_CLASS}
        onChange={(event) => onChange({ ...variable, value: event.target.value })}
      />
      <select
        value={variable.kind}
        aria-label={copy.variableKind(name)}
        className="rounded-md border border-border-strong bg-field px-1.5 py-[5px] text-[12.5px] text-fg focus:border-accent focus:outline-none"
        onChange={(event) => onChange({ ...variable, kind: event.target.value as VariableKind })}
      >
        {KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {copy.kinds[kind]}
          </option>
        ))}
      </select>
      <button
        type="button"
        aria-label={copy.removeVariable(name)}
        className="text-fg-muted hover:text-fg"
        onClick={onRemove}
      >
        ×
      </button>
    </>
  );
}

/** Variables the collection starts with; every environment inherits them (SPEC §5). */
export function NewCollectionVariables({ variables, onChange }: NewCollectionVariablesProps) {
  const copy = es.newCollection;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 flex items-baseline gap-2 text-fg-muted">
        {copy.variables}
        <span className="text-xs">{copy.variablesHint}</span>
      </legend>
      {variables.length > 0 && (
        <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)_104px_28px] items-center gap-2">
          {variables.map((variable) => (
            <VariableRow
              key={variable.id}
              variable={variable}
              onChange={(next) =>
                onChange(variables.map((item) => (item.id === next.id ? next : item)))
              }
              onRemove={() => onChange(variables.filter((item) => item.id !== variable.id))}
            />
          ))}
        </div>
      )}
      <div className="flex items-center gap-3">
        <Button
          className="border border-dashed border-border-strong"
          onClick={() => onChange([...variables, createVariableDraft(newId())])}
        >
          {copy.addVariable}
        </Button>
        <span className="text-xs text-fg-muted">{copy.variablesUsage}</span>
      </div>
    </fieldset>
  );
}
