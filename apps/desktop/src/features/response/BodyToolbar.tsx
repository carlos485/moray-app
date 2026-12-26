import { useState } from 'react';
import type { BodyLanguage } from '../../core/response/view';
import { es } from '../../i18n/es';

export type BodyMode = 'formatted' | 'raw' | 'preview';

const MODES: BodyMode[] = ['formatted', 'raw', 'preview'];
const ACTION = 'min-h-6 rounded px-2 text-xs text-fg-muted hover:bg-chip hover:text-fg';

interface BodyToolbarProps {
  mode: BodyMode;
  onModeChange: (mode: BodyMode) => void;
  language: BodyLanguage;
  text: string;
  query: string;
  onQueryChange: (query: string) => void;
  matches: number;
}

export function BodyToolbar(props: BodyToolbarProps) {
  const { mode, onModeChange, language, text, query, onQueryChange, matches } = props;
  const [isSearching, setSearching] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const copy = es.response.body;

  const toggleSearch = () => {
    setSearching(!isSearching);
    onQueryChange('');
  };
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(copy.copied);
    } catch (error) {
      console.error('Could not copy the response body', error);
      setCopied(copy.copyFailed);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <div role="group" aria-label={copy.modes} className="flex gap-0.5 rounded-md bg-chip p-0.5">
        {MODES.map((candidate) => (
          <button
            key={candidate}
            type="button"
            aria-pressed={mode === candidate}
            disabled={candidate === 'preview' && language !== 'HTML'}
            className={`min-h-6 rounded px-2 text-xs disabled:opacity-50 ${mode === candidate ? 'bg-sel text-fg' : 'text-fg-muted enabled:hover:text-fg'}`}
            onClick={() => onModeChange(candidate)}
          >
            {copy[candidate]}
          </button>
        ))}
      </div>
      <span className="text-xs text-fg-muted">{language === 'text' ? copy.text : language}</span>
      <button type="button" className={ACTION} aria-expanded={isSearching} onClick={toggleSearch}>
        {copy.find}
      </button>
      <button type="button" className={ACTION} onClick={() => void copyText()}>
        {copy.copy}
      </button>
      {isSearching && (
        <input
          type="search"
          autoFocus
          value={query}
          placeholder={copy.search}
          aria-label={copy.search}
          className="rounded border border-border-strong bg-field px-2 py-0.5"
          onChange={(event) => onQueryChange(event.target.value)}
        />
      )}
      {query !== '' && (
        <span role="status" className="text-xs text-fg-muted">
          {copy.matches(matches)}
        </span>
      )}
      {copied && (
        <span role="status" className="text-xs text-fg-muted">
          {copied}
        </span>
      )}
    </div>
  );
}
