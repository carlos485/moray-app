import { useState } from 'react';
import type { HttpRequestSpec } from '../../core/request/types';
import { toCurl } from '../../core/request/curl';
import { PROTECTED_MASK, protectedIdsInRequest, revealRequest } from '../../core/vault/markers';
import type { ProtectedValueEntry } from '../../core/vault/sealed-values';
import { es } from '../../i18n/es';
import { useOptionalStores } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { LockIcon } from '../../ui/LockIcon';
import { describeVaultError } from '../vault/vault-error-message';

type CopyStatus = 'copied' | 'failed' | 'locked' | null;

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

interface SentRequestProps {
  /** Already masked: protected values never reach this component. */
  request: HttpRequestSpec;
  /** The same request with markers, and the sealed values to reveal them while unlocked. */
  template?: HttpRequestSpec | null;
  sealedValues?: ProtectedValueEntry[];
}

/** The request as it left the app: variables resolved, auth applied (SPEC §3.5). */
export function SentRequest({ request, template = null, sealedValues = [] }: SentRequestProps) {
  const stores = useOptionalStores();
  const [copyStatus, setCopyStatus] = useState<CopyStatus>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const body = bodyText(request);
  const hasProtected = template !== null && protectedIdsInRequest(template).length > 0;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  const copyWithValues = async () => {
    const vault = stores?.vault;
    if (!vault || !template) return;
    setFailure(null);
    try {
      // Locking first makes the unlock dialog ask again, even within a session.
      if (vault.getState().verifyOnCopy) await vault.getState().lock();
      if (!(await vault.getState().requestAccess('session'))) return setCopyStatus('locked');
      const values = new Map<string, string>();
      for (const entry of sealedValues) {
        values.set(entry.variableId, await vault.getState().reveal(entry.variableId, entry));
      }
      await copy(toCurl(revealRequest(template, values)));
    } catch (error) {
      setFailure(describeVaultError(error));
    }
  };

  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all font-mono">
          {request.method} {request.url}
        </code>
        <Button onClick={() => void copy(toCurl(request))}>{es.response.sent.copyCurl}</Button>
        {hasProtected && (
          <Button className="flex items-center gap-1.5" onClick={() => void copyWithValues()}>
            <LockIcon />
            {es.response.sent.copyWithValues}
          </Button>
        )}
      </div>
      {hasProtected && <p className="text-xs text-fg-muted">{es.response.sent.hiddenValuesNote}</p>}
      {copyStatus && (
        <p role="status" className="text-xs text-fg-muted">
          {copyStatus === 'copied' && es.response.sent.curlCopied}
          {copyStatus === 'failed' && es.response.sent.curlCopyFailed}
          {copyStatus === 'locked' && es.response.sent.copyWithValuesNeedsUnlock}
        </p>
      )}
      {failure && (
        <p role="alert" className="text-xs text-method-delete">
          {failure}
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
              <dd className="break-all">
                {header.value === PROTECTED_MASK ? (
                  <span className="text-accent">
                    🔒 {PROTECTED_MASK} {es.response.sent.protectedNote}
                  </span>
                ) : (
                  header.value
                )}
              </dd>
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
