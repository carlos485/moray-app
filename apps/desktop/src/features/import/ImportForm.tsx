import { useMemo, useState, type ReactNode } from 'react';
import { withBaseUrl } from '../../core/importers/postman';
import { es } from '../../i18n/es';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import type { FormParts } from '../../ui/form-parts';
import { ImportFileCard, type ChosenFile } from './ImportFileCard';
import { ImportPreview } from './ImportPreview';
import { ImportSourceTabs } from './ImportSourceTabs';
import { failureMessage, warningMessage } from './import-messages';
import {
  asCollection,
  countEndpoints,
  IMPORT_SOURCES,
  needsTargetCollection,
  NEW_COLLECTION_SOURCES,
  parseImport,
  type ImportSource,
  type ParsedImport,
} from './parse-source';

type ReadyImport = Exclude<ParsedImport, { kind: 'failed' }>;

const INPUT_CLASS =
  'rounded-md border border-border-strong bg-field px-2.5 py-1.5 text-fg focus:border-accent focus:outline-none';

function submitLabel(parsed: ReadyImport | null, opensHere: boolean): string {
  if (parsed?.kind === 'collection') {
    const count = countEndpoints(parsed.collection);
    return opensHere ? es.importer.submitAndOpen(count) : es.importer.submitCollection(count);
  }
  if (opensHere) return es.importer.submitAndOpen(parsed ? 1 : 0);
  if (parsed?.kind === 'curl') return es.importer.submitEndpoint;
  if (parsed?.kind === 'environment') return es.importer.submitEnvironment;
  return es.importer.submit;
}

export interface Outcome {
  message: string;
  warnings: string[];
}

function resultOf(parsed: ReadyImport, message: string): Outcome {
  return { message, warnings: parsed.warnings.map(warningMessage) };
}

interface ImportFormProps {
  /** The source tab to start on; defaults to a Postman collection. */
  initialSource?: ImportSource;
  /** Every source ends in a new collection, so a cURL command starts one of its own. */
  newCollectionOnly?: boolean;
  onImported: (outcome: Outcome) => void;
  children: (parts: FormParts) => ReactNode;
}

export function ImportForm({
  initialSource = 'postmanCollection',
  newCollectionOnly = false,
  onImported,
  children,
}: ImportFormProps) {
  const { data, workspace } = useStores();
  const collections = useCollectionData((state) => state.collections);
  const contents = useCollectionData((state) => state.contents);
  const workspaceState = useWorkspace((state) => state.workspace);
  const [source, setSource] = useState<ImportSource>(initialSource);
  const [text, setText] = useState('');
  const [file, setFile] = useState<ChosenFile | null>(null);
  const [collectionName, setCollectionName] = useState<string | null>(null);
  const [targetId, setTargetId] = useState(
    workspaceState.activeCollectionId ?? collections[0]?.id ?? '',
  );
  const [useBaseUrl, setUseBaseUrl] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const needsTarget = !newCollectionOnly && needsTargetCollection(source);
  const activeEnvironmentId = getActiveEnvironmentId(workspaceState, targetId);
  const baseUrl =
    contents[targetId]?.environments.find((environment) => environment.id === activeEnvironmentId)
      ?.baseUrl ?? null;
  const parsed = useMemo(() => {
    if (text.trim() === '') return null;
    if (!newCollectionOnly) return parseImport(source, text, baseUrl);
    return asCollection(parseImport(source, text, null));
  }, [source, text, baseUrl, newCollectionOnly]);
  const parseError = parsed?.kind === 'failed' ? failureMessage(parsed.reason) : null;
  const canSubmit =
    parsed !== null && parsed.kind !== 'failed' && (!needsTarget || targetId !== '');

  const apply = async (ready: ReadyImport): Promise<Outcome> => {
    switch (ready.kind) {
      case 'collection': {
        const name = collectionName?.trim() || ready.collection.name;
        const collection = { ...ready.collection, name };
        const id = await data.getState().importCollection(collection);
        await workspace.getState().openCollection(id);
        return resultOf(ready, es.importer.results.collection(name, countEndpoints(collection)));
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
      onImported(await apply(parsed));
    } catch {
      setError(es.importer.failures.writeFailed);
    }
  };

  const readFile = async (chosen: File) => {
    setText(await chosen.text());
    setFile({ name: chosen.name, size: chosen.size });
    setCollectionName(null);
  };

  const changeSource = (next: ImportSource) => {
    setSource(next);
    setText('');
    setFile(null);
    setCollectionName(null);
  };

  return children({
    body: (
      <div className="flex flex-col gap-3.5">
        <ImportSourceTabs
          sources={newCollectionOnly ? NEW_COLLECTION_SOURCES : IMPORT_SOURCES}
          value={source}
          onChange={changeSource}
        />
        <ImportFileCard file={file} onChoose={(chosen) => void readFile(chosen)} />
        {file === null && (
          <label className="flex flex-col gap-1.25 text-fg-muted">
            {es.importer.pasteLabel}
            <textarea
              value={text}
              rows={source === 'curl' ? 6 : 5}
              spellCheck={false}
              className={`${INPUT_CLASS} font-mono text-xs`}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
        )}
        {needsTarget && (
          <label className="flex flex-col gap-1.25 text-fg-muted">
            {es.importer.targetCollection}
            <select
              value={targetId}
              className={INPUT_CLASS}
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
        {parsed?.kind === 'collection' && (
          <label className="flex flex-col gap-1.25 text-fg-muted">
            {es.importer.collectionName}
            <input
              value={collectionName ?? parsed.collection.name}
              className={INPUT_CLASS}
              onChange={(event) => setCollectionName(event.target.value)}
            />
          </label>
        )}
        {parsed && parsed.kind !== 'failed' && <ImportPreview parsed={parsed} />}
        {parsed?.kind === 'environment' && parsed.baseUrlCandidate && (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={useBaseUrl}
              className="accent-accent"
              onChange={(event) => setUseBaseUrl(event.target.checked)}
            />
            {es.importer.useBaseUrl(parsed.baseUrlCandidate)}
          </label>
        )}
        {parsed && parsed.kind !== 'failed' && parsed.warnings.length > 0 && (
          <div
            role="status"
            className="rounded-md border border-warn/50 bg-warn/10 px-2.5 py-2 leading-[18px]"
          >
            <ul className="list-disc pl-4">
              {parsed.warnings.map((warning) => {
                const message = warningMessage(warning);
                return <li key={message}>{message}</li>;
              })}
            </ul>
          </div>
        )}
        {(parseError ?? error) && (
          <p role="alert" className="text-xs text-method-delete">
            {parseError ?? error}
          </p>
        )}
      </div>
    ),
    submit: (
      <Button variant="primary" disabled={!canSubmit} onClick={() => void submit()}>
        {submitLabel(canSubmit ? parsed : null, newCollectionOnly)}
      </Button>
    ),
  });
}
