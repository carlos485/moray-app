import { useState } from 'react';
import { tokenizeJson, type JsonTokenKind } from '../../core/response/json-tokens';
import {
  contentTypeOf,
  countMatches,
  detectBodyKind,
  formatSize,
  prettyJson,
  splitByQuery,
} from '../../core/response/format';
import type { HttpResponse } from '../../data/http/http-client';
import { es } from '../../i18n/es';

type Mode = 'formatted' | 'raw';

const TOKEN_CLASS: Record<JsonTokenKind, string> = {
  key: 'text-syn-key',
  string: 'text-syn-str',
  number: 'text-syn-num',
  literal: 'text-syn-num',
  plain: '',
};

function displayedText(response: HttpResponse, mode: Mode): string {
  const bodyText = response.bodyText ?? '';
  return mode === 'formatted' ? (prettyJson(bodyText) ?? bodyText) : bodyText;
}

function tokensOf(text: string, isJson: boolean) {
  return isJson ? tokenizeJson(text) : [{ text, kind: 'plain' as const }];
}

export function ResponseBody({ response }: { response: HttpResponse }) {
  const kind = detectBodyKind(response.headers, response.bodyText);
  const [mode, setMode] = useState<Mode>('formatted');
  const [query, setQuery] = useState('');

  if (kind === 'empty') return <p className="text-fg-muted">{es.response.body.empty}</p>;
  if (kind === 'binary') {
    const type = contentTypeOf(response.headers) ?? es.response.body.unknownType;
    return (
      <p className="text-fg-muted">{es.response.body.binary(type, formatSize(response.size))}</p>
    );
  }

  const text = displayedText(response, kind === 'json' ? mode : 'raw');
  const matches = countMatches(text, query);

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex items-center gap-3 text-sm">
        {kind === 'json' && (
          <div role="group" aria-label={es.response.tabs.body} className="flex gap-1">
            {(['formatted', 'raw'] as const).map((candidate) => (
              <button
                key={candidate}
                type="button"
                aria-pressed={mode === candidate}
                className={`rounded px-2 py-0.5 ${mode === candidate ? 'bg-bar text-fg' : 'text-fg-muted hover:text-fg'}`}
                onClick={() => setMode(candidate)}
              >
                {es.response.body[candidate]}
              </button>
            ))}
          </div>
        )}
        <input
          type="search"
          value={query}
          placeholder={es.response.body.search}
          aria-label={es.response.body.search}
          className="rounded border border-border-strong bg-field px-2 py-0.5"
          onChange={(event) => setQuery(event.target.value)}
        />
        {query !== '' && (
          <span role="status" className="text-xs text-fg-muted">
            {es.response.body.matches(matches)}
          </span>
        )}
      </div>
      <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-all font-mono text-sm">
        {tokensOf(text, kind === 'json').map((token, tokenIndex) => (
          <span key={tokenIndex} className={TOKEN_CLASS[token.kind]}>
            {splitByQuery(token.text, query).map((segment, index) =>
              segment.isMatch ? (
                <mark key={index} className="bg-accent/30 text-fg">
                  {segment.text}
                </mark>
              ) : (
                <span key={index}>{segment.text}</span>
              ),
            )}
          </span>
        ))}
      </pre>
    </div>
  );
}
