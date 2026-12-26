import { useMemo, useState } from 'react';
import { withBaseUrl } from '../../core/importers/postman';
import { es } from '../../i18n/es';
import { getActiveEnvironmentId } from '../../state/workspace-logic';
import { useCollectionData, useStores, useWorkspace } from '../../state/stores-context';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { ImportFileCard, type ChosenFile } from './ImportFileCard';
import { ImportPreview } from './ImportPreview';
import { ImportSourceTabs } from './ImportSourceTabs';
import { failureMessage, warningMessage } from './import-messages';
import {
  countEndpoints,
  needsTargetCollection,
  parseImport,
  type ImportSource,
  type ParsedImport,
} from './parse-source';

type ReadyImport = Exclude<ParsedImport, { kind: 'failed' }>;

const INPUT_CLASS =
  'rounded-md border border-border-strong bg-field px-2.5 py-1.5 text-fg focus:border-accent focus:outline-none';

function submitLabel(parsed: ReadyImport | null): string {
  if (parsed?.kind === 'collection') {
    return es.importer.submitCollection(countEndpoints(parsed.collection));
  }
  if (parsed?.kind === 'curl') return es.importer.submitEndpoint;
  if (parsed?.kind === 'environment') return es.importer.submitEnvironment;
  return es.importer.submit;
}

interface Outcome {
  message: string;
  warnings: string[];
}

function resultOf(parsed: ReadyImport, message: string): Outcome {
  return { message, warnings: parsed.warnings.map(warningMessage) };
}

interface ImportDialogProps {
  onClose: () => void;
  /** The source tab to start on; defaults to a Postman collection. */
  initialSource?: ImportSource;
}

export function ImportDialog({ onClose, initialSource = 'postmanCollection' }: ImportDialogProps) {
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
      setOutcome(await apply(parsed));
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
      widthRem={42.5}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>{es.common.cancel}</Button>
          <Button variant="primary" disabled={!canSubmit} onClick={() => void submit()}>
            {submitLabel(canSubmit ? parsed : null)}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3.5">
        <ImportSourceTabs value={source} onChange={changeSource} />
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
    </Dialog>
  );
}
