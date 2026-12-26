import { useState } from 'react';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import type { FormParts } from '../../ui/form-parts';
import { ExampleCollectionForm } from '../collections/ExampleCollectionForm';
import { NewCollectionForm } from '../collections/NewCollectionForm';
import { ImportForm, type Outcome } from '../import/ImportForm';
import { ImportOutcomeSummary } from '../import/ImportOutcomeSummary';
import type { NewTabMode } from './use-new-tab';

type CreateMode = Exclude<NewTabMode, 'list'>;

const MODES: readonly CreateMode[] = ['create', 'import', 'example'];

interface CreatePanelProps {
  mode: CreateMode;
  onModeChange: (mode: NewTabMode) => void;
  /** The collection exists and is open: the tab has done its job. */
  onDone: () => void;
}

function PanelHeader({ mode, onModeChange }: Omit<CreatePanelProps, 'onDone'>) {
  const copy = es.newTab;
  return (
    <div className="flex items-center gap-3 border-b border-border px-4 py-2.5">
      <button
        type="button"
        className="text-accent hover:underline"
        onClick={() => onModeChange('list')}
      >
        {copy.backToExisting}
      </button>
      <span className="flex-1" />
      <div
        role="tablist"
        aria-label={copy.createLabel}
        className="flex gap-0.5 rounded-md bg-chip p-0.5"
      >
        {MODES.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={item === mode}
            className={`rounded px-3 py-1.25 ${
              item === mode ? 'bg-pop font-semibold shadow-sm' : 'text-fg-muted hover:text-fg'
            }`}
            onClick={() => onModeChange(item)}
          >
            {copy.tabs[item]}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The creation forms inside the tab, one at a time. */
export function CreatePanel({ mode, onModeChange, onDone }: CreatePanelProps) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const copy = es.newTab;

  const frame = ({ body, submit }: FormParts) => (
    <>
      <div className="p-4">{body}</div>
      <div className="flex items-center gap-2 border-t border-border px-4 py-3">
        <span className="mr-auto text-xs text-fg-muted">{copy.opensHere}</span>
        <Button onClick={() => onModeChange('list')}>{es.common.cancel}</Button>
        {submit}
      </div>
    </>
  );

  const imported = (result: Outcome) => {
    if (result.warnings.length === 0) onDone();
    else setOutcome(result);
  };

  if (outcome) {
    return (
      <div className="flex w-full max-w-170 flex-col gap-3 rounded-[10px] border border-border bg-pop p-4">
        <ImportOutcomeSummary outcome={outcome} />
        <Button className="self-end" onClick={onDone}>
          {es.common.close}
        </Button>
      </div>
    );
  }

  return (
    <section
      aria-label={copy.headings[mode].title}
      className="w-full max-w-170 shrink-0 rounded-[10px] border border-border bg-pop"
    >
      <PanelHeader mode={mode} onModeChange={onModeChange} />
      {mode === 'create' && (
        <NewCollectionForm submitLabel={copy.createAndOpen} onCreated={onDone}>
          {frame}
        </NewCollectionForm>
      )}
      {mode === 'import' && (
        <ImportForm newCollectionOnly onImported={imported}>
          {frame}
        </ImportForm>
      )}
      {mode === 'example' && (
        <ExampleCollectionForm submitLabel={copy.createExampleAndOpen} onCreated={onDone}>
          {frame}
        </ExampleCollectionForm>
      )}
    </section>
  );
}
