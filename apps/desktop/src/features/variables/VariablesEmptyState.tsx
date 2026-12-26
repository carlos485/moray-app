import { useRef, useState, type ChangeEvent } from 'react';
import { readPostmanVariableNames } from '../../core/importers/postman';
import type { ImportedVariable } from '../../core/importers/types';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import { EmptyScopeWash } from '../../ui/watercolor/Details';

type Level = keyof typeof es.variables.emptyState.levels;

const LEVELS: readonly Level[] = ['collection', 'environment', 'personal'];

interface VariablesEmptyStateProps {
  level: 'collection' | 'environment';
  existingNames: string[];
  onCreate: () => void;
  onImport: (variables: ImportedVariable[]) => Promise<void>;
}

/** What variables are and the two ways to start, for a scope that has none yet. */
export function VariablesEmptyState({
  level,
  existingNames,
  onCreate,
  onImport,
}: VariablesEmptyStateProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const copy = es.variables.emptyState;

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const result = readPostmanVariableNames(await file.text(), existingNames);
    if (!result.ok) {
      setProblem(copy.importFailed);
      return;
    }
    if (result.value.length === 0) {
      setProblem(copy.importNothing);
      return;
    }
    await onImport(result.value);
  };

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-3 text-center">
      <EmptyScopeWash />
      <div className="max-w-md">
        <h3 className="mb-1.5 text-[17px] font-semibold">
          {level === 'collection' ? copy.collection : copy.environment}
        </h3>
        <p className="text-fg-muted">{copy.body}</p>
      </div>
      <div className="grid w-full max-w-xl grid-cols-3 gap-2.5 text-left">
        {LEVELS.map((item) => (
          <div
            key={item}
            className={`rounded-lg border px-3 py-2.5 ${item === level ? 'border-accent' : 'border-border'}`}
          >
            <div className="mb-0.5 font-semibold">{copy.levels[item].title}</div>
            <div className="text-xs text-fg-muted">{copy.levels[item].body}</div>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button variant="primary" onClick={onCreate}>
          {es.variables.add}
        </Button>
        <Button
          className="border border-border-strong"
          title={copy.importHint}
          onClick={() => fileInput.current?.click()}
        >
          {copy.importPostman}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          aria-label={copy.importFile}
          className="hidden"
          onChange={(event) => void importFile(event)}
        />
      </div>
      {problem && (
        <p role="alert" className="text-xs text-method-delete">
          {problem}
        </p>
      )}
      <p className="text-xs text-fg-muted">{copy.tip}</p>
    </div>
  );
}
