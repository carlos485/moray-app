import type {
  ImportedCollection,
  ImportedEndpoint,
  ImportedEnvironment,
} from '../../core/importers/types';
import { es } from '../../i18n/es';
import { MethodBadge } from '../../ui/MethodBadge';
import { countEndpoints, type ParsedImport } from './parse-source';

type ReadyImport = Exclude<ParsedImport, { kind: 'failed' }>;

function Row({ label, detail }: { label: string; detail: string }) {
  return (
    <li className="flex justify-between border-b border-border px-3 py-1.75 last:border-b-0">
      <span>{label}</span>
      <span className="text-fg-muted">{detail}</span>
    </li>
  );
}

function EnvironmentLine({ environment }: { environment: ImportedEnvironment }) {
  if (!environment.baseUrl) return <p>{es.importer.environmentLine(environment.name)}</p>;
  return (
    <p>
      {es.importer.environmentWithUrl(environment.name)}
      <span className="font-mono text-[12.5px]">{environment.baseUrl}</span>
    </p>
  );
}

function CollectionPreview({ collection }: { collection: ImportedCollection }) {
  const rootCount = collection.endpoints.length;
  return (
    <>
      <ul className="overflow-hidden rounded-lg border border-border">
        {collection.folders.map((folder) => (
          <Row
            key={folder.name}
            label={`▸ ${folder.name}`}
            detail={es.importer.endpoints(countEndpoints(folder))}
          />
        ))}
        {rootCount > 0 && (
          <Row label={es.importer.rootEndpoints} detail={es.importer.endpoints(rootCount)} />
        )}
      </ul>
      {collection.environments.map((environment) => (
        <EnvironmentLine key={environment.name} environment={environment} />
      ))}
    </>
  );
}

function EndpointPreview({ endpoint }: { endpoint: ImportedEndpoint }) {
  return (
    <p className="flex items-baseline gap-2 font-mono text-xs">
      <MethodBadge method={endpoint.method} />
      {endpoint.url}
    </p>
  );
}

function EnvironmentPreview({ environment }: { environment: ImportedEnvironment }) {
  return (
    <>
      <EnvironmentLine environment={environment} />
      <p className="text-fg-muted">{es.importer.variables(environment.variables.length)}</p>
    </>
  );
}

/** What importing would do, shown before anything is written. */
export function ImportPreview({ parsed }: { parsed: ReadyImport }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-fg-muted">
        {parsed.kind === 'collection' ? es.importer.willCreate : es.importer.willAdd}
      </span>
      {parsed.kind === 'collection' && <CollectionPreview collection={parsed.collection} />}
      {parsed.kind === 'curl' && <EndpointPreview endpoint={parsed.endpoint} />}
      {parsed.kind === 'environment' && <EnvironmentPreview environment={parsed.environment} />}
    </div>
  );
}
