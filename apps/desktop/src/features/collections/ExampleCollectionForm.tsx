import { useState, type ReactNode } from 'react';
import {
  buildExampleCollection,
  exampleHighlights,
} from '../../core/collections/example-collection';
import { joinNames } from '../../core/format/list';
import { countEndpoints } from '../import/parse-source';
import { es } from '../../i18n/es';
import { Button } from '../../ui/Button';
import type { FormParts } from '../../ui/form-parts';
import { MethodBadge } from '../../ui/MethodBadge';
import { WATERCOLOR_FILTERS, WATERCOLOR_PALETTE } from '../../ui/watercolor/constants';
import { useCreateCollection } from './use-create-collection';

function Fact({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-lg border border-border px-3 py-2.5 leading-5">
      <div className="mb-0.5 font-semibold">{title}</div>
      <div>{detail}</div>
    </div>
  );
}

function ExampleWash() {
  const palette = WATERCOLOR_PALETTE;
  return (
    <svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true" className="shrink-0">
      <g filter={`url(#${WATERCOLOR_FILTERS.wash})`}>
        <circle cx="42" cy="42" r="36" fill={palette.siena} opacity="0.4" />
        <circle cx="42" cy="42" r="24" fill={palette.ocre} opacity="0.45" />
        <circle cx="42" cy="42" r="13" fill={palette.salvia} opacity="0.55" />
        <circle cx="42" cy="42" r="5" fill={palette.ultramar} opacity="0.8" />
      </g>
    </svg>
  );
}

interface ExampleCollectionFormProps {
  submitLabel: string;
  onCreated: () => void;
  children: (parts: FormParts) => ReactNode;
}

export function ExampleCollectionForm({
  submitLabel,
  onCreated,
  children,
}: ExampleCollectionFormProps) {
  const createCollection = useCreateCollection();
  const [example] = useState(buildExampleCollection);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const copy = es.exampleCollection;
  const environmentNames = example.environments.map((environment) => environment.name);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await createCollection(example, false);
      onCreated();
    } catch (failure: unknown) {
      console.error('Could not create the example collection', failure);
      setError(copy.failed);
      setBusy(false);
    }
  };

  return children({
    body: (
      <div className="flex gap-4">
        <ExampleWash />
        <div className="flex flex-1 flex-col gap-3">
          <div>
            <h3 className="mb-1 text-base font-semibold">{example.name}</h3>
            <p className="leading-[19px] text-fg-muted">{copy.intro}</p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Fact
              title={copy.endpoints(countEndpoints(example))}
              detail={joinNames(example.folders.map((folder) => folder.name))}
            />
            <Fact
              title={copy.environments(example.environments.length)}
              detail={copy.environmentsDetail(joinNames(environmentNames))}
            />
            <Fact title={copy.variables} detail={copy.variablesDetail} />
            <Fact title={copy.scripts} detail={copy.scriptsDetail} />
          </div>
          <ul className="flex flex-col gap-1 border-l-2 border-border pl-2.5 font-mono text-xs">
            {exampleHighlights(example).map((highlight) => (
              <li key={highlight.name} className="flex items-baseline gap-2">
                <MethodBadge method={highlight.method} />
                <span>{highlight.path}</span>
                <span className="font-sans text-fg-muted">· {highlight.name}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-fg-muted">{copy.offline}</p>
          {error && (
            <p role="alert" className="text-method-delete">
              {error}
            </p>
          )}
        </div>
      </div>
    ),
    submit: (
      <Button variant="primary" disabled={busy} onClick={() => void submit()}>
        {busy ? es.auth.working : submitLabel}
      </Button>
    ),
  });
}
