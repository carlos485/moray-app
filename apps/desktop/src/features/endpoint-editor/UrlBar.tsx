import { useState, type ReactNode } from 'react';
import { editUrl } from '../../core/editor/endpoint-edit';
import { HttpMethod } from '../../core/model';
import { suggestPathParams } from '../../core/url/path-param-suggestions';
import { usesBaseUrl } from '../../core/url/url';
import type { EndpointRecord } from '../../data/local/records';
import { startsWithUndefined } from '../../core/variables/missing';
import { interpolate } from '../../core/variables/resolve';
import { es } from '../../i18n/es';
import { CodeInput } from '../../ui/code-input/CodeInput';
import { methodTextClass } from '../../ui/method-colors';
import { SweepStroke } from '../../ui/watercolor/Details';
import type { EditorContext } from './editor-context';
import type { EndpointTabProps } from './tab-props';

const METHODS = Object.values(HttpMethod);

function BaseUrlChip({ context, url }: { context: EditorContext; url: string }) {
  if (context.resolvedBaseUrl === null || context.baseUrl === null) return null;
  if (startsWithUndefined(url, context.variables)) return null;
  const resolvedUrl = interpolate(url, context.variables).text;
  const bypassed = !usesBaseUrl(resolvedUrl, context.resolvedBaseUrl);

  return (
    <span
      title={es.editor.baseUrl(context.resolvedBaseUrl)}
      className={`my-1 ml-1.5 flex shrink-0 items-center gap-2 rounded-[3px] bg-chip px-2 font-mono text-[12.5px] text-fg-muted ${bypassed ? 'opacity-50' : ''}`}
    >
      <span className={bypassed ? 'line-through' : ''}>{context.baseUrl}</span>
      {bypassed && <span className="font-sans not-italic">{es.editor.baseUrlUnused}</span>}
    </span>
  );
}

export function UrlBar({
  endpoint,
  onChange,
  variableInfo,
  context,
  action,
  siblings,
  isSending,
}: EndpointTabProps & {
  context: EditorContext;
  action?: ReactNode;
  isSending: boolean;
  /** The endpoints of the collection, whose path params are offered. */
  siblings: EndpointRecord[];
}) {
  const [baseUrlStripped, setBaseUrlStripped] = useState(false);

  const changeUrl = (input: string) => {
    const edit = editUrl(endpoint, input, context.resolvedBaseUrl);
    setBaseUrlStripped(edit.baseUrlStripped);
    onChange(edit.endpoint);
  };

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-stretch gap-2">
        <div className="relative flex min-w-0 flex-1 items-stretch overflow-hidden rounded border border-border-strong bg-field focus-within:border-accent">
          <select
            aria-label={es.editor.method}
            value={endpoint.method}
            className={`border-r border-border-strong bg-transparent px-2.5 font-mono text-[12.5px] font-medium ${methodTextClass(endpoint.method)}`}
            onChange={(event) =>
              onChange({ ...endpoint, method: event.target.value as HttpMethod })
            }
          >
            {METHODS.map((method) => (
              <option key={method} value={method} className={methodTextClass(method)}>
                {method}
              </option>
            ))}
          </select>
          <BaseUrlChip context={context} url={endpoint.url} />
          <CodeInput
            bare
            isUrl
            pathParamSource={(url, trigger) =>
              suggestPathParams(siblings, endpoint.id, url, trigger)
            }
            className="flex-1 px-1 [--code-font:var(--font-sans)]"
            ariaLabel={es.editor.url}
            placeholder={
              context.baseUrl === null ? es.editor.urlPlaceholder : es.editor.pathPlaceholder
            }
            value={endpoint.url}
            variableInfo={variableInfo}
            onChange={changeUrl}
          />
          {isSending && <SweepStroke />}
        </div>
        {action}
      </div>
      {baseUrlStripped && (
        <p role="status" className="text-xs text-fg-muted">
          {es.editor.baseUrlStripped}
        </p>
      )}
    </div>
  );
}
