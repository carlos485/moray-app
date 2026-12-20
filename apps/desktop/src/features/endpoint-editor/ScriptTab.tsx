import type { EndpointRecord } from '../../data/local/records';
import { es } from '../../i18n/es';

export type ScriptPhaseTab = 'preScript' | 'postScript';

interface ScriptTabProps {
  endpoint: EndpointRecord;
  phase: ScriptPhaseTab;
  onChange: (endpoint: EndpointRecord) => void;
}

const HINTS: Record<ScriptPhaseTab, string> = {
  preScript: es.scripts.editor.preScriptHint,
  postScript: es.scripts.editor.postScriptHint,
};

/** Plain text editor for one of the endpoint's scripts (SPEC §8.2). */
export function ScriptTab({ endpoint, phase, onChange }: ScriptTabProps) {
  return (
    <div className="flex h-full flex-col gap-2">
      <p className="text-xs text-fg-muted">{HINTS[phase]}</p>
      <textarea
        aria-label={es.editor.tabs[phase]}
        value={endpoint[phase]}
        spellCheck={false}
        placeholder={es.scripts.editor.placeholder}
        className="min-h-40 flex-1 resize-none rounded border border-border-strong bg-field px-2 py-1 font-mono text-xs"
        onChange={(event) => onChange({ ...endpoint, [phase]: event.target.value })}
      />
    </div>
  );
}
