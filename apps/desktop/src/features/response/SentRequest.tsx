import { useState } from 'react';
import type { HttpRequestSpec } from '../../core/request/types';
import { toCurl } from '../../core/request/curl';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';

type CopyStatus = 'copied' | 'failed' | null;

function bodyText(request: HttpRequestSpec): string | null {
  const { body } = request;
  switch (body.type) {
    case 'none':
      return null;
    case 'raw':
      return body.content;
    case 'form':
      return body.fields
        .map(
          (field) =>
            `${field.name}=${field.kind === 'file' ? `@${field.filePath ?? ''}` : field.value}`,
        )
        .join('\n');
  }
}

/** The request as it left the app: variables resolved, auth applied (SPEC §3.5). */
export function SentRequest({ request }: { request: HttpRequestSpec }) {
  const [copyStatus, setCopyStatus] = useState<CopyStatus>(null);
  const body = bodyText(request);

  const copyCurl = async () => {
    try {
      await navigator.clipboard.writeText(toCurl(request));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all font-mono">
          {request.method} {request.url}
        </code>
        <Button onClick={() => void copyCurl()}>{es.response.sent.copyCurl}</Button>
      </div>
      {copyStatus && (
        <p role="status" className="text-xs text-fg-muted">
          {copyStatus === 'copied' ? es.response.sent.curlCopied : es.response.sent.curlCopyFailed}
        </p>
      )}
      <section aria-label={es.response.sent.headers}>
        <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
          {es.response.sent.headers}
        </h3>
        <dl className="font-mono">
          {request.headers.map((header, index) => (
            <div key={index} className="flex gap-2">
              <dt className="text-fg-muted">{header.name}:</dt>
              <dd className="break-all">{header.value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-label={es.response.sent.body}>
        <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-muted">
          {es.response.sent.body}
        </h3>
        {body === null ? (
          <p className="text-fg-muted">{es.response.sent.noBody}</p>
        ) : (
          <pre className="whitespace-pre-wrap break-all font-mono">{body}</pre>
        )}
      </section>
    </div>
  );
}
