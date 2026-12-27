import { useCallback, useState } from 'react';
import type { EndpointRecord } from '../../data/local/records';
import { missingPathParams } from '../../core/url/path-params';
import type { ConcreteAuth } from '../../core/model';
import { es } from '../../i18n/es';
import type { CollectionContent } from '../../state/collection-data-store';
import { useStores, useWorkspace } from '../../state/stores-context';
import { isEnvironmentHintDismissed } from '../../state/workspace-logic';
import { EnvironmentHint } from '../environments/EnvironmentHint';
import { Button } from '../../ui/Button';
import { KeyValueTable } from '../../ui/KeyValueTable';
import { ResizableSplit } from '../../ui/ResizableSplit';
import { ResponsePanel } from '../response/ResponsePanel';
import { useSettings } from '../settings/use-settings';
import { AuthTab } from './AuthTab';
import { BodyTab } from './BodyTab';
import { curlFor } from './curl';
import { EditorTabs, type EditorTab } from './EditorTabs';
import { ParamsTab } from './ParamsTab';
import { ScriptTab } from './ScriptTab';
import { BodyTypeSelect } from './BodyTypeSelect';
import { UrlBar } from './UrlBar';
import { useEditorContext } from './use-editor-context';
import { useAutosave } from './use-autosave';
import { resolveEffectiveAuth } from '../../core/auth/auth';
import { VariableDialog } from '../variables/VariableDialog';
import { useAppActions } from '../layout/app-actions';
import { useShortcuts } from '../layout/use-shortcuts';
import { useSend } from './use-send';
import { useAdvice } from './use-advice';
import { useAutoResend } from './use-auto-resend';

type CopyStatus = 'copied' | 'failed' | 'relative-url' | null;

const COPY_MESSAGES: Record<Exclude<CopyStatus, null>, string> = {
  copied: es.editor.curlCopied,
  failed: es.editor.curlCopyFailed,
  'relative-url': es.editor.curlRelativeUrl,
};

interface EndpointEditorProps {
  collectionId: string;
  endpoint: EndpointRecord;
  content: CollectionContent;
  hasDraft: boolean;
  onCreateEnvironment: () => void;
}

/** A bearer token is named only when it comes from a variable, never its literal value. */
function authSummary(auth: ConcreteAuth, label: string): string {
  return auth.type === 'bearer' && auth.token.includes('{{') ? `${label} ${auth.token}` : label;
}

function focusUrlBar() {
  document.querySelector<HTMLElement>(`[aria-label="${es.editor.url}"]`)?.focus();
}

export function EndpointEditor({
  collectionId,
  endpoint,
  content,
  hasDraft,
  onCreateEnvironment,
}: EndpointEditorProps) {
  const { data, workspace } = useStores();
  const appActions = useAppActions();
  const [missingName, setMissingName] = useState<string | null>(null);
  const { context, variableInfo } = useEditorContext(collectionId, content, setMissingName);
  const { exchange, isSending, send, cancel, restorePrevious } = useSend(endpoint, context);
  const [tab, setTab] = useState<EditorTab>('params');
  const [copyStatus, setCopyStatus] = useState<CopyStatus>(null);

  const edit = useCallback((next: EndpointRecord) => data.getState().editEndpoint(next), [data]);
  const save = useCallback(
    () => void data.getState().saveDrafts(collectionId, [endpoint.id]),
    [data, collectionId, endpoint.id],
  );
  const hintDismissed = useWorkspace((state) =>
    isEnvironmentHintDismissed(state.workspace, collectionId),
  );
  const showEnvironmentHint = content.environments.length === 0 && !hintDismissed;
  const layout = useSettings((state) => state.settings.layout);
  const timeoutSeconds = useSettings((state) => state.settings.timeoutSeconds);
  const autosave = useSettings((state) => state.settings.autosave);
  useAutosave(autosave, hasDraft, endpoint, save);
  const resend = useCallback(() => send(), [send]);
  const autoResend = useAutoResend(exchange, resend);
  const advice = useAdvice({
    collectionId,
    endpoint,
    content,
    context,
    exchange,
    autoResend,
    resend,
    goToTab: setTab,
  });
  useShortcuts({ save, send: resend, focusUrl: focusUrlBar });

  const copyCurl = async () => {
    const result = curlFor(endpoint, context);
    if (!result.ok) return setCopyStatus('relative-url');
    try {
      await navigator.clipboard.writeText(result.curl);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  const tabProps = { endpoint, onChange: edit, variableInfo };
  const blankPathParams = missingPathParams(endpoint.url, endpoint.pathParams);
  const effectiveAuth = resolveEffectiveAuth({
    endpoint: endpoint.auth,
    environment: context.environment?.auth ?? null,
    collection: context.collection?.auth ?? null,
  }).auth;
  const inheritedAuthLabel =
    endpoint.auth.type === 'inherit' && effectiveAuth.type !== 'none'
      ? es.editor.auth[effectiveAuth.type]
      : null;

  const editor = (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-fg-muted">{context.collection?.name} /</span>
        <input
          aria-label={es.editor.name}
          value={endpoint.name}
          size={Math.max(endpoint.name.length, 1)}
          className="field-sizing-content min-w-8 max-w-96 rounded border border-transparent bg-transparent px-1 font-semibold hover:border-border focus:border-accent focus:outline-none"
          onChange={(event) => edit({ ...endpoint, name: event.target.value })}
        />
        {hasDraft && (
          <span className="ml-2 shrink-0 text-[11px] text-warn">● {es.editor.unsaved}</span>
        )}
        <span className="flex-1" />
        <Button onClick={() => void copyCurl()}>{es.editor.copyCurl}</Button>
        <Button disabled={!hasDraft} onClick={save}>
          {es.editor.save}
        </Button>
      </div>
      {copyStatus && (
        <p role="status" className="text-xs text-fg-muted">
          {COPY_MESSAGES[copyStatus]}
        </p>
      )}
      <UrlBar
        {...tabProps}
        context={context}
        siblings={content.endpoints}
        isSending={isSending}
        action={
          isSending ? (
            <Button variant="danger" className="px-4.5" onClick={cancel}>
              {es.response.cancel}
            </Button>
          ) : (
            <Button
              variant="primary"
              className="px-4.5"
              disabled={blankPathParams.length > 0}
              title={
                blankPathParams.length > 0
                  ? es.response.notices.missingPathParams(blankPathParams)
                  : undefined
              }
              onClick={() => send()}
            >
              {es.response.send}
            </Button>
          )
        }
      />
      {showEnvironmentHint && (
        <EnvironmentHint collectionId={collectionId} onCreate={onCreateEnvironment} />
      )}
      <EditorTabs
        endpoint={endpoint}
        active={tab}
        onSelect={setTab}
        inheritedAuth={inheritedAuthLabel}
        trailing={tab === 'body' && <BodyTypeSelect endpoint={endpoint} onChange={edit} />}
      />
      <div
        role="tabpanel"
        id="editor-tabpanel"
        aria-labelledby={`editor-tab-${tab}`}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {tab === 'params' && <ParamsTab {...tabProps} variables={context.variables} />}
        {tab === 'headers' && (
          <KeyValueTable
            rows={endpoint.headers}
            variableInfo={variableInfo}
            onChange={(headers) => edit({ ...endpoint, headers })}
          />
        )}
        {tab === 'body' && <BodyTab {...tabProps} />}
        {tab === 'auth' && <AuthTab {...tabProps} context={context} />}
        {(tab === 'preScript' || tab === 'postScript') && (
          <ScriptTab endpoint={endpoint} phase={tab} onChange={edit} />
        )}
      </div>
    </div>
  );

  return (
    <section className="flex min-h-0 flex-1 flex-col p-3">
      {missingName !== null && context.collection && (
        <VariableDialog
          collection={context.collection}
          content={content}
          environmentId={context.environment?.id ?? null}
          origin={{ name: missingName, endpoint, variables: context.variables }}
          onClose={() => setMissingName(null)}
        />
      )}
      <ResizableSplit
        label={es.response.resize}
        orientation={layout}
        primary={editor}
        secondary={
          <ResponsePanel
            exchange={exchange}
            advice={advice}
            context={{
              environmentName: context.environment?.name ?? null,
              authLabel: inheritedAuthLabel && authSummary(effectiveAuth, inheritedAuthLabel),
              timeoutSeconds,
            }}
            onSend={send}
            onCancel={cancel}
            onRestore={restorePrevious}
            help={{
              environment: context.environment,
              alternative:
                content.environments.find(
                  (other) => other.id !== context.environment?.id && other.baseUrl,
                ) ?? null,
              onSwitchEnvironment: (environmentId) =>
                void workspace.getState().setActiveEnvironment(collectionId, environmentId),
              actions: appActions,
            }}
          />
        }
      />
    </section>
  );
}
