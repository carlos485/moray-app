import { useState } from 'react';
import { tokenizeJson, type JsonTokenKind } from '../../core/response/json-tokens';
import {
  contentTypeOf,
  countMatches,
  detectBodyKind,
  formatSize,
  prettyJson,
  splitByQuery,
  statusClass,
} from '../../core/response/format';
import { bodyLanguage, previewDocument, shownPart } from '../../core/response/view';
import type { HttpResponse } from '../../data/http/http-client';
import { es } from '../../i18n/es';
import { BinaryBody } from './BinaryBody';
import { BodyToolbar, type BodyMode } from './BodyToolbar';
import { SaveBodyButton } from './SaveBodyButton';

const TOKEN_CLASS: Record<JsonTokenKind, string> = {
  key: 'text-syn-key',
  string: 'text-syn-str',
  number: 'text-syn-num',
  literal: 'text-syn-num',
  plain: '',
};

const BANNER_ACTION = 'min-h-6 underline';

function EmptyBody({ status }: { status: number }) {
  const copy = es.response.body;
  return (
    <div className="flex flex-col items-center gap-1 p-6 text-center">
      <p className="font-semibold">{copy.empty}</p>
      <p className="max-w-md text-sm text-fg-muted">
        {statusClass(status) === 'success' ? copy.emptySuccess : copy.emptyOther}
      </p>
    </div>
  );
}

function HighlightedBody({
  text,
  isJson,
  query,
}: {
  text: string;
  isJson: boolean;
  query: string;
}) {
  const tokens = isJson ? tokenizeJson(text) : [{ text, kind: 'plain' as const }];
  return (
    <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-all font-mono text-sm">
      {tokens.map((token, tokenIndex) => (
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
  );
}

function TextBody({ requestId, response }: { requestId: string; response: HttpResponse }) {
  const [mode, setMode] = useState<BodyMode>('formatted');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const bodyText = response.bodyText ?? '';
  const contentType = contentTypeOf(response.headers);
  const isJson = detectBodyKind(response.headers, bodyText) === 'json';
  const formatted = mode === 'formatted' && isJson ? (prettyJson(bodyText) ?? bodyText) : bodyText;
  const part = shownPart(formatted);
  const text = showAll ? formatted : part.text;
  const copy = es.response.body;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {part.truncated && !showAll && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-warn bg-warn/10 px-3 py-1.5 text-sm">
          <span className="flex-1">{copy.truncated(formatSize(response.size))}</span>
          <button type="button" className={BANNER_ACTION} onClick={() => setShowAll(true)}>
            {copy.showAll}
          </button>
          <SaveBodyButton
            input={{ requestId, contentType: contentType ?? '', text: bodyText, open: false }}
            label={copy.save}
            className={BANNER_ACTION}
          />
        </div>
      )}
      <BodyToolbar
        mode={mode}
        onModeChange={setMode}
        language={bodyLanguage(contentType)}
        text={formatted}
        query={query}
        onQueryChange={setQuery}
        matches={countMatches(text, query)}
      />
      {mode === 'preview' ? (
        <iframe
          title={copy.preview}
          sandbox=""
          srcDoc={previewDocument(bodyText)}
          className="min-h-0 flex-1 rounded border border-border bg-white"
        />
      ) : (
        <HighlightedBody text={text} isJson={isJson && mode === 'formatted'} query={query} />
      )}
    </div>
  );
}

export function ResponseBody({
  requestId,
  response,
}: {
  requestId: string;
  response: HttpResponse;
}) {
  const kind = detectBodyKind(response.headers, response.bodyText);
  if (kind === 'empty') return <EmptyBody status={response.status} />;
  if (kind === 'binary') {
    return (
      <BinaryBody
        requestId={requestId}
        contentType={contentTypeOf(response.headers)}
        size={response.size}
      />
    );
  }
  return <TextBody requestId={requestId} response={response} />;
}
