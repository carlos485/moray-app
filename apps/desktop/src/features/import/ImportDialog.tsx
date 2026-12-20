import { useMemo, useState } from 'react';
import { withBaseUrl } from '../../core/importers/postman';
import { es } from '../../i18n/es';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { failureMessage, warningMessage } from './import-messages';
import {
  IMPORT_SOURCES,
  countEndpoints,
  needsTargetCollection,
  parseImport,
  type ImportSource,
  type ParsedImport,
} from './parse-source';

interface Outcome {
  message: string;
  warnings: string[];
}

function resultOf(parsed: Exclude<ParsedImport, { kind: 'failed' }>, message: string): Outcome {
  return { message, warnings: parsed.warnings.map(warningMessage) };
}

export function ImportDialog({ onClose }: { onClose: () => void }) {
  const { data, workspace } = useStores();
  const collections = useCollectionData((state) => state.collections);
  const contents = useCollectionData((state) => state.contents);
  const workspaceState = useWorkspace((state) => state.workspace);
  const [source, setSource] = useState<ImportSource>('postmanCollection');
  const [text, setText] = useState('');
  const [targetId, setTargetId] = useState(
    workspaceState.activeCollectionId ?? collections[0]?.id ?? '',
  );
  const [useBaseUrl, setUseBaseUrl] = useState(true);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const needsTarget = needsTargetCollection(source);
  const activeEnvironmentId = getActiveEnvironmentId(workspaceState, targetId);
  const baseUrl =
    contents[targetId]?.environments.find((environment) => environment.id === activeEnvironmentId)
      ?.baseUrl ?? null;
  const parsed = useMemo(
    () => (text.trim() === '' ? null : parseImport(source, text, baseUrl)),
    [source, text, baseUrl],
  );
  const parseError = parsed?.kind === 'failed' ? failureMessage(parsed.reason) : null;
  const canSubmit =
    parsed !== null && parsed.kind !== 'failed' && (!needsTarget || targetId !== '');

  const apply = async (ready: Exclude<ParsedImport, { kind: 'failed' }>): Promise<Outcome> => {
    switch (ready.kind) {
      case 'collection': {
        const id = await data.getState().importCollection(ready.collection);
        await workspace.getState().openCollection(id);
        const count = countEndpoints(ready.collection);
        return resultOf(ready, es.importer.results.collection(ready.collection.name, count));
      }
      case 'curl': {
        const id = await data.getState().importEndpoint(targetId, ready.endpoint);
        await workspace.getState().openEndpoint(targetId, id);
        return resultOf(ready, es.importer.results.endpoint(ready.endpoint.name));
      }
      case 'environment': {
        const environment =
          useBaseUrl && ready.baseUrlCandidate
            ? withBaseUrl(ready.environment, ready.baseUrlCandidate)
            : ready.environment;
        await data.getState().importEnvironment(targetId, environment);
        return resultOf(ready, es.importer.results.environment(environment.name));
      }
    }
  };

  const submit = async () => {
    if (!parsed || parsed.kind === 'failed') return;
    setError(null);
    try {
      setOutcome(await apply(parsed));
    } catch {
      setError(es.importer.failures.writeFailed);
    }
  };

  const readFile = async (file: File | undefined) => {
    if (file) setText(await file.text());
  };

  if (outcome) {
    return (
      <Dialog
        title={es.importer.done}
        onClose={onClose}
        footer={<Button onClick={onClose}>{es.common.close}</Button>}
      >
        <div className="flex flex-col gap-3">
          <p role="status">{outcome.message}</p>
          {outcome.warnings.length > 0 && (
            <div className="rounded border border-border bg-bg p-2 text-xs">
              <p className="mb-1 font-semibold">{es.importer.warningsTitle}</p>
              <ul className="list-disc pl-4">
                {outcome.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog
      title={es.importer.title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button variant="primary" disabled={!canSubmit} onClick={() => void submit()}>
            {es.importer.submit}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">
          {es.importer.source}
          <select
            value={source}
            className="rounded border border-border-strong bg-field px-2 py-1"
            onChange={(event) => setSource(event.target.value as ImportSource)}
          >
            {IMPORT_SOURCES.map((candidate) => (
              <option key={candidate} value={candidate}>
                {es.importer.sources[candidate]}
              </option>
            ))}
          </select>
        </label>
        {needsTarget && (
          <label className="flex flex-col gap-1">
            {es.importer.targetCollection}
            <select
              value={targetId}
              className="rounded border border-border-strong bg-field px-2 py-1"
              onChange={(event) => setTargetId(event.target.value)}
            >
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {needsTarget && collections.length === 0 && (
          <p role="alert" className="text-xs text-method-delete">
            {es.importer.noCollectionForTarget}
          </p>
        )}
        <label className="flex flex-col gap-1">
          {es.importer.pasteLabel}
          <textarea
            value={text}
            rows={8}
            spellCheck={false}
            className="rounded border border-border-strong bg-field px-2 py-1 font-mono text-xs"
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-fg-muted">
          {es.importer.chooseFile}
          <input
            type="file"
            accept=".json,.yaml,.yml,.txt,.sh,.bat"
            onChange={(event) => void readFile(event.target.files?.[0])}
          />
        </label>
        {parsed?.kind === 'environment' && parsed.baseUrlCandidate && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={useBaseUrl}
              onChange={(event) => setUseBaseUrl(event.target.checked)}
            />
            {es.importer.useBaseUrl(parsed.baseUrlCandidate)}
          </label>
        )}
        {(parseError ?? error) && (
          <p role="alert" className="text-xs text-method-delete">
            {parseError ?? error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
