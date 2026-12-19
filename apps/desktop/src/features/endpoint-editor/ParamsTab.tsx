import { editParams } from '../../core/editor/endpoint-edit';
import { extractPathParams } from '../../core/url/url';
import { es } from '../../i18n/es';
import { KeyValueTable } from '../../ui/KeyValueTable';
import type { EndpointTabProps } from './tab-props';

const SECTION_TITLE_CLASS = 'mb-1 text-[11px] font-semibold uppercase tracking-wide text-fg-muted';

function PathParams({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return (
    <section aria-label={es.editor.params.path} className="mb-4">
      <h3 className={SECTION_TITLE_CLASS}>{es.editor.params.path}</h3>
      <ul className="font-mono text-sm">
        {names.map((name) => (
          <li key={name}>:{name}</li>
        ))}
      </ul>
      <p className="mt-1 text-xs text-fg-muted">{es.editor.params.pathHint}</p>
    </section>
  );
}

export function ParamsTab({ endpoint, onChange, variableInfo }: EndpointTabProps) {
  return (
    <div>
      <PathParams names={extractPathParams(endpoint.url)} />
      <section aria-label={es.editor.params.query}>
        <h3 className={SECTION_TITLE_CLASS}>{es.editor.params.query}</h3>
        <KeyValueTable
          rows={endpoint.params}
          variableInfo={variableInfo}
          onChange={(params) => onChange(editParams(endpoint, params))}
        />
      </section>
    </div>
  );
}
